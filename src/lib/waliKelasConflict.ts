/**
 * CONFLICT ENGINE MODULE — MODUL WALI KELAS TEACHEERS
 * Berdasarkan Spesifikasi Final P0 Revision 1–7
 */

import {
  STORE_NAMES,
  runInWaliKelasTransaction,
} from './waliKelasStorage';
import {
  WaliKelasConflictRecord,
  WaliKelasConflictArchiveItem,
  WaliKelasFieldDiff,
  WaliKelasCollectionName,
  WaliKelasConflictResolutionStatus,
  WaliKelasConflictType,
  WaliKelasSyncOperation,
} from '../types/waliKelas';

/**
 * Menghasilkan perbandingan field-level differences (WaliKelasFieldDiff[]) antara base, local, dan remote.
 * Menangani perbandingan nilai null, array, objek bertingkat, dan field primitif tanpa mengubah sumber data.
 */
export function generateFieldDiffs(
  baseSnapshot: Record<string, unknown> | null,
  localRecord: Record<string, unknown>,
  remoteRecord: Record<string, unknown> | null
): WaliKelasFieldDiff[] {
  const diffs: WaliKelasFieldDiff[] = [];
  const keys = new Set([
    ...(baseSnapshot ? Object.keys(baseSnapshot) : []),
    ...Object.keys(localRecord),
    ...(remoteRecord ? Object.keys(remoteRecord) : []),
  ]);

  // Abaikan field metadata internal tertentu jika perlu, atau bandingkan secara menyeluruh
  const excludedFields = ['version', 'baseRevision', 'lastSyncedVersion', 'serverSeq', 'updatedAt', 'payloadHash'];

  for (const key of keys) {
    if (excludedFields.includes(key)) continue;

    const baseValue = baseSnapshot && key in baseSnapshot ? baseSnapshot[key] : null;
    const localValue = key in localRecord ? localRecord[key] : null;
    const remoteValue = remoteRecord && key in remoteRecord ? remoteRecord[key] : null;

    const localChanged = JSON.stringify(baseValue) !== JSON.stringify(localValue);
    const remoteChanged = remoteRecord && JSON.stringify(baseValue) !== JSON.stringify(remoteValue);

    if (localChanged || remoteChanged) {
      diffs.push({
        field: key,
        baseValue,
        localValue,
        remoteValue,
      });
    }
  }

  return diffs;
}

/**
 * Mendaftarkan konflik baru ke dalam store wk_conflicts co-involving unresolved conflict unique key.
 */
export async function registerConflict(
  collection: WaliKelasCollectionName,
  recordId: string,
  conflictType: WaliKelasConflictType,
  baseRevision: number,
  baseSnapshot: Record<string, unknown> | null,
  localVersion: number,
  localRecord: Record<string, unknown>,
  remoteVersion: number,
  remoteRecord: Record<string, unknown> | null,
  operationId: string | null = null,
  batchId: string | null = null
): Promise<WaliKelasConflictRecord> {
  const conflictId = `cf_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const unresolvedConflictKey = `${collection}::${recordId}`;
  const fieldDiffs = generateFieldDiffs(baseSnapshot, localRecord, remoteRecord);
  const now = new Date().toISOString();

  const conflictRecord: WaliKelasConflictRecord = {
    conflictId,
    collection,
    recordId,
    operationId,
    batchId,
    conflictType,
    baseRevision,
    baseSnapshot,
    localVersion,
    localRecord,
    remoteVersion,
    remoteRecord,
    fieldDiffs,
    detectedAt: now,
    resolutionStatus: 'unresolved',
    resolvedAt: null,
    unresolvedConflictKey,
  };

  await runInWaliKelasTransaction([STORE_NAMES.CONFLICTS], 'readwrite', (_, stores) => {
    return new Promise<void>((resolve, reject) => {
      const req = stores[STORE_NAMES.CONFLICTS].put(conflictRecord);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  });

  return conflictRecord;
}

/**
 * Menyelesaikan konflik (Pilihan: 'local', 'remote', atau 'manual').
 * Mengarsipkan versi yang dikalahkan ke wk_conflict_archive dengan expiresAt: null,
 * memperbarui versi aktif pada target store domain, membersihkan unique unresolved conflict key,
 * serta membuat operasi sync baru jika diperlukan.
 */
export async function resolveConflict(
  conflictId: string,
  chosenSide: 'local' | 'remote' | 'manual',
  manualRecord?: Record<string, unknown>
): Promise<{ success: boolean; message: string }> {
  return runInWaliKelasTransaction(
    [
      STORE_NAMES.CONFLICTS,
      STORE_NAMES.CONFLICT_ARCHIVE,
      STORE_NAMES.ASSIGNMENTS,
      STORE_NAMES.STUDENT_SNAPSHOTS,
      STORE_NAMES.ATTENDANCE,
      STORE_NAMES.NOTES,
      STORE_NAMES.SYNC_QUEUE,
    ],
    'readwrite',
    async (_, stores) => {
      const conflictStore = stores[STORE_NAMES.CONFLICTS];
      const archiveStore = stores[STORE_NAMES.CONFLICT_ARCHIVE];
      const queueStore = stores[STORE_NAMES.SYNC_QUEUE];

      // 1. Ambil record konflik
      const conflict = await new Promise<WaliKelasConflictRecord | null>((resolve, reject) => {
        const req = conflictStore.get(conflictId);
        req.onsuccess = () => resolve((req.result as WaliKelasConflictRecord) || null);
        req.onerror = () => reject(req.error);
      });

      if (!conflict || conflict.resolutionStatus !== 'unresolved') {
        throw new Error('Konflik tidak ditemukan atau sudah diselesaikan.');
      }

      const collectionStoreName =
        conflict.collection === 'assignments'
          ? STORE_NAMES.ASSIGNMENTS
          : conflict.collection === 'studentSnapshots'
          ? STORE_NAMES.STUDENT_SNAPSHOTS
          : conflict.collection === 'attendance'
          ? STORE_NAMES.ATTENDANCE
          : STORE_NAMES.NOTES;

      const targetDomainStore = stores[collectionStoreName];
      const now = new Date().toISOString();

      let winningRecord: Record<string, unknown>;
      let discardedRecord: Record<string, unknown>;
      let discardedVersion: number;
      let resolutionStatus: WaliKelasConflictResolutionStatus;

      if (chosenSide === 'local') {
        winningRecord = { ...conflict.localRecord };
        discardedRecord = conflict.remoteRecord ? { ...conflict.remoteRecord } : {};
        discardedVersion = conflict.remoteVersion;
        resolutionStatus = 'resolved_keep_local';
      } else if (chosenSide === 'remote') {
        winningRecord = conflict.remoteRecord ? { ...conflict.remoteRecord } : { ...conflict.localRecord };
        discardedRecord = { ...conflict.localRecord };
        discardedVersion = conflict.localVersion;
        resolutionStatus = 'resolved_keep_remote';
      } else {
        winningRecord = manualRecord ? { ...manualRecord } : { ...conflict.localRecord };
        discardedRecord = { ...conflict.localRecord };
        discardedVersion = conflict.localVersion;
        resolutionStatus = 'resolved_manual_choice';
      }

      // Pastikan versi pemenang dinaikkan dari versi tertinggi co-involving safety
      const maxVersion = Math.max(conflict.localVersion, conflict.remoteVersion);
      winningRecord.version = maxVersion + 1;
      winningRecord.updatedAt = now;

      // 2. Arsipkan versi yang kalah ke wk_conflict_archive (expiresAt: null)
      const archiveId = `arc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const archiveItem: WaliKelasConflictArchiveItem = {
        archiveId,
        conflictId: conflict.conflictId,
        collection: conflict.collection,
        recordId: conflict.recordId,
        chosenSide,
        discardedSide: chosenSide === 'local' ? 'remote' : 'local',
        discardedVersion,
        discardedRecord,
        archivedAt: now,
        retentionPolicy: 'pending_policy',
        expiresAt: null,
      };

      await new Promise<void>((resolve, reject) => {
        const req = archiveStore.put(archiveItem);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });

      // 3. Simpan record pemenang ke domain store
      await new Promise<void>((resolve, reject) => {
        const req = targetDomainStore.put(winningRecord);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });

      // 4. Buat operasi sync baru untuk mendorong hasil resolusi jika chosenSide !== remote
      if (chosenSide !== 'remote') {
        const operationId = `op_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const syncOp: WaliKelasSyncOperation = {
          operationId,
          sequence: Date.now(),
          batchId: conflict.batchId,
          collection: conflict.collection,
          recordId: conflict.recordId,
          action: winningRecord.deletedAt ? 'soft_delete' : 'update',
          baseRevision: conflict.remoteVersion,
          targetVersion: Number(winningRecord.version),
          payload: winningRecord,
          payloadHash: (winningRecord.payloadHash as string) || 'resolved_hash',
          dependencyIds: [],
          status: 'pending',
          retryCount: 0,
          maxRetries: 3,
          nextRetryAt: null,
          lastAttemptAt: null,
          lastError: null,
          processingSessionId: null,
          createdAt: now,
        };

        await new Promise<void>((resolve, reject) => {
          const req = queueStore.put(syncOp);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });
      }

      // 5. Perbarui status konflik menjadi resolved dan hapus unresolved unique index
      conflict.resolutionStatus = resolutionStatus;
      conflict.resolvedAt = now;
      delete conflict.unresolvedConflictKey;

      await new Promise<void>((resolve, reject) => {
        const req = conflictStore.put(conflict);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });

      return { success: true, message: `Konflik berhasil diselesaikan dengan pilihan [${chosenSide}].` };
    }
  );
}
