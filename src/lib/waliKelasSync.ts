/**
 * SYNC QUEUE & OPERATION LOG MODULE — MODUL WALI KELAS TEACHEERS
 * Berdasarkan Spesifikasi Final P0 Revision 1–7
 */

import {
  STORE_NAMES,
  runInWaliKelasTransaction,
} from './waliKelasStorage';
import {
  WaliKelasSyncOperation,
  WaliKelasOperationLog,
  WaliKelasCollectionName,
  WaliKelasOperationAction,
  WaliKelasQueueStatus,
} from '../types/waliKelas';

export const CURRENT_SESSION_ID = `sess_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;

/**
 * Mengalokasikan sequence monoton berikutnya untuk FIFO sync queue.
 */
export async function allocateNextSequence(): Promise<number> {
  return runInWaliKelasTransaction([STORE_NAMES.SYNC_QUEUE], 'readwrite', async (_, stores) => {
    const queueStore = stores[STORE_NAMES.SYNC_QUEUE];
    const allOps = await new Promise<WaliKelasSyncOperation[]>((resolve, reject) => {
      const req = queueStore.getAll();
      req.onsuccess = () => resolve((req.result as WaliKelasSyncOperation[]) || []);
      req.onerror = () => reject(req.error);
    });

    if (allOps.length === 0) return 1;
    const maxSeq = allOps.reduce((max, op) => (op.sequence > max ? op.sequence : max), 0);
    return maxSeq + 1;
  });
}

/**
 * Enqueue operasi sync baru co-involving domain store atau secara mandiri dalam transaksi atomik.
 */
export async function enqueueSyncOperation(
  collection: WaliKelasCollectionName,
  recordId: string,
  action: WaliKelasOperationAction,
  payload: Record<string, unknown>,
  payloadHash: string,
  baseRevision: number,
  targetVersion: number,
  dependencyIds: string[] = [],
  batchId: string | null = null
): Promise<WaliKelasSyncOperation> {
  const operationId = `op_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const sequence = await allocateNextSequence();
  const now = new Date().toISOString();

  const syncOp: WaliKelasSyncOperation = {
    operationId,
    sequence,
    batchId,
    collection,
    recordId,
    action,
    baseRevision,
    targetVersion,
    payload,
    payloadHash,
    dependencyIds,
    status: 'pending',
    retryCount: 0,
    maxRetries: 3,
    nextRetryAt: null,
    lastAttemptAt: null,
    lastError: null,
    processingSessionId: null,
    createdAt: now,
  };

  const opLog: WaliKelasOperationLog = {
    operationId,
    batchId,
    collection,
    recordId,
    action,
    status: 'pending',
    processingSessionId: null,
    startTime: now,
    endTime: null,
    retryCount: 0,
    lastError: null,
  };

  await runInWaliKelasTransaction(
    [STORE_NAMES.SYNC_QUEUE, STORE_NAMES.OPERATION_LOG],
    'readwrite',
    (_, stores) => {
      return new Promise<void>((resolve, reject) => {
        const qReq = stores[STORE_NAMES.SYNC_QUEUE].put(syncOp);
        qReq.onerror = () => reject(qReq.error);

        const lReq = stores[STORE_NAMES.OPERATION_LOG].put(opLog);
        lReq.onerror = () => reject(lReq.error);

        let completedCount = 0;
        const checkDone = () => {
          completedCount++;
          if (completedCount === 2) resolve();
        };

        qReq.onsuccess = checkDone;
        lReq.onsuccess = checkDone;
      });
    }
  );

  return syncOp;
}

/**
 * Mengambil operasi pending berikutnya berdasarkan urutan sequence terkecil (FIFO),
 * dengan memastikan seluruh dependency sudah selesai ('completed').
 */
export async function getNextPendingOperation(): Promise<WaliKelasSyncOperation | null> {
  return runInWaliKelasTransaction(
    [STORE_NAMES.SYNC_QUEUE],
    'readonly',
    async (_, stores) => {
      const queueStore = stores[STORE_NAMES.SYNC_QUEUE];
      const allOps = await new Promise<WaliKelasSyncOperation[]>((resolve, reject) => {
        const req = queueStore.getAll();
        req.onsuccess = () => resolve((req.result as WaliKelasSyncOperation[]) || []);
        req.onerror = () => reject(req.error);
      });

      // Filter yang statusnya pending dan urutkan berdasarkan sequence
      const pendingOps = allOps
        .filter((op) => op.status === 'pending')
        .sort((a, b) => a.sequence - b.sequence);

      if (pendingOps.length === 0) return null;

      // Periksa dependency untuk setiap pending op
      for (const op of pendingOps) {
        if (!op.dependencyIds || op.dependencyIds.length === 0) {
          return op;
        }

        // Cek apakah semua dependency sudah completed
        let allDepsCompleted = true;
        for (const depId of op.dependencyIds) {
          const depOp = allOps.find((o) => o.operationId === depId);
          if (!depOp || depOp.status !== 'completed') {
            allDepsCompleted = false;
            break;
          }
        }

        if (allDepsCompleted) {
          return op;
        }
      }

      return null;
    }
  );
}

/**
 * Atomically claim operasi sync (pending -> processing) menggunakan processingSessionId
 * untuk mencegah race condition antar tab/proses.
 */
export async function claimSyncOperation(operationId: string): Promise<boolean> {
  try {
    return await runInWaliKelasTransaction(
      [STORE_NAMES.SYNC_QUEUE, STORE_NAMES.OPERATION_LOG],
      'readwrite',
      async (_, stores) => {
        const queueStore = stores[STORE_NAMES.SYNC_QUEUE];
        const logStore = stores[STORE_NAMES.OPERATION_LOG];

        const op = await new Promise<WaliKelasSyncOperation | null>((resolve, reject) => {
          const req = queueStore.get(operationId);
          req.onsuccess = () => resolve((req.result as WaliKelasSyncOperation) || null);
          req.onerror = () => reject(req.error);
        });

        if (!op || op.status !== 'pending') {
          return false;
        }

        const now = new Date().toISOString();
        op.status = 'processing';
        op.processingSessionId = CURRENT_SESSION_ID;
        op.lastAttemptAt = now;

        await new Promise<void>((resolve, reject) => {
          const req = queueStore.put(op);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });

        // Update operation log
        const logRecord = await new Promise<WaliKelasOperationLog | null>((resolve, reject) => {
          const req = logStore.get(operationId);
          req.onsuccess = () => resolve((req.result as WaliKelasOperationLog) || null);
          req.onerror = () => reject(req.error);
        });

        if (logRecord) {
          logRecord.status = 'processing';
          logRecord.processingSessionId = CURRENT_SESSION_ID;
          logRecord.retryCount = op.retryCount;
          await new Promise<void>((resolve, reject) => {
            const req = logStore.put(logRecord);
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
          });
        }

        return true;
      }
    );
  } catch (e) {
    return false;
  }
}

/**
 * Menyelesaikan operasi sync (berhasil co-involving completed status).
 */
export async function completeSyncOperation(operationId: string, resultSummary?: Record<string, unknown>): Promise<void> {
  const now = new Date().toISOString();
  await runInWaliKelasTransaction(
    [STORE_NAMES.SYNC_QUEUE, STORE_NAMES.OPERATION_LOG],
    'readwrite',
    async (_, stores) => {
      const queueStore = stores[STORE_NAMES.SYNC_QUEUE];
      const logStore = stores[STORE_NAMES.OPERATION_LOG];

      const op = await new Promise<WaliKelasSyncOperation | null>((resolve, reject) => {
        const req = queueStore.get(operationId);
        req.onsuccess = () => resolve((req.result as WaliKelasSyncOperation) || null);
        req.onerror = () => reject(req.error);
      });

      if (op) {
        op.status = 'completed';
        op.processingSessionId = null;
        await new Promise<void>((resolve, reject) => {
          const req = queueStore.put(op);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });
      }

      const logRecord = await new Promise<WaliKelasOperationLog | null>((resolve, reject) => {
        const req = logStore.get(operationId);
        req.onsuccess = () => resolve((req.result as WaliKelasOperationLog) || null);
        req.onerror = () => reject(req.error);
      });

      if (logRecord) {
        logRecord.status = 'completed';
        logRecord.processingSessionId = null;
        logRecord.endTime = now;
        if (resultSummary) logRecord.resultSummary = resultSummary;
        await new Promise<void>((resolve, reject) => {
          const req = logStore.put(logRecord);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });
      }
    }
  );
}

/**
 * Menandai operasi gagal dengan exponential backoff retry.
 */
export async function failSyncOperation(operationId: string, errorMessage: string, isConflict: boolean = false): Promise<void> {
  const now = new Date().toISOString();
  await runInWaliKelasTransaction(
    [STORE_NAMES.SYNC_QUEUE, STORE_NAMES.OPERATION_LOG],
    'readwrite',
    async (_, stores) => {
      const queueStore = stores[STORE_NAMES.SYNC_QUEUE];
      const logStore = stores[STORE_NAMES.OPERATION_LOG];

      const op = await new Promise<WaliKelasSyncOperation | null>((resolve, reject) => {
        const req = queueStore.get(operationId);
        req.onsuccess = () => resolve((req.result as WaliKelasSyncOperation) || null);
        req.onerror = () => reject(req.error);
      });

      if (op) {
        op.retryCount += 1;
        op.lastError = errorMessage;
        op.processingSessionId = null;

        if (isConflict) {
          op.status = 'conflict';
        } else if (op.retryCount >= op.maxRetries) {
          op.status = 'failed';
        } else {
          op.status = 'pending'; // Retry lagi nanti
          const backoffMs = Math.pow(2, op.retryCount) * 1000;
          op.nextRetryAt = new Date(Date.now() + backoffMs).toISOString();
        }

        await new Promise<void>((resolve, reject) => {
          const req = queueStore.put(op);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });
      }

      const logRecord = await new Promise<WaliKelasOperationLog | null>((resolve, reject) => {
        const req = logStore.get(operationId);
        req.onsuccess = () => resolve((req.result as WaliKelasOperationLog) || null);
        req.onerror = () => reject(req.error);
      });

      if (logRecord) {
        logRecord.status = isConflict ? 'conflict' : (logRecord.retryCount + 1 >= 3 ? 'failed' : 'pending');
        logRecord.retryCount += 1;
        logRecord.lastError = errorMessage;
        logRecord.processingSessionId = null;
        logRecord.endTime = now;
        await new Promise<void>((resolve, reject) => {
          const req = logStore.put(logRecord);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });
      }
    }
  );
}

/**
 * Crash Recovery: Mendeteksi operasi yang tertinggal dalam status 'processing' dari sesi sebelumnya
 * dan mengubahnya menjadi 'uncertain' tanpa menghapusnya.
 */
export async function recoverProcessingOperations(): Promise<number> {
  return runInWaliKelasTransaction(
    [STORE_NAMES.SYNC_QUEUE, STORE_NAMES.OPERATION_LOG],
    'readwrite',
    async (_, stores) => {
      const queueStore = stores[STORE_NAMES.SYNC_QUEUE];
      const logStore = stores[STORE_NAMES.OPERATION_LOG];

      const allOps = await new Promise<WaliKelasSyncOperation[]>((resolve, reject) => {
        const req = queueStore.getAll();
        req.onsuccess = () => resolve((req.result as WaliKelasSyncOperation[]) || []);
        req.onerror = () => reject(req.error);
      });

      let recoveredCount = 0;
      const now = new Date().toISOString();

      for (const op of allOps) {
        if (op.status === 'processing') {
          op.status = 'uncertain';
          op.processingSessionId = null;
          op.lastError = 'Aplikasi terhenti (crash/reload) saat operasi sedang diproses. Status diubah menjadi uncertain.';
          await new Promise<void>((resolve, reject) => {
            const req = queueStore.put(op);
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error);
          });

          const logRecord = await new Promise<WaliKelasOperationLog | null>((resolve, reject) => {
            const req = logStore.get(op.operationId);
            req.onsuccess = () => resolve((req.result as WaliKelasOperationLog) || null);
            req.onerror = () => reject(req.error);
          });

          if (logRecord) {
            logRecord.status = 'uncertain';
            logRecord.processingSessionId = null;
            logRecord.lastError = op.lastError;
            logRecord.endTime = now;
            await new Promise<void>((resolve, reject) => {
              const req = logStore.put(logRecord);
              req.onsuccess = () => resolve();
              req.onerror = () => reject(req.error);
            });
          }

          recoveredCount++;
        }
      }

      return recoveredCount;
    }
  );
}
