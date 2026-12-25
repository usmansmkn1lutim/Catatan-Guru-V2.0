/**
 * INDEXEDDB STORAGE MODULE — MODUL WALI KELAS TEACHEERS
 * Database: TeacheersWaliKelasDB (Version 1)
 * Berdasarkan Spesifikasi Final P0 Revision 1–7
 */

import { Siswa, PresensiStatus } from '../types';
import {
  WaliKelasAssignment,
  WaliKelasStudentSnapshot,
  WaliKelasAttendance,
  WaliKelasAttendanceBatch,
  WaliKelasSemester,
  WaliKelasNote,
  WaliKelasSyncOperation,
  WaliKelasOperationLog,
  WaliKelasOperationAction,
  WaliKelasQueueStatus,
  WaliKelasMembershipStatus,
  WaliKelasConflictRecord,
  WaliKelasConflictArchiveItem,
  WaliKelasQuarantineRecord,
  WaliKelasSyncMeta,
  WaliKelasCollectionName,
} from '../types/waliKelas';

export const DB_NAME = 'TeacheersWaliKelasDB';
export const DB_VERSION = 1;

export const STORE_NAMES = {
  ASSIGNMENTS: 'wk_assignments',
  STUDENT_SNAPSHOTS: 'wk_student_snapshots',
  ATTENDANCE: 'wk_attendance',
  ATTENDANCE_BATCHES: 'wk_attendance_batches',
  NOTES: 'wk_notes',
  SYNC_QUEUE: 'wk_sync_queue',
  OPERATION_LOG: 'wk_operation_log',
  CONFLICTS: 'wk_conflicts',
  CONFLICT_ARCHIVE: 'wk_conflict_archive',
  QUARANTINE: 'wk_quarantine',
  SYNC_META: 'wk_sync_meta',
  MIGRATION_META: 'wk_migration_meta',
} as const;

export type WaliKelasStoreName = (typeof STORE_NAMES)[keyof typeof STORE_NAMES];

let dbInstance: IDBDatabase | null = null;

/**
 * Membuka koneksi IndexedDB dengan penanganan version upgrade, onblocked, dan onerror.
 */
export function openWaliKelasDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB tidak didukung pada environment ini.'));
      return;
    }

    if (dbInstance) {
      resolve(dbInstance);
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      reject(new Error(`Gagal membuka database IndexedDB ${DB_NAME}: ${request.error?.message || 'Unknown error'}`));
    };

    request.onblocked = () => {
      console.warn(`Koneksi IndexedDB ${DB_NAME} diblokir oleh tab lain.`);
    };

    request.onsuccess = () => {
      dbInstance = request.result;
      dbInstance.onclose = () => {
        dbInstance = null;
      };
      resolve(dbInstance);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      // 1. wk_assignments (KeyPath: id)
      if (!db.objectStoreNames.contains(STORE_NAMES.ASSIGNMENTS)) {
        const store = db.createObjectStore(STORE_NAMES.ASSIGNMENTS, { keyPath: 'id' });
        store.createIndex('kelasId', 'kelasId', { unique: false });
        store.createIndex('tahunAjaran', 'tahunAjaran', { unique: false });
        // Sparse unique index: activeTahunAjaranKey hanya ada pada record aktif (di-omitted jika undefined)
        store.createIndex('activeTahunAjaranKey', 'activeTahunAjaranKey', { unique: true });
      }

      // 2. wk_student_snapshots (KeyPath: id)
      if (!db.objectStoreNames.contains(STORE_NAMES.STUDENT_SNAPSHOTS)) {
        const store = db.createObjectStore(STORE_NAMES.STUDENT_SNAPSHOTS, { keyPath: 'id' });
        store.createIndex('assignmentId', 'assignmentId', { unique: false });
        store.createIndex('siswaId', 'siswaId', { unique: false });
        store.createIndex('activeStudentAssignmentKey', 'activeStudentAssignmentKey', { unique: true });
      }

      // 3. wk_attendance (KeyPath: id)
      if (!db.objectStoreNames.contains(STORE_NAMES.ATTENDANCE)) {
        const store = db.createObjectStore(STORE_NAMES.ATTENDANCE, { keyPath: 'id' });
        store.createIndex('assignmentId', 'assignmentId', { unique: false });
        store.createIndex('snapshotId', 'snapshotId', { unique: false });
        store.createIndex('semester', 'semester', { unique: false });
        store.createIndex('tanggal', 'tanggal', { unique: false });
        store.createIndex('activeAttendanceKey', 'activeAttendanceKey', { unique: true });
      }

      // 4. wk_attendance_batches (KeyPath: batchId)
      if (!db.objectStoreNames.contains(STORE_NAMES.ATTENDANCE_BATCHES)) {
        const store = db.createObjectStore(STORE_NAMES.ATTENDANCE_BATCHES, { keyPath: 'batchId' });
        store.createIndex('assignmentId', 'assignmentId', { unique: false });
        store.createIndex('semester', 'semester', { unique: false });
        store.createIndex('tanggal', 'tanggal', { unique: false });
      }

      // 5. wk_notes (KeyPath: id)
      if (!db.objectStoreNames.contains(STORE_NAMES.NOTES)) {
        const store = db.createObjectStore(STORE_NAMES.NOTES, { keyPath: 'id' });
        store.createIndex('assignmentId', 'assignmentId', { unique: false });
        store.createIndex('semester', 'semester', { unique: false });
        store.createIndex('scope', 'scope', { unique: false });
        store.createIndex('kategori', 'kategori', { unique: false });
      }

      // 6. wk_sync_queue (KeyPath: operationId)
      if (!db.objectStoreNames.contains(STORE_NAMES.SYNC_QUEUE)) {
        const store = db.createObjectStore(STORE_NAMES.SYNC_QUEUE, { keyPath: 'operationId' });
        store.createIndex('sequence', 'sequence', { unique: false });
        store.createIndex('status', 'status', { unique: false });
        store.createIndex('collection', 'collection', { unique: false });
      }

      // 7. wk_operation_log (KeyPath: operationId)
      if (!db.objectStoreNames.contains(STORE_NAMES.OPERATION_LOG)) {
        const store = db.createObjectStore(STORE_NAMES.OPERATION_LOG, { keyPath: 'operationId' });
        store.createIndex('status', 'status', { unique: false });
        store.createIndex('batchId', 'batchId', { unique: false });
        store.createIndex('collection', 'collection', { unique: false });
      }

      // 8. wk_conflicts (KeyPath: conflictId)
      if (!db.objectStoreNames.contains(STORE_NAMES.CONFLICTS)) {
        const store = db.createObjectStore(STORE_NAMES.CONFLICTS, { keyPath: 'conflictId' });
        store.createIndex('collection', 'collection', { unique: false });
        store.createIndex('recordId', 'recordId', { unique: false });
        store.createIndex('unresolvedConflictKey', 'unresolvedConflictKey', { unique: true });
      }

      // 9. wk_conflict_archive (KeyPath: archiveId)
      if (!db.objectStoreNames.contains(STORE_NAMES.CONFLICT_ARCHIVE)) {
        const store = db.createObjectStore(STORE_NAMES.CONFLICT_ARCHIVE, { keyPath: 'archiveId' });
        store.createIndex('conflictId', 'conflictId', { unique: false });
      }

      // 10. wk_quarantine (KeyPath: quarantineId)
      if (!db.objectStoreNames.contains(STORE_NAMES.QUARANTINE)) {
        const store = db.createObjectStore(STORE_NAMES.QUARANTINE, { keyPath: 'quarantineId' });
        store.createIndex('sourceCollection', 'sourceCollection', { unique: false });
        store.createIndex('reviewStatus', 'reviewStatus', { unique: false });
        store.createIndex('activeQuarantineKey', 'activeQuarantineKey', { unique: true });
      }

      // 11. wk_sync_meta (KeyPath: collection)
      if (!db.objectStoreNames.contains(STORE_NAMES.SYNC_META)) {
        const store = db.createObjectStore(STORE_NAMES.SYNC_META, { keyPath: 'collection' });
        store.createIndex('serverSeq', 'serverSeq', { unique: false });
      }

      // 12. wk_migration_meta (KeyPath: id)
      if (!db.objectStoreNames.contains(STORE_NAMES.MIGRATION_META)) {
        const store = db.createObjectStore(STORE_NAMES.MIGRATION_META, { keyPath: 'id' });
        store.createIndex('migratedAt', 'migratedAt', { unique: false });
      }
    };
  });
}

function isPromiseLike<T>(value: unknown): value is PromiseLike<T> {
  return (
    value !== null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as PromiseLike<T>).then === 'function'
  );
}

/**
 * Menjalankan transaksi multi-store readwrite atau readonly dengan aman.
 * Promise hanya resolve setelah executor selesai DAN transaksi memicu tx.oncomplete.
 */
export function runInWaliKelasTransaction<T>(
  storeNames: WaliKelasStoreName[],
  mode: IDBTransactionMode,
  executor: (transaction: IDBTransaction, stores: Record<WaliKelasStoreName, IDBObjectStore>) => Promise<T> | T
): Promise<T> {
  return openWaliKelasDB().then((db) => {
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(storeNames, mode);
      const stores = {} as Record<WaliKelasStoreName, IDBObjectStore>;

      for (const name of storeNames) {
        stores[name] = tx.objectStore(name);
      }

      let settled = false;
      let txCompleted = false;
      let hasResult = false;
      let resultValue: T | undefined = undefined;
      let hasExecutorError = false;
      let executorError: unknown;
      let lastTxError: DOMException | null = null;

      const formatTxError = (label: string, cause: DOMException | null): Error => {
        const list = storeNames.join(', ');
        if (cause?.message) {
          return new Error(`Transaksi IndexedDB ${label} pada store [${list}]: ${cause.message}`);
        }
        return new Error(`Transaksi IndexedDB ${label} pada store [${list}].`);
      };

      const settleResolve = (value: T) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };

      const settleReject = (err: unknown) => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      const maybeResolve = () => {
        if (!settled && txCompleted && hasResult && !hasExecutorError) {
          settleResolve(resultValue as T);
        }
      };

      const abortWithExecutorError = (err: unknown) => {
        if (!hasExecutorError) {
          hasExecutorError = true;
          executorError = err;
        }
        if (settled) return;
        try {
          tx.abort();
        } catch {
          // Transaksi sudah selesai/abort; reject langsung agar Promise tidak menggantung
          settleReject(executorError);
        }
      };

      tx.onerror = (event) => {
        const reqError = (event?.target as IDBRequest | null)?.error ?? null;
        if (tx.error || reqError) {
          lastTxError = tx.error ?? reqError;
        }
      };

      tx.onabort = () => {
        if (hasExecutorError) {
          settleReject(executorError);
          return;
        }
        const cause = lastTxError ?? tx.error ?? null;
        settleReject(
          cause
            ? formatTxError('gagal dan dibatalkan', cause)
            : formatTxError('dibatalkan (aborted)', null)
        );
      };

      tx.oncomplete = () => {
        txCompleted = true;
        if (hasExecutorError) {
          settleReject(executorError);
          return;
        }
        maybeResolve();
      };

      try {
        const output = executor(tx, stores);
        if (isPromiseLike<T>(output)) {
          output.then(
            (res) => {
              hasResult = true;
              resultValue = res;
              maybeResolve();
            },
            (err) => {
              abortWithExecutorError(err);
            }
          );
        } else {
          hasResult = true;
          resultValue = output;
          maybeResolve();
        }
      } catch (err) {
        abortWithExecutorError(err);
      }
    });
  });
}

// ==========================================
// GENERIC STORE HELPER UTILITIES
// ==========================================

export async function getRecordById<T>(storeName: WaliKelasStoreName, key: string): Promise<T | null> {
  return runInWaliKelasTransaction([storeName], 'readonly', (_, stores) => {
    return new Promise((resolve, reject) => {
      const req = stores[storeName].get(key);
      req.onsuccess = () => resolve((req.result as T) || null);
      req.onerror = () => reject(req.error);
    });
  });
}

export async function getAllRecords<T>(storeName: WaliKelasStoreName): Promise<T[]> {
  return runInWaliKelasTransaction([storeName], 'readonly', (_, stores) => {
    return new Promise((resolve, reject) => {
      const req = stores[storeName].getAll();
      req.onsuccess = () => resolve((req.result as T[]) || []);
      req.onerror = () => reject(req.error);
    });
  });
}

export async function putRecord<T>(storeName: WaliKelasStoreName, record: T): Promise<void> {
  return runInWaliKelasTransaction([storeName], 'readwrite', (_, stores) => {
    return new Promise((resolve, reject) => {
      const req = stores[storeName].put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  });
}

export async function deleteRecord(storeName: WaliKelasStoreName, key: string): Promise<void> {
  return runInWaliKelasTransaction([storeName], 'readwrite', (_, stores) => {
    return new Promise((resolve, reject) => {
      const req = stores[storeName].delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  });
}

// ==========================================
// UI CONVENIENCE HELPERS
// ==========================================

export async function getActiveWaliKelasAssignment(tahunAjaran?: string): Promise<WaliKelasAssignment | null> {
  const assignments = await getAllRecords<WaliKelasAssignment>(STORE_NAMES.ASSIGNMENTS);
  const active = assignments.filter((a) => a.status === 'aktif' && a.deletedAt === null);
  if (tahunAjaran) {
    return active.find((a) => a.tahunAjaran.trim() === tahunAjaran.trim()) || null;
  }
  const sortedActive = [...active].sort((a, b) => {
    const timeCmp = b.createdAt.localeCompare(a.createdAt);
    return timeCmp !== 0 ? timeCmp : b.id.localeCompare(a.id);
  });
  return sortedActive[0] || null;
}

export async function getAllWaliKelasAssignments(): Promise<WaliKelasAssignment[]> {
  const assignments = await getAllRecords<WaliKelasAssignment>(STORE_NAMES.ASSIGNMENTS);
  return assignments.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveWaliKelasAssignmentWithSnapshots(
  assignment: WaliKelasAssignment,
  snapshots: WaliKelasStudentSnapshot[]
): Promise<void> {
  if (!assignment || !assignment.id?.trim()) {
    throw new Error('ID assignment kelas binaan wajib diisi.');
  }

  const normalizedTahunAjaran = assignment.tahunAjaran?.trim() || '';
  if (!normalizedTahunAjaran) {
    throw new Error('Tahun ajaran wajib diisi.');
  }

  if (!Array.isArray(snapshots)) {
    throw new Error('Daftar snapshot siswa tidak valid.');
  }

  const seenSnapIds = new Set<string>();
  const seenSiswaIds = new Set<string>();

  for (const snap of snapshots) {
    if (!snap.id?.trim() || seenSnapIds.has(snap.id)) {
      throw new Error('Setiap snapshot siswa wajib memiliki ID yang unik.');
    }
    seenSnapIds.add(snap.id);

    if (snap.assignmentId && snap.assignmentId !== assignment.id) {
      throw new Error('Snapshot siswa memiliki assignmentId yang tidak sesuai dengan assignment.');
    }

    if (!snap.siswaId?.trim()) {
      throw new Error('Setiap snapshot siswa wajib memiliki siswaId yang valid.');
    }
    if (seenSiswaIds.has(snap.siswaId)) {
      throw new Error(`Terdapat duplikasi siswa (${snap.namaLengkapSnapshot || snap.siswaId}) pada daftar snapshot.`);
    }
    seenSiswaIds.add(snap.siswaId);

    if (!isValidCalendarDate(snap.tanggalMulai)) {
      throw new Error(`Tanggal mulai snapshot untuk ${snap.namaLengkapSnapshot || snap.siswaId} tidak valid.`);
    }
  }

  return runInWaliKelasTransaction(
    [
      STORE_NAMES.ASSIGNMENTS,
      STORE_NAMES.STUDENT_SNAPSHOTS,
      STORE_NAMES.SYNC_QUEUE,
      STORE_NAMES.OPERATION_LOG,
    ],
    'readwrite',
    async (_, stores) => {
      const assignmentStore = stores[STORE_NAMES.ASSIGNMENTS];
      const snapshotStore = stores[STORE_NAMES.STUDENT_SNAPSHOTS];
      const queueStore = stores[STORE_NAMES.SYNC_QUEUE];
      const logStore = stores[STORE_NAMES.OPERATION_LOG];

      const allAssignments = await idbGetAll<WaliKelasAssignment>(assignmentStore);

      const existingById = allAssignments.find((a) => a.id === assignment.id);
      if (existingById) {
        throw new Error(`Penugasan kelas binaan dengan ID ${assignment.id} sudah tersimpan.`);
      }

      const isAssignmentActive = assignment.status === 'aktif' && assignment.deletedAt === null;
      if (isAssignmentActive) {
        const conflict = allAssignments.find(
          (a) =>
            a.status === 'aktif' &&
            a.deletedAt === null &&
            a.tahunAjaran.trim() === normalizedTahunAjaran &&
            a.id !== assignment.id
        );

        if (conflict) {
          throw new Error(`Sudah ada kelas binaan aktif untuk Tahun Ajaran ${normalizedTahunAjaran}.`);
        }
      }

      const activeKeyIndex = snapshotStore.index('activeStudentAssignmentKey');
      for (const snap of snapshots) {
        const existingSnapById = await idbGet<WaliKelasStudentSnapshot>(snapshotStore, snap.id);
        if (existingSnapById) {
          throw new Error(`ID snapshot ${snap.id} sudah ada di penyimpanan.`);
        }

        if (snap.statusKeanggotaan === 'aktif' && snap.deletedAt === null) {
          const activeKey = `${assignment.id}::${snap.siswaId}`;
          const existingSnapByKey = await idbIndexGet<WaliKelasStudentSnapshot>(activeKeyIndex, activeKey);
          if (existingSnapByKey) {
            throw new Error(`Terdapat benturan keanggotaan aktif untuk siswa ${snap.siswaId}.`);
          }
        }
      }

      const now = new Date().toISOString();
      const assignmentCreateOpId = generateUniqueId('op');

      const preparedAssignment: WaliKelasAssignment = {
        ...assignment,
        tahunAjaran: normalizedTahunAjaran,
        lastOperationId: assignmentCreateOpId,
        syncStatus: assignment.syncStatus || 'pending',
        createdAt: assignment.createdAt || now,
        updatedAt: assignment.updatedAt || now,
      };
      if (preparedAssignment.status === 'aktif' && preparedAssignment.deletedAt === null) {
        preparedAssignment.activeTahunAjaranKey = normalizedTahunAjaran;
      } else {
        delete preparedAssignment.activeTahunAjaranKey;
      }
      preparedAssignment.payloadHash = computeCanonicalPayloadHash('assignments', preparedAssignment);

      const syncItems: AtomicSyncQueueItemInput[] = [
        {
          operationId: assignmentCreateOpId,
          collection: 'assignments',
          recordId: preparedAssignment.id,
          action: 'create',
          baseRevision: preparedAssignment.baseRevision,
          targetVersion: preparedAssignment.version,
          payload: { ...preparedAssignment } as Record<string, unknown>,
          payloadHash: preparedAssignment.payloadHash,
          dependencyIds: [],
          createdAt: preparedAssignment.createdAt,
        },
      ];

      const preparedSnapshots: WaliKelasStudentSnapshot[] = [];
      for (const snap of snapshots) {
        const snapCreateOpId = generateUniqueId('op');
        const preparedSnap: WaliKelasStudentSnapshot = {
          ...snap,
          assignmentId: preparedAssignment.id,
          lastOperationId: snapCreateOpId,
          syncStatus: snap.syncStatus || 'pending',
          createdAt: snap.createdAt || now,
          updatedAt: snap.updatedAt || now,
        };
        if (preparedSnap.statusKeanggotaan === 'aktif' && preparedSnap.deletedAt === null) {
          preparedSnap.activeStudentAssignmentKey = `${preparedAssignment.id}::${preparedSnap.siswaId}`;
        } else {
          delete preparedSnap.activeStudentAssignmentKey;
        }
        preparedSnap.payloadHash = computeCanonicalPayloadHash('studentSnapshots', preparedSnap);

        preparedSnapshots.push(preparedSnap);
        syncItems.push({
          operationId: snapCreateOpId,
          collection: 'studentSnapshots',
          recordId: preparedSnap.id,
          action: 'create',
          baseRevision: preparedSnap.baseRevision,
          targetVersion: preparedSnap.version,
          payload: { ...preparedSnap } as Record<string, unknown>,
          payloadHash: preparedSnap.payloadHash,
          dependencyIds: [assignmentCreateOpId],
          createdAt: preparedSnap.createdAt,
        });
      }

      await idbPut(assignmentStore, preparedAssignment);
      for (const snap of preparedSnapshots) {
        await idbPut(snapshotStore, snap);
      }

      await writeSyncOperationsInTransaction(queueStore, logStore, syncItems);
    }
  );
}

export async function getStudentSnapshotsForAssignment(assignmentId: string): Promise<WaliKelasStudentSnapshot[]> {
  const allSnaps = await getAllRecords<WaliKelasStudentSnapshot>(STORE_NAMES.STUDENT_SNAPSHOTS);
  return allSnaps.filter((s) => s.assignmentId === assignmentId && s.deletedAt === null);
}

export interface GetAttendanceByDateOptions {
  semester?: WaliKelasSemester | 'Ganjil' | 'Genap';
  includeDeleted?: boolean;
}

/**
 * Mengambil presensi harian untuk assignment dan tanggal tertentu menggunakan index `tanggal`
 * (tanpa full-store scan) disertai validasi format tanggal YYYY-MM-DD.
 */
export async function getAttendanceForAssignmentAndDate(
  assignmentId: string,
  tanggal: string,
  options: GetAttendanceByDateOptions = {}
): Promise<WaliKelasAttendance[]> {
  if (!assignmentId || !assignmentId.trim()) {
    throw new Error('ID assignment kelas binaan wajib diisi.');
  }

  if (!isValidCalendarDate(tanggal)) {
    throw new Error('Tanggal presensi tidak valid (harus menggunakan format YYYY-MM-DD).');
  }

  let normalizedSemester: WaliKelasSemester | null = null;
  if (options.semester !== undefined) {
    normalizedSemester = normalizeWaliKelasSemester(options.semester);
    if (!normalizedSemester) {
      throw new Error('Semester presensi tidak valid (harus Ganjil atau Genap).');
    }
  }

  const includeDeleted = options.includeDeleted === true;

  return runInWaliKelasTransaction([STORE_NAMES.ATTENDANCE], 'readonly', async (_, stores) => {
    const attendanceStore = stores[STORE_NAMES.ATTENDANCE];
    const recordsByDate = await idbIndexGetAll<WaliKelasAttendance>(
      attendanceStore.index('tanggal'),
      tanggal
    );

    return recordsByDate
      .filter(
        (record) =>
          Boolean(record) &&
          record.assignmentId === assignmentId &&
          (includeDeleted || record.deletedAt === null) &&
          (normalizedSemester === null || record.semester === normalizedSemester)
      )
      .sort((a, b) => {
        const snapCmp = a.snapshotId.localeCompare(b.snapshotId);
        return snapCmp !== 0 ? snapCmp : a.id.localeCompare(b.id);
      });
  });
}

export interface GetAttendanceByRangeParams {
  assignmentId: string;
  semester?: WaliKelasSemester | 'Ganjil' | 'Genap';
  startDate?: string;
  endDate?: string;
  includeDeleted?: boolean;
}

/**
 * Mengambil daftar presensi berdasarkan assignment, semester opsional, dan rentang tanggal opsional
 * menggunakan index `tanggal` (jika satu hari) atau index `assignmentId` (tanpa full-store scan).
 */
export async function getAttendanceForAssignmentByRange(
  params: GetAttendanceByRangeParams
): Promise<WaliKelasAttendance[]> {
  if (!params || !params.assignmentId || !params.assignmentId.trim()) {
    throw new Error('ID assignment kelas binaan wajib diisi.');
  }

  let normalizedSemester: WaliKelasSemester | null = null;
  if (params.semester !== undefined) {
    normalizedSemester = normalizeWaliKelasSemester(params.semester);
    if (!normalizedSemester) {
      throw new Error('Semester presensi tidak valid (harus Ganjil atau Genap).');
    }
  }

  if (params.startDate !== undefined && !isValidCalendarDate(params.startDate)) {
    throw new Error('Tanggal awal rentang presensi tidak valid (harus YYYY-MM-DD).');
  }

  if (params.endDate !== undefined && !isValidCalendarDate(params.endDate)) {
    throw new Error('Tanggal akhir rentang presensi tidak valid (harus YYYY-MM-DD).');
  }

  if (
    params.startDate !== undefined &&
    params.endDate !== undefined &&
    toCalendarEpochDay(params.endDate) < toCalendarEpochDay(params.startDate)
  ) {
    throw new Error(
      `Tanggal akhir (${params.endDate}) tidak boleh lebih awal dari tanggal awal (${params.startDate}).`
    );
  }

  const includeDeleted = params.includeDeleted === true;
  const isSingleDay =
    params.startDate !== undefined &&
    params.endDate !== undefined &&
    params.startDate === params.endDate;

  return runInWaliKelasTransaction([STORE_NAMES.ATTENDANCE], 'readonly', async (_, stores) => {
    const attendanceStore = stores[STORE_NAMES.ATTENDANCE];
    const records = isSingleDay
      ? await idbIndexGetAll<WaliKelasAttendance>(
          attendanceStore.index('tanggal'),
          params.startDate as string
        )
      : await idbIndexGetAll<WaliKelasAttendance>(
          attendanceStore.index('assignmentId'),
          params.assignmentId
        );

    return records
      .filter((record) => {
        if (!record) return false;
        if (record.assignmentId !== params.assignmentId) return false;
        if (!includeDeleted && record.deletedAt !== null) return false;
        if (normalizedSemester !== null && record.semester !== normalizedSemester) return false;
        if (params.startDate !== undefined && record.tanggal < params.startDate) return false;
        if (params.endDate !== undefined && record.tanggal > params.endDate) return false;
        return true;
      })
      .sort((a, b) => {
        const dateCmp = a.tanggal.localeCompare(b.tanggal);
        if (dateCmp !== 0) return dateCmp;
        const snapCmp = a.snapshotId.localeCompare(b.snapshotId);
        return snapCmp !== 0 ? snapCmp : a.id.localeCompare(b.id);
      });
  });
}

export interface GetAttendanceBatchesOptions {
  semester?: WaliKelasSemester | 'Ganjil' | 'Genap';
}

/**
 * Mengambil riwayat batch presensi untuk assignment (dan tanggal opsional)
 * menggunakan index `tanggal` atau `assignmentId` (tanpa full-store scan).
 */
export async function getAttendanceBatchesForAssignmentAndDate(
  assignmentId: string,
  tanggal?: string,
  options: GetAttendanceBatchesOptions = {}
): Promise<WaliKelasAttendanceBatch[]> {
  if (!assignmentId || !assignmentId.trim()) {
    throw new Error('ID assignment kelas binaan wajib diisi.');
  }

  if (tanggal !== undefined && !isValidCalendarDate(tanggal)) {
    throw new Error('Tanggal batch presensi tidak valid (harus YYYY-MM-DD).');
  }

  let normalizedSemester: WaliKelasSemester | null = null;
  if (options.semester !== undefined) {
    normalizedSemester = normalizeWaliKelasSemester(options.semester);
    if (!normalizedSemester) {
      throw new Error('Semester batch presensi tidak valid (harus Ganjil atau Genap).');
    }
  }

  return runInWaliKelasTransaction(
    [STORE_NAMES.ATTENDANCE_BATCHES],
    'readonly',
    async (_, stores) => {
      const batchStore = stores[STORE_NAMES.ATTENDANCE_BATCHES];
      const batches =
        tanggal !== undefined
          ? await idbIndexGetAll<WaliKelasAttendanceBatch>(batchStore.index('tanggal'), tanggal)
          : await idbIndexGetAll<WaliKelasAttendanceBatch>(
              batchStore.index('assignmentId'),
              assignmentId
            );

      return batches
        .filter(
          (batch) =>
            Boolean(batch) &&
            batch.assignmentId === assignmentId &&
            (tanggal === undefined || batch.tanggal === tanggal) &&
            (normalizedSemester === null || batch.semester === normalizedSemester)
        )
        .sort((a, b) => {
          const timeCmp = b.createdAt.localeCompare(a.createdAt);
          return timeCmp !== 0 ? timeCmp : b.batchId.localeCompare(a.batchId);
        });
    }
  );
}

// ==========================================
// PAKET 2 — PURE UTILITIES & BUSINESS RULES
// ==========================================

export const VALID_MEMBERSHIP_STATUSES: ReadonlyArray<WaliKelasMembershipStatus> = [
  'aktif',
  'mutasi_keluar',
  'lulus',
  'selesai',
];

export type SnapshotMasterSyncField =
  | 'namaLengkapSnapshot'
  | 'nisnSnapshot'
  | 'nisSnapshot'
  | 'jenisKelaminSnapshot';

export interface SnapshotMasterFieldDiff {
  field: SnapshotMasterSyncField;
  label: string;
  snapshotValue: string;
  masterValue: string;
}

export type SnapshotMasterDiffStatus = 'synced' | 'diff' | 'master_missing';

export interface SnapshotMasterDiffResult {
  snapshotId: string;
  siswaId: string;
  status: SnapshotMasterDiffStatus;
  masterSiswa: Siswa | null;
  diffs: SnapshotMasterFieldDiff[];
}

const ALLOWED_SYNC_FIELDS: ReadonlyArray<SnapshotMasterSyncField> = [
  'namaLengkapSnapshot',
  'nisnSnapshot',
  'nisSnapshot',
  'jenisKelaminSnapshot',
];

/**
 * Validasi tanggal kalender Gregorian dengan format ketat YYYY-MM-DD.
 */
export function isValidCalendarDate(dateStr: string): boolean {
  if (typeof dateStr !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

function toCalendarEpochDay(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
}

/**
 * Menghasilkan tanggal lokal dengan format YYYY-MM-DD (tanpa pergeseran UTC).
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidMembershipStatus(status: string): status is WaliKelasMembershipStatus {
  return (VALID_MEMBERSHIP_STATUSES as ReadonlyArray<string>).includes(status);
}

/**
 * Menentukan apakah snapshot siswa merupakan anggota kelas pada tanggal acuan.
 * - `tanggalMulai` inklusif.
 * - `tanggalSelesai` inklusif (hari terakhir masih menjadi anggota); `null` berarti masih aktif.
 * - Snapshot soft-deleted (`deletedAt !== null`) tidak pernah dianggap aktif.
 * - Status nonaktif (`mutasi_keluar` / `lulus` / `selesai`) wajib memiliki `tanggalSelesai` valid
 *   dan tetap dihitung pada tanggal historis <= `tanggalSelesai`.
 */
export function isStudentActiveOnDate(
  snapshot: WaliKelasStudentSnapshot,
  targetDate: string
): boolean {
  if (!snapshot || snapshot.deletedAt !== null) {
    return false;
  }

  if (!isValidMembershipStatus(snapshot.statusKeanggotaan)) {
    return false;
  }

  if (!isValidCalendarDate(targetDate) || !isValidCalendarDate(snapshot.tanggalMulai)) {
    return false;
  }

  const targetDay = toCalendarEpochDay(targetDate);
  const startDay = toCalendarEpochDay(snapshot.tanggalMulai);

  if (targetDay < startDay) {
    return false;
  }

  if (snapshot.statusKeanggotaan === 'aktif') {
    if (snapshot.tanggalSelesai === null) {
      return true;
    }
    if (!isValidCalendarDate(snapshot.tanggalSelesai)) {
      return false;
    }
    const endDay = toCalendarEpochDay(snapshot.tanggalSelesai);
    if (endDay < startDay) {
      return false;
    }
    return targetDay <= endDay;
  }

  // Status nonaktif harus memiliki tanggalSelesai valid agar konsisten dengan aturan bisnis
  if (snapshot.tanggalSelesai === null || !isValidCalendarDate(snapshot.tanggalSelesai)) {
    return false;
  }

  const endDay = toCalendarEpochDay(snapshot.tanggalSelesai);
  if (endDay < startDay) {
    return false;
  }

  return targetDay <= endDay;
}

/**
 * Mengembalikan daftar snapshot siswa yang aktif pada tanggal acuan tanpa memutasi sumber.
 */
export function getActiveStudentsOnDate(
  snapshots: WaliKelasStudentSnapshot[],
  targetDate: string
): WaliKelasStudentSnapshot[] {
  if (!Array.isArray(snapshots) || !isValidCalendarDate(targetDate)) {
    return [];
  }
  return snapshots.filter((snap) => isStudentActiveOnDate(snap, targetDate));
}

/**
 * Menghitung jumlah siswa aktif pada tanggal acuan.
 */
export function getActiveStudentCount(
  snapshots: WaliKelasStudentSnapshot[],
  targetDate: string
): number {
  return getActiveStudentsOnDate(snapshots, targetDate).length;
}

export interface MembershipPeriodBounds {
  tanggalMulai: string;
  tanggalSelesai: string | null;
}

export type SnapshotPeriodIssueCode =
  | 'invalid_start_date'
  | 'invalid_end_date'
  | 'end_before_start'
  | 'inactive_without_end_date';

export interface SnapshotPeriodIssue {
  snapshotId: string;
  assignmentId: string;
  siswaId: string;
  namaLengkapSnapshot: string;
  statusKeanggotaan: WaliKelasMembershipStatus;
  tanggalMulai: string;
  tanggalSelesai: string | null;
  issueCode: SnapshotPeriodIssueCode;
  detail: string;
}

export interface SnapshotPeriodOverlapItem {
  assignmentId: string;
  siswaId: string;
  snapshotAId: string;
  snapshotBId: string;
  namaLengkapSnapshot: string;
  periodA: MembershipPeriodBounds;
  periodB: MembershipPeriodBounds;
  overlapStart: string;
  overlapEnd: string | null;
  detail: string;
}

export interface SnapshotOverlapDiagnosticResult {
  hasIssues: boolean;
  checkedSnapshotCount: number;
  ignoredDeletedCount: number;
  overlaps: SnapshotPeriodOverlapItem[];
  invalidPeriods: SnapshotPeriodIssue[];
}

function getNextCalendarDate(dateStr: string): string | null {
  if (!isValidCalendarDate(dateStr)) return null;
  const nextEpochMs = (toCalendarEpochDay(dateStr) + 1) * 86400000;
  const utcDate = new Date(nextEpochMs);
  const year = utcDate.getUTCFullYear();
  const month = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatMembershipPeriodLabel(period: MembershipPeriodBounds): string {
  return `${period.tanggalMulai} s.d. ${period.tanggalSelesai ?? 'sekarang'}`;
}

function parseValidatedPeriodEpoch(
  period: MembershipPeriodBounds
): { startDay: number; endDay: number } {
  if (!isValidCalendarDate(period.tanggalMulai)) {
    throw new Error(
      `Tanggal mulai keanggotaan (${String(period.tanggalMulai)}) tidak valid (harus YYYY-MM-DD).`
    );
  }
  const startDay = toCalendarEpochDay(period.tanggalMulai);

  if (period.tanggalSelesai === null) {
    return { startDay, endDay: Number.POSITIVE_INFINITY };
  }

  if (!isValidCalendarDate(period.tanggalSelesai)) {
    throw new Error(
      `Tanggal selesai keanggotaan (${String(period.tanggalSelesai)}) tidak valid (harus YYYY-MM-DD atau null).`
    );
  }

  const endDay = toCalendarEpochDay(period.tanggalSelesai);
  if (endDay < startDay) {
    throw new Error(
      `Tanggal selesai (${period.tanggalSelesai}) tidak boleh lebih awal dari tanggal mulai (${period.tanggalMulai}).`
    );
  }

  return { startDay, endDay };
}

/**
 * Memeriksa apakah dua periode keanggotaan inklusif saling tumpang tindih.
 * - `tanggalSelesai === null` diperlakukan sebagai +Infinity (terbuka).
 * - Tanggal tidak valid melempar Error (fail-closed, tidak pernah dianggap non-overlap).
 */
function doMembershipPeriodsOverlap(
  periodA: MembershipPeriodBounds,
  periodB: MembershipPeriodBounds
): boolean {
  const a = parseValidatedPeriodEpoch(periodA);
  const b = parseValidatedPeriodEpoch(periodB);
  return a.startDay <= b.endDay && b.startDay <= a.endDay;
}

function collectSnapshotPeriodIssues(
  snapshot: WaliKelasStudentSnapshot
): SnapshotPeriodIssue[] {
  const issues: SnapshotPeriodIssue[] = [];
  const base = {
    snapshotId: snapshot.id,
    assignmentId: snapshot.assignmentId,
    siswaId: snapshot.siswaId,
    namaLengkapSnapshot: snapshot.namaLengkapSnapshot || snapshot.siswaId,
    statusKeanggotaan: snapshot.statusKeanggotaan,
    tanggalMulai: snapshot.tanggalMulai,
    tanggalSelesai: snapshot.tanggalSelesai,
  };

  const hasValidStart = isValidCalendarDate(snapshot.tanggalMulai);
  if (!hasValidStart) {
    issues.push({
      ...base,
      issueCode: 'invalid_start_date',
      detail: `Tanggal mulai tidak valid (${String(snapshot.tanggalMulai)})`,
    });
  }

  let hasValidEnd = false;
  if (snapshot.tanggalSelesai === null) {
    if (snapshot.statusKeanggotaan !== 'aktif') {
      issues.push({
        ...base,
        issueCode: 'inactive_without_end_date',
        detail: `Status nonaktif (${String(snapshot.statusKeanggotaan)}) tidak memiliki tanggal selesai`,
      });
    }
  } else if (!isValidCalendarDate(snapshot.tanggalSelesai)) {
    issues.push({
      ...base,
      issueCode: 'invalid_end_date',
      detail: `Tanggal selesai tidak valid (${String(snapshot.tanggalSelesai)})`,
    });
  } else {
    hasValidEnd = true;
  }

  if (
    hasValidStart &&
    hasValidEnd &&
    snapshot.tanggalSelesai !== null &&
    toCalendarEpochDay(snapshot.tanggalSelesai) < toCalendarEpochDay(snapshot.tanggalMulai)
  ) {
    issues.push({
      ...base,
      issueCode: 'end_before_start',
      detail: `Tanggal selesai (${snapshot.tanggalSelesai}) lebih awal dari tanggal mulai (${snapshot.tanggalMulai})`,
    });
  }

  return issues;
}

interface FindConflictingSiblingSnapshotParams {
  snapshots: WaliKelasStudentSnapshot[];
  assignmentId: string;
  siswaId: string;
  candidatePeriod: MembershipPeriodBounds;
  excludeSnapshotId?: string;
}

type SiblingSnapshotConflict =
  | {
      kind: 'invalid_sibling';
      snapshot: WaliKelasStudentSnapshot;
      issues: SnapshotPeriodIssue[];
    }
  | {
      kind: 'overlap';
      snapshot: WaliKelasStudentSnapshot;
      allOverlapping: WaliKelasStudentSnapshot[];
    };

function findConflictingSiblingSnapshot(
  params: FindConflictingSiblingSnapshotParams
): SiblingSnapshotConflict | null {
  parseValidatedPeriodEpoch(params.candidatePeriod);

  const siblings = params.snapshots
    .filter(
      (snap) =>
        Boolean(snap) &&
        snap.deletedAt === null &&
        snap.assignmentId === params.assignmentId &&
        snap.siswaId === params.siswaId &&
        snap.id !== params.excludeSnapshotId
    )
    .sort((a, b) => {
      const startCmp = (a.tanggalMulai || '').localeCompare(b.tanggalMulai || '');
      if (startCmp !== 0) return startCmp;
      return (a.id || '').localeCompare(b.id || '');
    });

  // Fail-closed: periksa validitas seluruh snapshot saudara terlebih dahulu tanpa mengubah data lama
  for (const sibling of siblings) {
    const issues = collectSnapshotPeriodIssues(sibling);
    if (issues.length > 0) {
      return {
        kind: 'invalid_sibling',
        snapshot: sibling,
        issues,
      };
    }
  }

  const overlapping: WaliKelasStudentSnapshot[] = [];
  for (const sibling of siblings) {
    if (
      doMembershipPeriodsOverlap(params.candidatePeriod, {
        tanggalMulai: sibling.tanggalMulai,
        tanggalSelesai: sibling.tanggalSelesai,
      })
    ) {
      overlapping.push(sibling);
    }
  }

  if (overlapping.length === 0) {
    return null;
  }

  // Untuk kandidat terbuka (tanggalSelesai === null), pilih benturan dengan akhir terbaru agar saran tanggal minimal akurat
  const representative =
    params.candidatePeriod.tanggalSelesai === null
      ? [...overlapping].sort((a, b) => {
          const endA =
            a.tanggalSelesai === null
              ? Number.POSITIVE_INFINITY
              : toCalendarEpochDay(a.tanggalSelesai);
          const endB =
            b.tanggalSelesai === null
              ? Number.POSITIVE_INFINITY
              : toCalendarEpochDay(b.tanggalSelesai);
          if (endA !== endB) return endB - endA;
          return a.id.localeCompare(b.id);
        })[0]
      : overlapping[0];

  return {
    kind: 'overlap',
    snapshot: representative,
    allOverlapping: overlapping,
  };
}

function assertNoSiblingSnapshotOverlap(
  params: FindConflictingSiblingSnapshotParams & {
    context: 'add' | 'update';
    studentLabel?: string;
  }
): void {
  const conflict = findConflictingSiblingSnapshot(params);
  if (!conflict) return;

  const studentName =
    params.studentLabel || conflict.snapshot.namaLengkapSnapshot || params.siswaId;

  if (conflict.kind === 'invalid_sibling') {
    const issueSummary = conflict.issues.map((item) => item.detail).join('; ');
    throw new Error(
      `Tidak dapat memverifikasi overlap periode untuk "${studentName}" karena snapshot riwayat (${conflict.snapshot.id}) memiliki data periode tidak valid: ${issueSummary}. Data historis tidak diubah otomatis.`
    );
  }

  const conflictingPeriodLabel = formatMembershipPeriodLabel({
    tanggalMulai: conflict.snapshot.tanggalMulai,
    tanggalSelesai: conflict.snapshot.tanggalSelesai,
  });

  if (params.context === 'add') {
    const nextStartDate =
      conflict.snapshot.tanggalSelesai !== null
        ? getNextCalendarDate(conflict.snapshot.tanggalSelesai)
        : null;
    const suggestion = nextStartDate
      ? ` Pilih tanggal mulai minimal ${nextStartDate}.`
      : '';
    throw new Error(
      `Periode keanggotaan baru untuk "${studentName}" (mulai ${params.candidatePeriod.tanggalMulai}) bertumpang tindih dengan snapshot riwayat (${conflict.snapshot.id}: ${conflictingPeriodLabel}).${suggestion}`
    );
  }

  const candidateLabel = formatMembershipPeriodLabel(params.candidatePeriod);
  throw new Error(
    `Periode keanggotaan yang diajukan untuk "${studentName}" (${candidateLabel}) bertumpang tindih dengan snapshot lain pada kelas binaan yang sama (${conflict.snapshot.id}: ${conflictingPeriodLabel}).`
  );
}

/**
 * Helper diagnostik READ-ONLY murni untuk mendeteksi overlap periode keanggotaan
 * dan anomali tanggal pada daftar snapshot siswa tanpa membuka transaksi maupun memutasi data.
 */
export function detectOverlappingStudentSnapshots(
  snapshots: ReadonlyArray<WaliKelasStudentSnapshot>
): SnapshotOverlapDiagnosticResult {
  if (!Array.isArray(snapshots)) {
    return {
      hasIssues: false,
      checkedSnapshotCount: 0,
      ignoredDeletedCount: 0,
      overlaps: [],
      invalidPeriods: [],
    };
  }

  let checkedSnapshotCount = 0;
  let ignoredDeletedCount = 0;
  const invalidPeriods: SnapshotPeriodIssue[] = [];
  const grouped = new Map<string, Map<string, WaliKelasStudentSnapshot[]>>();

  for (const snap of snapshots) {
    if (!snap) continue;
    if (snap.deletedAt !== null) {
      ignoredDeletedCount++;
      continue;
    }

    checkedSnapshotCount++;
    const issues = collectSnapshotPeriodIssues(snap);
    if (issues.length > 0) {
      invalidPeriods.push(...issues);
      continue;
    }

    let byStudent = grouped.get(snap.assignmentId);
    if (!byStudent) {
      byStudent = new Map<string, WaliKelasStudentSnapshot[]>();
      grouped.set(snap.assignmentId, byStudent);
    }
    let list = byStudent.get(snap.siswaId);
    if (!list) {
      list = [];
      byStudent.set(snap.siswaId, list);
    }
    list.push(snap);
  }

  const overlaps: SnapshotPeriodOverlapItem[] = [];

  for (const [assignmentId, byStudent] of grouped.entries()) {
    for (const [siswaId, studentSnapshots] of byStudent.entries()) {
      if (studentSnapshots.length < 2) continue;

      const sorted = [...studentSnapshots].sort((a, b) => {
        const startCmp = toCalendarEpochDay(a.tanggalMulai) - toCalendarEpochDay(b.tanggalMulai);
        if (startCmp !== 0) return startCmp;
        const endA =
          a.tanggalSelesai === null
            ? Number.POSITIVE_INFINITY
            : toCalendarEpochDay(a.tanggalSelesai);
        const endB =
          b.tanggalSelesai === null
            ? Number.POSITIVE_INFINITY
            : toCalendarEpochDay(b.tanggalSelesai);
        if (endA !== endB) return endA - endB;
        return a.id.localeCompare(b.id);
      });

      for (let i = 0; i < sorted.length; i++) {
        for (let j = i + 1; j < sorted.length; j++) {
          const snapA = sorted[i];
          const snapB = sorted[j];
          const periodA: MembershipPeriodBounds = {
            tanggalMulai: snapA.tanggalMulai,
            tanggalSelesai: snapA.tanggalSelesai,
          };
          const periodB: MembershipPeriodBounds = {
            tanggalMulai: snapB.tanggalMulai,
            tanggalSelesai: snapB.tanggalSelesai,
          };

          if (!doMembershipPeriodsOverlap(periodA, periodB)) {
            continue;
          }

          const overlapStart =
            toCalendarEpochDay(snapA.tanggalMulai) >= toCalendarEpochDay(snapB.tanggalMulai)
              ? snapA.tanggalMulai
              : snapB.tanggalMulai;

          let overlapEnd: string | null;
          if (snapA.tanggalSelesai === null && snapB.tanggalSelesai === null) {
            overlapEnd = null;
          } else if (snapA.tanggalSelesai === null) {
            overlapEnd = snapB.tanggalSelesai;
          } else if (snapB.tanggalSelesai === null) {
            overlapEnd = snapA.tanggalSelesai;
          } else {
            overlapEnd =
              toCalendarEpochDay(snapA.tanggalSelesai) <= toCalendarEpochDay(snapB.tanggalSelesai)
                ? snapA.tanggalSelesai
                : snapB.tanggalSelesai;
          }

          overlaps.push({
            assignmentId,
            siswaId,
            snapshotAId: snapA.id,
            snapshotBId: snapB.id,
            namaLengkapSnapshot:
              snapB.namaLengkapSnapshot || snapA.namaLengkapSnapshot || siswaId,
            periodA,
            periodB,
            overlapStart,
            overlapEnd,
            detail: `Overlap antara ${snapA.id} (${formatMembershipPeriodLabel(periodA)}) dan ${snapB.id} (${formatMembershipPeriodLabel(periodB)}) pada ${formatMembershipPeriodLabel({ tanggalMulai: overlapStart, tanggalSelesai: overlapEnd })}`,
          });
        }
      }
    }
  }

  return {
    hasIssues: overlaps.length > 0 || invalidPeriods.length > 0,
    checkedSnapshotCount,
    ignoredDeletedCount,
    overlaps,
    invalidPeriods,
  };
}

/**
 * Fungsi murni untuk mendeteksi perbedaan antara snapshot siswa dan master `Siswa`
 * pada tepat 4 field identitas (Nama Lengkap, NISN, NIS, Jenis Kelamin).
 */
export function detectSnapshotMasterDiff(
  snapshots: WaliKelasStudentSnapshot[],
  masterSiswaList: Siswa[]
): SnapshotMasterDiffResult[] {
  if (!Array.isArray(snapshots)) {
    return [];
  }

  const masterMap = new Map<string, Siswa>();
  if (Array.isArray(masterSiswaList)) {
    for (const siswa of masterSiswaList) {
      if (siswa && typeof siswa.id === 'string' && siswa.id.length > 0) {
        masterMap.set(siswa.id, siswa);
      }
    }
  }

  return snapshots.map((snapshot) => {
    const master = masterMap.get(snapshot.siswaId) ?? null;
    if (!master) {
      return {
        snapshotId: snapshot.id,
        siswaId: snapshot.siswaId,
        status: 'master_missing',
        masterSiswa: null,
        diffs: [],
      };
    }

    const diffs: SnapshotMasterFieldDiff[] = [];

    const snapNama = snapshot.namaLengkapSnapshot ?? '';
    const masterNama = master.namaLengkap ?? '';
    if (snapNama !== masterNama) {
      diffs.push({
        field: 'namaLengkapSnapshot',
        label: 'Nama Lengkap',
        snapshotValue: snapNama,
        masterValue: masterNama,
      });
    }

    const snapNisn = snapshot.nisnSnapshot ?? '';
    const masterNisn = master.nisn ?? '';
    if (snapNisn !== masterNisn) {
      diffs.push({
        field: 'nisnSnapshot',
        label: 'NISN',
        snapshotValue: snapNisn,
        masterValue: masterNisn,
      });
    }

    const snapNis = snapshot.nisSnapshot ?? '';
    const masterNis = master.nis ?? '';
    if (snapNis !== masterNis) {
      diffs.push({
        field: 'nisSnapshot',
        label: 'NIS',
        snapshotValue: snapNis,
        masterValue: masterNis,
      });
    }

    const snapJk = snapshot.jenisKelaminSnapshot;
    const masterJk = master.jenisKelamin;
    if (snapJk !== masterJk) {
      diffs.push({
        field: 'jenisKelaminSnapshot',
        label: 'Jenis Kelamin',
        snapshotValue: snapJk,
        masterValue: masterJk,
      });
    }

    return {
      snapshotId: snapshot.id,
      siswaId: snapshot.siswaId,
      status: diffs.length > 0 ? 'diff' : 'synced',
      masterSiswa: master,
      diffs,
    };
  });
}

// ==========================================
// INTERNAL ATOMIC TRANSACTION HELPERS
// ==========================================

function generateUniqueId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  const timePart = Date.now().toString(36);
  const randA = Math.random().toString(36).slice(2, 10);
  const randB = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${timePart}_${randA}_${randB}`;
}

function fnv1aHash32(input: string, seed: number): string {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function computeCanonicalPayloadHash(
  collection: 'assignments',
  record: WaliKelasAssignment
): string;
export function computeCanonicalPayloadHash(
  collection: 'studentSnapshots',
  record: WaliKelasStudentSnapshot
): string;
export function computeCanonicalPayloadHash(
  collection: 'attendance',
  record: WaliKelasAttendance
): string;
export function computeCanonicalPayloadHash(
  collection: 'assignments' | 'studentSnapshots' | 'attendance',
  record: WaliKelasAssignment | WaliKelasStudentSnapshot | WaliKelasAttendance
): string {
  let canonicalObject: Record<string, unknown>;

  if (collection === 'assignments') {
    const asg = record as WaliKelasAssignment;
    canonicalObject = {
      deletedAt: asg.deletedAt,
      id: asg.id,
      kelasId: asg.kelasId,
      namaKelasSnapshot: asg.namaKelasSnapshot,
      namaWaliKelasSnapshot: asg.namaWaliKelasSnapshot,
      nipWaliKelasSnapshot: asg.nipWaliKelasSnapshot,
      status: asg.status,
      tahunAjaran: asg.tahunAjaran,
    };
  } else if (collection === 'studentSnapshots') {
    const snap = record as WaliKelasStudentSnapshot;
    canonicalObject = {
      assignmentId: snap.assignmentId,
      deletedAt: snap.deletedAt,
      id: snap.id,
      jenisKelaminSnapshot: snap.jenisKelaminSnapshot,
      namaLengkapSnapshot: snap.namaLengkapSnapshot,
      nisSnapshot: snap.nisSnapshot,
      nisnSnapshot: snap.nisnSnapshot,
      siswaId: snap.siswaId,
      statusKeanggotaan: snap.statusKeanggotaan,
      tanggalMulai: snap.tanggalMulai,
      tanggalSelesai: snap.tanggalSelesai,
    };
  } else {
    const att = record as WaliKelasAttendance;
    // Mengecualikan lastBatchId dan metadata sinkronisasi agar deteksi unchanged (skippedUnchangedCount) akurat
    canonicalObject = {
      assignmentId: att.assignmentId,
      catatan: att.catatan,
      deletedAt: att.deletedAt,
      id: att.id,
      semester: att.semester,
      snapshotId: att.snapshotId,
      status: att.status,
      tanggal: att.tanggal,
    };
  }

  const serialized = JSON.stringify(canonicalObject);
  return `fnv1a_${fnv1aHash32(serialized, 0x811c9dc5)}${fnv1aHash32(serialized, 0x9e3779b9)}`;
}

function resolveNextBaseRevision(meta: WaliKelasSyncMeta): number {
  return meta.syncStatus === 'synced' ? meta.lastSyncedVersion : meta.baseRevision;
}

function idbGet<T>(store: IDBObjectStore, key: IDBValidKey): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as T) || null);
    req.onerror = () => reject(req.error);
  });
}

function idbGetAll<T>(store: IDBObjectStore): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

function idbIndexGet<T>(index: IDBIndex, key: IDBValidKey): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const req = index.get(key);
    req.onsuccess = () => resolve((req.result as T) || null);
    req.onerror = () => reject(req.error);
  });
}

function idbIndexGetAll<T>(index: IDBIndex, key: IDBValidKey): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const req = index.getAll(key);
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

function idbPut<T>(store: IDBObjectStore, record: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const req = store.put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

const ACTIVE_UPDATE_DEPENDENCY_STATUSES: ReadonlySet<WaliKelasQueueStatus> = new Set([
  'pending',
  'processing',
  'uncertain',
]);

function compareSyncOpsAsc(a: WaliKelasSyncOperation, b: WaliKelasSyncOperation): number {
  if (a.sequence !== b.sequence) return a.sequence - b.sequence;
  const timeCmp = a.createdAt.localeCompare(b.createdAt);
  if (timeCmp !== 0) return timeCmp;
  return a.operationId.localeCompare(b.operationId);
}

export interface ResolveUpdateDependencyOptions {
  excludeOperationId?: string;
  parentAssignmentCreate?: {
    assignmentId: string;
    lastSyncedVersion: number;
  };
  parentSnapshotCreate?: {
    snapshotId: string;
    lastSyncedVersion: number;
  };
}

/**
 * Menentukan daftar dependencyIds untuk operasi create/update/archive dari antrean yang sudah ada
 * di dalam transaksi yang sama (hanya mengarah ke operasi sebelumnya, bebas siklus).
 */
export function resolveRecordUpdateDependencyIds(
  existingOps: WaliKelasSyncOperation[],
  collection: WaliKelasCollectionName,
  record: Pick<WaliKelasSyncMeta, 'id' | 'lastSyncedVersion'>,
  options: ResolveUpdateDependencyOptions = {}
): string[] {
  if (!Array.isArray(existingOps) || !record?.id) {
    return [];
  }

  const excludeOperationId =
    typeof options.excludeOperationId === 'string' ? options.excludeOperationId : undefined;
  const syncedVersion = record.lastSyncedVersion;
  const { parentAssignmentCreate, parentSnapshotCreate } = options;

  const isEligibleBase = (op: WaliKelasSyncOperation): boolean =>
    Boolean(op) &&
    typeof op.operationId === 'string' &&
    op.operationId.length > 0 &&
    op.operationId !== excludeOperationId &&
    op.status !== 'completed';

  const sameRecordOps = existingOps.filter(
    (op) =>
      isEligibleBase(op) &&
      op.collection === collection &&
      op.recordId === record.id &&
      op.targetVersion > syncedVersion
  );

  const selectedOps: WaliKelasSyncOperation[] = [];

  // 1. Hard prerequisite: semua 'create' belum selesai saat record belum pernah tersinkron
  const unfinishedCreates =
    syncedVersion === 0 ? sameRecordOps.filter((op) => op.action === 'create') : [];
  selectedOps.push(...unfinishedCreates);

  // 2. Fallback parent assignment 'create' untuk snapshot lama tanpa op 'create' sendiri
  if (
    collection === 'studentSnapshots' &&
    syncedVersion === 0 &&
    unfinishedCreates.length === 0 &&
    parentAssignmentCreate &&
    parentAssignmentCreate.lastSyncedVersion === 0
  ) {
    const parentCreates = existingOps.filter(
      (op) =>
        isEligibleBase(op) &&
        op.collection === 'assignments' &&
        op.recordId === parentAssignmentCreate.assignmentId &&
        op.action === 'create' &&
        op.targetVersion > parentAssignmentCreate.lastSyncedVersion
    );
    selectedOps.push(...parentCreates);
  }

  // 2b. Dependency parent snapshot 'create' (dan fallback/pelengkap assignment 'create') untuk attendance
  if (collection === 'attendance' && syncedVersion === 0) {
    const unfinishedSnapCreates =
      parentSnapshotCreate && parentSnapshotCreate.lastSyncedVersion === 0
        ? existingOps.filter(
            (op) =>
              isEligibleBase(op) &&
              op.collection === 'studentSnapshots' &&
              op.recordId === parentSnapshotCreate.snapshotId &&
              op.action === 'create' &&
              op.targetVersion > parentSnapshotCreate.lastSyncedVersion
          )
        : [];

    const unfinishedAsgCreates =
      parentAssignmentCreate && parentAssignmentCreate.lastSyncedVersion === 0
        ? existingOps.filter(
            (op) =>
              isEligibleBase(op) &&
              op.collection === 'assignments' &&
              op.recordId === parentAssignmentCreate.assignmentId &&
              op.action === 'create' &&
              op.targetVersion > parentAssignmentCreate.lastSyncedVersion
          )
        : [];

    const coveredByAttCreates = new Set<string>();
    for (const attCreateOp of unfinishedCreates) {
      if (Array.isArray(attCreateOp.dependencyIds)) {
        for (const depId of attCreateOp.dependencyIds) {
          coveredByAttCreates.add(depId);
        }
      }
    }

    for (const snapOp of unfinishedSnapCreates) {
      if (!coveredByAttCreates.has(snapOp.operationId)) {
        selectedOps.push(snapOp);
      }
    }

    const coveredBySnapOrAttCreates = new Set<string>(coveredByAttCreates);
    for (const snapOp of unfinishedSnapCreates) {
      if (Array.isArray(snapOp.dependencyIds)) {
        for (const depId of snapOp.dependencyIds) {
          coveredBySnapOrAttCreates.add(depId);
        }
      }
    }

    for (const asgOp of unfinishedAsgCreates) {
      if (!coveredBySnapOrAttCreates.has(asgOp.operationId)) {
        selectedOps.push(asgOp);
      }
    }
  }

  // 3. Tail chaining: 1 op 'update'/'soft_delete' aktif terbaru (pending | processing | uncertain)
  //    Op lama berstatus 'failed' atau 'conflict' tidak otomatis dijadikan dependency baru.
  const activePriorMutations = sameRecordOps
    .filter(
      (op) =>
        (op.action === 'update' || op.action === 'soft_delete') &&
        ACTIVE_UPDATE_DEPENDENCY_STATUSES.has(op.status)
    )
    .sort(compareSyncOpsAsc);

  if (activePriorMutations.length > 0) {
    selectedOps.push(activePriorMutations[activePriorMutations.length - 1]);
  }

  selectedOps.sort(compareSyncOpsAsc);

  const seen = new Set<string>();
  const dependencyIds: string[] = [];
  for (const op of selectedOps) {
    if (!seen.has(op.operationId)) {
      seen.add(op.operationId);
      dependencyIds.push(op.operationId);
    }
  }

  return dependencyIds;
}

async function assertActiveAssignmentInTransaction(
  assignmentStore: IDBObjectStore,
  assignmentId: string,
  errorMessage: string = 'Assignment kelas binaan tidak ditemukan atau sudah berstatus arsip.'
): Promise<WaliKelasAssignment> {
  if (!assignmentId?.trim()) {
    throw new Error(errorMessage);
  }
  const assignment = await idbGet<WaliKelasAssignment>(assignmentStore, assignmentId);
  if (!assignment || assignment.deletedAt !== null || assignment.status !== 'aktif') {
    throw new Error(errorMessage);
  }
  return assignment;
}

interface AtomicSyncQueueItemInput {
  operationId: string;
  collection: WaliKelasCollectionName;
  recordId: string;
  action: WaliKelasOperationAction;
  baseRevision: number;
  targetVersion: number;
  payload: Record<string, unknown>;
  payloadHash: string;
  dependencyIds: string[];
  createdAt: string;
  batchId?: string | null;
}

async function writeSyncOperationsInTransaction(
  queueStore: IDBObjectStore,
  logStore: IDBObjectStore,
  items: AtomicSyncQueueItemInput[],
  preloadedExistingOps?: WaliKelasSyncOperation[]
): Promise<void> {
  if (items.length === 0) return;

  const existingOps =
    preloadedExistingOps ?? (await idbGetAll<WaliKelasSyncOperation>(queueStore));
  let nextSequence = existingOps.reduce((max, op) => (op.sequence > max ? op.sequence : max), 0) + 1;

  for (const item of items) {
    const sequence = nextSequence++;
    const batchId = item.batchId ?? null;

    const syncOp: WaliKelasSyncOperation = {
      operationId: item.operationId,
      sequence,
      batchId,
      collection: item.collection,
      recordId: item.recordId,
      action: item.action,
      baseRevision: item.baseRevision,
      targetVersion: item.targetVersion,
      payload: item.payload,
      payloadHash: item.payloadHash,
      dependencyIds: item.dependencyIds,
      status: 'pending',
      retryCount: 0,
      maxRetries: 3,
      nextRetryAt: null,
      lastAttemptAt: null,
      lastError: null,
      processingSessionId: null,
      createdAt: item.createdAt,
    };

    const opLog: WaliKelasOperationLog = {
      operationId: item.operationId,
      batchId,
      collection: item.collection,
      recordId: item.recordId,
      action: item.action,
      status: 'pending',
      processingSessionId: null,
      startTime: item.createdAt,
      endTime: null,
      retryCount: 0,
      lastError: null,
    };

    await idbPut(queueStore, syncOp);
    await idbPut(logStore, opLog);
  }
}

// ==========================================
// PAKET 2 — ATOMIC STORAGE APIs
// ==========================================

export interface UpdateStudentMembershipStatusParams {
  snapshotId: string;
  statusKeanggotaan: WaliKelasMembershipStatus;
  tanggalSelesai: string | null;
}

/**
 * Memperbarui status dan tanggal selesai keanggotaan siswa secara atomik
 * bersama wk_sync_queue dan wk_operation_log.
 */
export async function updateStudentMembershipStatus(
  params: UpdateStudentMembershipStatusParams
): Promise<WaliKelasStudentSnapshot> {
  if (!params || !params.snapshotId) {
    throw new Error('ID snapshot siswa wajib diisi.');
  }

  if (!isValidMembershipStatus(params.statusKeanggotaan)) {
    throw new Error(`Status keanggotaan tidak valid: ${String(params.statusKeanggotaan)}.`);
  }

  if (params.statusKeanggotaan === 'aktif') {
    if (params.tanggalSelesai !== null) {
      throw new Error('Status aktif harus memiliki tanggal selesai bernilai null.');
    }
  } else {
    if (params.tanggalSelesai === null || !isValidCalendarDate(params.tanggalSelesai)) {
      throw new Error('Status nonaktif wajib menyertakan tanggal selesai yang valid (YYYY-MM-DD).');
    }
  }

  return runInWaliKelasTransaction(
    [
      STORE_NAMES.ASSIGNMENTS,
      STORE_NAMES.STUDENT_SNAPSHOTS,
      STORE_NAMES.SYNC_QUEUE,
      STORE_NAMES.OPERATION_LOG,
    ],
    'readwrite',
    async (_, stores) => {
      const assignmentStore = stores[STORE_NAMES.ASSIGNMENTS];
      const snapshotStore = stores[STORE_NAMES.STUDENT_SNAPSHOTS];
      const queueStore = stores[STORE_NAMES.SYNC_QUEUE];
      const logStore = stores[STORE_NAMES.OPERATION_LOG];

      const existing = await idbGet<WaliKelasStudentSnapshot>(snapshotStore, params.snapshotId);
      if (!existing || existing.deletedAt !== null) {
        throw new Error('Data snapshot siswa tidak ditemukan atau sudah dihapus.');
      }

      const assignment = await assertActiveAssignmentInTransaction(
        assignmentStore,
        existing.assignmentId,
        'Assignment kelas binaan tidak ditemukan atau sudah berstatus arsip. Perubahan status keanggotaan tidak diizinkan.'
      );

      if (!isValidCalendarDate(existing.tanggalMulai)) {
        throw new Error('Tanggal mulai keanggotaan pada snapshot tidak valid.');
      }

      if (params.tanggalSelesai !== null) {
        if (toCalendarEpochDay(params.tanggalSelesai) < toCalendarEpochDay(existing.tanggalMulai)) {
          throw new Error(
            `Tanggal selesai (${params.tanggalSelesai}) tidak boleh lebih awal dari tanggal mulai (${existing.tanggalMulai}).`
          );
        }
      }

      const expectedActiveKey = `${existing.assignmentId}::${existing.siswaId}`;
      const assignmentSnaps = await idbIndexGetAll<WaliKelasStudentSnapshot>(
        snapshotStore.index('assignmentId'),
        existing.assignmentId
      );

      if (params.statusKeanggotaan === 'aktif') {
        const keyCollision = await idbIndexGet<WaliKelasStudentSnapshot>(
          snapshotStore.index('activeStudentAssignmentKey'),
          expectedActiveKey
        );
        if (keyCollision && keyCollision.id !== existing.id) {
          throw new Error(
            'Siswa ini sudah memiliki keanggotaan aktif lain pada kelas binaan yang sama.'
          );
        }

        const duplicateActive = assignmentSnaps.find(
          (snap) =>
            snap.id !== existing.id &&
            snap.deletedAt === null &&
            snap.siswaId === existing.siswaId &&
            snap.statusKeanggotaan === 'aktif'
        );
        if (duplicateActive) {
          throw new Error(
            'Siswa ini sudah memiliki keanggotaan aktif lain pada kelas binaan yang sama.'
          );
        }
      }

      const candidateEndDate =
        params.statusKeanggotaan === 'aktif' ? null : params.tanggalSelesai;
      assertNoSiblingSnapshotOverlap({
        snapshots: assignmentSnaps,
        assignmentId: existing.assignmentId,
        siswaId: existing.siswaId,
        candidatePeriod: {
          tanggalMulai: existing.tanggalMulai,
          tanggalSelesai: candidateEndDate,
        },
        excludeSnapshotId: existing.id,
        context: 'update',
        studentLabel: existing.namaLengkapSnapshot,
      });

      const now = new Date().toISOString();
      const operationId = generateUniqueId('op');

      const updated: WaliKelasStudentSnapshot = {
        ...existing,
        statusKeanggotaan: params.statusKeanggotaan,
        tanggalSelesai: params.statusKeanggotaan === 'aktif' ? null : params.tanggalSelesai,
        version: existing.version + 1,
        baseRevision: resolveNextBaseRevision(existing),
        lastOperationId: operationId,
        syncStatus: 'pending',
        updatedAt: now,
      };

      if (params.statusKeanggotaan === 'aktif') {
        updated.activeStudentAssignmentKey = expectedActiveKey;
      } else {
        delete updated.activeStudentAssignmentKey;
      }

      updated.payloadHash = computeCanonicalPayloadHash('studentSnapshots', updated);

      const existingOps = await idbGetAll<WaliKelasSyncOperation>(queueStore);
      const dependencyIds = resolveRecordUpdateDependencyIds(
        existingOps,
        'studentSnapshots',
        existing,
        {
          excludeOperationId: operationId,
          parentAssignmentCreate: {
            assignmentId: assignment.id,
            lastSyncedVersion: assignment.lastSyncedVersion,
          },
        }
      );

      await idbPut(snapshotStore, updated);

      await writeSyncOperationsInTransaction(
        queueStore,
        logStore,
        [
          {
            operationId,
            collection: 'studentSnapshots',
            recordId: updated.id,
            action: 'update',
            baseRevision: updated.baseRevision,
            targetVersion: updated.version,
            payload: { ...updated } as Record<string, unknown>,
            payloadHash: updated.payloadHash,
            dependencyIds,
            createdAt: now,
          },
        ],
        existingOps
      );

      return updated;
    }
  );
}

export interface AddStudentSnapshotParams {
  assignmentId: string;
  siswa: Siswa;
  tanggalMulai: string;
}

/**
 * Menambahkan snapshot siswa susulan baru ke assignment aktif secara atomik.
 * Selalu membuat snapshot baru (tidak mengaktifkan ulang snapshot historis yang sudah keluar).
 */
export async function addStudentSnapshotToAssignment(
  params: AddStudentSnapshotParams
): Promise<WaliKelasStudentSnapshot> {
  if (!params || !params.assignmentId) {
    throw new Error('ID assignment kelas binaan wajib diisi.');
  }

  if (!params.siswa || !params.siswa.id || !params.siswa.namaLengkap) {
    throw new Error('Data siswa master tidak lengkap atau tidak ditemukan.');
  }

  if (params.siswa.jenisKelamin !== 'L' && params.siswa.jenisKelamin !== 'P') {
    throw new Error('Jenis kelamin siswa master harus L atau P.');
  }

  if (!isValidCalendarDate(params.tanggalMulai)) {
    throw new Error('Tanggal mulai keanggotaan harus valid dengan format YYYY-MM-DD.');
  }

  return runInWaliKelasTransaction(
    [
      STORE_NAMES.ASSIGNMENTS,
      STORE_NAMES.STUDENT_SNAPSHOTS,
      STORE_NAMES.SYNC_QUEUE,
      STORE_NAMES.OPERATION_LOG,
    ],
    'readwrite',
    async (_, stores) => {
      const assignmentStore = stores[STORE_NAMES.ASSIGNMENTS];
      const snapshotStore = stores[STORE_NAMES.STUDENT_SNAPSHOTS];
      const queueStore = stores[STORE_NAMES.SYNC_QUEUE];
      const logStore = stores[STORE_NAMES.OPERATION_LOG];

      const assignment = await assertActiveAssignmentInTransaction(
        assignmentStore,
        params.assignmentId
      );

      const activeKey = `${params.assignmentId}::${params.siswa.id}`;
      const existingByKey = await idbIndexGet<WaliKelasStudentSnapshot>(
        snapshotStore.index('activeStudentAssignmentKey'),
        activeKey
      );
      if (existingByKey) {
        throw new Error(
          `Siswa "${params.siswa.namaLengkap}" sudah terdaftar aktif di kelas binaan ini.`
        );
      }

      const assignmentSnapshots = await idbIndexGetAll<WaliKelasStudentSnapshot>(
        snapshotStore.index('assignmentId'),
        params.assignmentId
      );
      const alreadyActive = assignmentSnapshots.find(
        (snap) =>
          snap.deletedAt === null &&
          snap.siswaId === params.siswa.id &&
          snap.statusKeanggotaan === 'aktif'
      );
      if (alreadyActive) {
        throw new Error(
          `Siswa "${params.siswa.namaLengkap}" sudah terdaftar aktif di kelas binaan ini.`
        );
      }

      assertNoSiblingSnapshotOverlap({
        snapshots: assignmentSnapshots,
        assignmentId: params.assignmentId,
        siswaId: params.siswa.id,
        candidatePeriod: {
          tanggalMulai: params.tanggalMulai,
          tanggalSelesai: null,
        },
        context: 'add',
        studentLabel: params.siswa.namaLengkap,
      });

      const existingOps = await idbGetAll<WaliKelasSyncOperation>(queueStore);
      const pendingParentCreateOps =
        assignment.lastSyncedVersion === 0
          ? Array.from(
              new Set(
                existingOps
                  .filter(
                    (op) =>
                      op.collection === 'assignments' &&
                      op.recordId === params.assignmentId &&
                      op.action === 'create' &&
                      op.status !== 'completed' &&
                      op.targetVersion > assignment.lastSyncedVersion
                  )
                  .sort(compareSyncOpsAsc)
                  .map((op) => op.operationId)
              )
            )
          : [];

      const now = new Date().toISOString();
      const snapshotId = generateUniqueId('snp');
      const operationId = generateUniqueId('op');

      const newSnapshot: WaliKelasStudentSnapshot = {
        id: snapshotId,
        version: 1,
        baseRevision: 0,
        lastSyncedVersion: 0,
        serverSeq: 0,
        lastOperationId: operationId,
        syncStatus: 'pending',
        payloadHash: '',
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        assignmentId: params.assignmentId,
        siswaId: params.siswa.id,
        nisnSnapshot: params.siswa.nisn || '',
        nisSnapshot: params.siswa.nis || '',
        namaLengkapSnapshot: params.siswa.namaLengkap,
        jenisKelaminSnapshot: params.siswa.jenisKelamin,
        tanggalMulai: params.tanggalMulai,
        tanggalSelesai: null,
        statusKeanggotaan: 'aktif',
        activeStudentAssignmentKey: activeKey,
      };

      newSnapshot.payloadHash = computeCanonicalPayloadHash('studentSnapshots', newSnapshot);

      await idbPut(snapshotStore, newSnapshot);

      await writeSyncOperationsInTransaction(
        queueStore,
        logStore,
        [
          {
            operationId,
            collection: 'studentSnapshots',
            recordId: newSnapshot.id,
            action: 'create',
            baseRevision: 0,
            targetVersion: 1,
            payload: { ...newSnapshot } as Record<string, unknown>,
            payloadHash: newSnapshot.payloadHash,
            dependencyIds: pendingParentCreateOps,
            createdAt: now,
          },
        ],
        existingOps
      );

      return newSnapshot;
    }
  );
}

export interface SyncStudentSnapshotWithMasterParams {
  snapshotId: string;
  masterSiswaList: Siswa[];
  approvedFields?: SnapshotMasterSyncField[];
}

/**
 * Memperbarui 4 field identitas snapshot berdasarkan master `Siswa` atas persetujuan eksplisit pengguna.
 * Tidak mengubah siswaId, tanggal keanggotaan, status, hubungan assignment, atau data master.
 */
export async function syncStudentSnapshotWithMaster(
  params: SyncStudentSnapshotWithMasterParams
): Promise<WaliKelasStudentSnapshot> {
  if (!params || !params.snapshotId) {
    throw new Error('ID snapshot siswa wajib diisi.');
  }

  const fieldsToSync: SnapshotMasterSyncField[] =
    params.approvedFields !== undefined ? params.approvedFields : [...ALLOWED_SYNC_FIELDS];

  if (fieldsToSync.length === 0) {
    throw new Error('Tidak ada field identitas yang disetujui untuk disinkronkan.');
  }

  for (const field of fieldsToSync) {
    if (!ALLOWED_SYNC_FIELDS.includes(field)) {
      throw new Error(`Field sinkronisasi tidak diizinkan: ${String(field)}.`);
    }
  }

  return runInWaliKelasTransaction(
    [
      STORE_NAMES.ASSIGNMENTS,
      STORE_NAMES.STUDENT_SNAPSHOTS,
      STORE_NAMES.SYNC_QUEUE,
      STORE_NAMES.OPERATION_LOG,
    ],
    'readwrite',
    async (_, stores) => {
      const assignmentStore = stores[STORE_NAMES.ASSIGNMENTS];
      const snapshotStore = stores[STORE_NAMES.STUDENT_SNAPSHOTS];
      const queueStore = stores[STORE_NAMES.SYNC_QUEUE];
      const logStore = stores[STORE_NAMES.OPERATION_LOG];

      const existing = await idbGet<WaliKelasStudentSnapshot>(snapshotStore, params.snapshotId);
      if (!existing || existing.deletedAt !== null) {
        throw new Error('Data snapshot siswa tidak ditemukan atau sudah dihapus.');
      }

      const assignment = await assertActiveAssignmentInTransaction(
        assignmentStore,
        existing.assignmentId,
        'Assignment kelas binaan tidak ditemukan atau sudah berstatus arsip. Sinkronisasi data master tidak diizinkan.'
      );

      const master = Array.isArray(params.masterSiswaList)
        ? params.masterSiswaList.find((s) => s.id === existing.siswaId) ?? null
        : null;

      if (!master) {
        throw new Error(
          'Data master siswa tidak ditemukan pada Data Siswa. Identitas historis snapshot tetap dipertahankan.'
        );
      }

      const updated: WaliKelasStudentSnapshot = { ...existing };
      let hasChanges = false;

      for (const field of fieldsToSync) {
        if (field === 'namaLengkapSnapshot') {
          const nextVal = master.namaLengkap ?? '';
          if (updated.namaLengkapSnapshot !== nextVal) {
            updated.namaLengkapSnapshot = nextVal;
            hasChanges = true;
          }
        } else if (field === 'nisnSnapshot') {
          const nextVal = master.nisn ?? '';
          if (updated.nisnSnapshot !== nextVal) {
            updated.nisnSnapshot = nextVal;
            hasChanges = true;
          }
        } else if (field === 'nisSnapshot') {
          const nextVal = master.nis ?? '';
          if (updated.nisSnapshot !== nextVal) {
            updated.nisSnapshot = nextVal;
            hasChanges = true;
          }
        } else if (field === 'jenisKelaminSnapshot') {
          if (master.jenisKelamin !== 'L' && master.jenisKelamin !== 'P') {
            throw new Error('Jenis kelamin pada data master tidak valid.');
          }
          if (updated.jenisKelaminSnapshot !== master.jenisKelamin) {
            updated.jenisKelaminSnapshot = master.jenisKelamin;
            hasChanges = true;
          }
        }
      }

      if (!hasChanges) {
        return existing;
      }

      const now = new Date().toISOString();
      const operationId = generateUniqueId('op');

      updated.version = existing.version + 1;
      updated.baseRevision = resolveNextBaseRevision(existing);
      updated.lastOperationId = operationId;
      updated.syncStatus = 'pending';
      updated.updatedAt = now;
      updated.payloadHash = computeCanonicalPayloadHash('studentSnapshots', updated);

      const existingOps = await idbGetAll<WaliKelasSyncOperation>(queueStore);
      const dependencyIds = resolveRecordUpdateDependencyIds(
        existingOps,
        'studentSnapshots',
        existing,
        {
          excludeOperationId: operationId,
          parentAssignmentCreate: {
            assignmentId: assignment.id,
            lastSyncedVersion: assignment.lastSyncedVersion,
          },
        }
      );

      await idbPut(snapshotStore, updated);

      await writeSyncOperationsInTransaction(
        queueStore,
        logStore,
        [
          {
            operationId,
            collection: 'studentSnapshots',
            recordId: updated.id,
            action: 'update',
            baseRevision: updated.baseRevision,
            targetVersion: updated.version,
            payload: { ...updated } as Record<string, unknown>,
            payloadHash: updated.payloadHash,
            dependencyIds,
            createdAt: now,
          },
        ],
        existingOps
      );

      return updated;
    }
  );
}

export interface ArchiveAndReplaceAssignmentParams {
  oldAssignmentId: string;
  newAssignment: WaliKelasAssignment;
  newSnapshots: WaliKelasStudentSnapshot[];
}

export interface ArchiveAndReplaceAssignmentResult {
  archivedAssignment: WaliKelasAssignment;
  newAssignment: WaliKelasAssignment;
  newSnapshots: WaliKelasStudentSnapshot[];
}

/**
 * Mengarsipkan assignment aktif lama dan menyimpan assignment baru beserta snapshot siswanya
 * dalam tahun ajaran yang sama secara atomik penuh.
 */
export async function archiveAndReplaceAssignment(
  params: ArchiveAndReplaceAssignmentParams
): Promise<ArchiveAndReplaceAssignmentResult> {
  if (!params || !params.oldAssignmentId || !params.newAssignment) {
    throw new Error('Data assignment lama dan assignment baru wajib disediakan.');
  }

  const newTahunAjaran = params.newAssignment.tahunAjaran.trim();
  if (!newTahunAjaran) {
    throw new Error('Tahun ajaran assignment baru wajib diisi.');
  }

  if (!params.newAssignment.id || params.newAssignment.id === params.oldAssignmentId) {
    throw new Error('ID assignment baru harus unik dan berbeda dari assignment lama.');
  }

  if (!params.newAssignment.kelasId?.trim() || !params.newAssignment.namaKelasSnapshot?.trim()) {
    throw new Error('Kelas binaan untuk assignment baru wajib valid.');
  }

  if (!Array.isArray(params.newSnapshots) || params.newSnapshots.length === 0) {
    throw new Error('Assignment baru wajib memiliki minimal satu snapshot siswa.');
  }

  const seenSnapIds = new Set<string>();
  const seenSiswaIds = new Set<string>();

  for (const snap of params.newSnapshots) {
    if (!snap.id || seenSnapIds.has(snap.id)) {
      throw new Error('Setiap snapshot siswa baru wajib memiliki ID yang unik.');
    }
    seenSnapIds.add(snap.id);

    if (snap.assignmentId && snap.assignmentId !== params.newAssignment.id) {
      throw new Error('Snapshot baru memiliki assignmentId yang tidak sesuai dengan assignment baru.');
    }

    if (!snap.siswaId) {
      throw new Error('Setiap snapshot siswa baru wajib memiliki siswaId yang valid.');
    }
    if (seenSiswaIds.has(snap.siswaId)) {
      throw new Error(`Terdapat duplikasi siswa (${snap.namaLengkapSnapshot || snap.siswaId}) pada daftar snapshot baru.`);
    }
    seenSiswaIds.add(snap.siswaId);

    if (!isValidCalendarDate(snap.tanggalMulai)) {
      throw new Error(`Tanggal mulai snapshot untuk ${snap.namaLengkapSnapshot || snap.siswaId} tidak valid.`);
    }
  }

  return runInWaliKelasTransaction(
    [
      STORE_NAMES.ASSIGNMENTS,
      STORE_NAMES.STUDENT_SNAPSHOTS,
      STORE_NAMES.SYNC_QUEUE,
      STORE_NAMES.OPERATION_LOG,
    ],
    'readwrite',
    async (_, stores) => {
      const assignmentStore = stores[STORE_NAMES.ASSIGNMENTS];
      const snapshotStore = stores[STORE_NAMES.STUDENT_SNAPSHOTS];
      const queueStore = stores[STORE_NAMES.SYNC_QUEUE];
      const logStore = stores[STORE_NAMES.OPERATION_LOG];

      const oldAssignment = await idbGet<WaliKelasAssignment>(assignmentStore, params.oldAssignmentId);
      if (!oldAssignment || oldAssignment.deletedAt !== null) {
        throw new Error('Assignment lama tidak ditemukan atau sudah dihapus.');
      }

      if (oldAssignment.status !== 'aktif') {
        throw new Error('Hanya assignment berstatus aktif yang dapat diarsipkan dan diganti.');
      }

      if (oldAssignment.tahunAjaran.trim() !== newTahunAjaran) {
        throw new Error(
          `Tahun ajaran assignment baru (${newTahunAjaran}) harus sama dengan assignment aktif yang diarsipkan (${oldAssignment.tahunAjaran}).`
        );
      }

      const allAssignments = await idbGetAll<WaliKelasAssignment>(assignmentStore);
      const idCollision = allAssignments.find((a) => a.id === params.newAssignment.id);
      if (idCollision) {
        throw new Error('ID assignment baru sudah digunakan oleh penugasan lain.');
      }

      const otherActiveSameYear = allAssignments.find(
        (a) =>
          a.id !== oldAssignment.id &&
          a.status === 'aktif' &&
          a.deletedAt === null &&
          a.tahunAjaran.trim() === newTahunAjaran
      );
      if (otherActiveSameYear) {
        throw new Error(
          `Terdapat assignment aktif lain pada Tahun Ajaran ${newTahunAjaran} yang menyebabkan benturan.`
        );
      }

      const now = new Date().toISOString();
      const archiveOpId = generateUniqueId('op');
      const createAsgOpId = generateUniqueId('op');

      // 1. Siapkan assignment lama berstatus 'arsip' dan hapus sparse active key
      const archivedAssignment: WaliKelasAssignment = {
        ...oldAssignment,
        status: 'arsip',
        version: oldAssignment.version + 1,
        baseRevision: resolveNextBaseRevision(oldAssignment),
        lastOperationId: archiveOpId,
        syncStatus: 'pending',
        updatedAt: now,
      };
      delete archivedAssignment.activeTahunAjaranKey;
      archivedAssignment.payloadHash = computeCanonicalPayloadHash('assignments', archivedAssignment);

      // 2. Siapkan assignment baru berstatus 'aktif'
      const createdAssignment: WaliKelasAssignment = {
        ...params.newAssignment,
        tahunAjaran: newTahunAjaran,
        status: 'aktif',
        version: 1,
        baseRevision: 0,
        lastSyncedVersion: 0,
        serverSeq: 0,
        lastOperationId: createAsgOpId,
        syncStatus: 'pending',
        createdAt: params.newAssignment.createdAt || now,
        updatedAt: now,
        deletedAt: null,
        activeTahunAjaranKey: newTahunAjaran,
      };
      createdAssignment.payloadHash = computeCanonicalPayloadHash('assignments', createdAssignment);

      // 3. Validasi tidak ada collision snapshot & siapkan seluruh snapshot baru
      const existingOps = await idbGetAll<WaliKelasSyncOperation>(queueStore);
      const archiveDependencyIds = resolveRecordUpdateDependencyIds(
        existingOps,
        'assignments',
        oldAssignment,
        { excludeOperationId: archiveOpId }
      );

      const activeKeyIndex = snapshotStore.index('activeStudentAssignmentKey');
      const preparedSnapshots: WaliKelasStudentSnapshot[] = [];
      const syncItems: AtomicSyncQueueItemInput[] = [
        {
          operationId: archiveOpId,
          collection: 'assignments',
          recordId: archivedAssignment.id,
          action: 'update',
          baseRevision: archivedAssignment.baseRevision,
          targetVersion: archivedAssignment.version,
          payload: { ...archivedAssignment } as Record<string, unknown>,
          payloadHash: archivedAssignment.payloadHash,
          dependencyIds: archiveDependencyIds,
          createdAt: now,
        },
        {
          operationId: createAsgOpId,
          collection: 'assignments',
          recordId: createdAssignment.id,
          action: 'create',
          baseRevision: 0,
          targetVersion: 1,
          payload: { ...createdAssignment } as Record<string, unknown>,
          payloadHash: createdAssignment.payloadHash,
          dependencyIds: [archiveOpId],
          createdAt: now,
        },
      ];

      for (const rawSnap of params.newSnapshots) {
        const activeKey = `${createdAssignment.id}::${rawSnap.siswaId}`;
        const existingSnapById = await idbGet<WaliKelasStudentSnapshot>(snapshotStore, rawSnap.id);
        if (existingSnapById) {
          throw new Error(`ID snapshot ${rawSnap.id} sudah ada di penyimpanan.`);
        }
        const existingSnapByKey = await idbIndexGet<WaliKelasStudentSnapshot>(activeKeyIndex, activeKey);
        if (existingSnapByKey) {
          throw new Error(`Terdapat benturan keanggotaan aktif untuk siswa ${rawSnap.siswaId}.`);
        }

        const snapOpId = generateUniqueId('op');
        const preparedSnap: WaliKelasStudentSnapshot = {
          ...rawSnap,
          assignmentId: createdAssignment.id,
          statusKeanggotaan: 'aktif',
          tanggalSelesai: null,
          version: 1,
          baseRevision: 0,
          lastSyncedVersion: 0,
          serverSeq: 0,
          lastOperationId: snapOpId,
          syncStatus: 'pending',
          createdAt: rawSnap.createdAt || now,
          updatedAt: now,
          deletedAt: null,
          activeStudentAssignmentKey: activeKey,
        };
        preparedSnap.payloadHash = computeCanonicalPayloadHash('studentSnapshots', preparedSnap);

        preparedSnapshots.push(preparedSnap);
        syncItems.push({
          operationId: snapOpId,
          collection: 'studentSnapshots',
          recordId: preparedSnap.id,
          action: 'create',
          baseRevision: 0,
          targetVersion: 1,
          payload: { ...preparedSnap } as Record<string, unknown>,
          payloadHash: preparedSnap.payloadHash,
          dependencyIds: [createAsgOpId],
          createdAt: now,
        });
      }

      // 4. Urutan penulisan kritis: arsipkan assignment lama dulu agar unique index bebas sebelum put assignment baru
      await idbPut(assignmentStore, archivedAssignment);
      await idbPut(assignmentStore, createdAssignment);

      for (const snap of preparedSnapshots) {
        await idbPut(snapshotStore, snap);
      }

      await writeSyncOperationsInTransaction(queueStore, logStore, syncItems, existingOps);

      return {
        archivedAssignment,
        newAssignment: createdAssignment,
        newSnapshots: preparedSnapshots,
      };
    }
  );
}

// ==========================================
// PAKET 3 — PRESENSI HARIAN (PURE HELPERS & ATOMIC BATCH API)
// ==========================================

export const VALID_ATTENDANCE_STATUSES: ReadonlyArray<PresensiStatus> = [
  'Hadir',
  'Terlambat',
  'Sakit',
  'Izin',
  'Alpha',
];

export const VALID_WALI_KELAS_SEMESTERS: ReadonlyArray<WaliKelasSemester> = [
  'ganjil',
  'genap',
];

/**
 * Validasi ketat status presensi Title Case:
 * 'Hadir' | 'Terlambat' | 'Sakit' | 'Izin' | 'Alpha'.
 */
export function isValidAttendanceStatus(status: unknown): status is PresensiStatus {
  return (
    typeof status === 'string' &&
    (VALID_ATTENDANCE_STATUSES as ReadonlyArray<string>).includes(status)
  );
}

/**
 * Validasi nilai semester kanonik Wali Kelas ('ganjil' | 'genap').
 */
export function isValidWaliKelasSemester(semester: unknown): semester is WaliKelasSemester {
  return semester === 'ganjil' || semester === 'genap';
}

/**
 * Menormalisasi nilai semester ('Ganjil' | 'Genap' | 'ganjil' | 'genap') menjadi
 * WaliKelasSemester ('ganjil' | 'genap'). Mengembalikan null jika tidak valid (fail-closed).
 */
export function normalizeWaliKelasSemester(semester: unknown): WaliKelasSemester | null {
  if (typeof semester !== 'string') return null;
  const trimmed = semester.trim();
  if (trimmed === 'Ganjil' || trimmed === 'ganjil') return 'ganjil';
  if (trimmed === 'Genap' || trimmed === 'genap') return 'genap';
  return null;
}

export interface DailyAttendanceCounts {
  Hadir: number;
  Terlambat: number;
  Sakit: number;
  Izin: number;
  Alpha: number;
}

export interface SummarizeDailyAttendanceOptions {
  assignmentId?: string;
  semester?: WaliKelasSemester | 'Ganjil' | 'Genap';
}

export interface DailyAttendanceSummary {
  tanggal: string;
  totalAktif: number;
  tercatatAktif: number;
  belumDiisi: number;
  hadirEfektif: number;
  hasAttendance: boolean;
  persentaseKehadiran: number;
  persentaseLabel: string;
  counts: DailyAttendanceCounts;
  activeAttendance: WaliKelasAttendance[];
  outOfPeriodAttendance: WaliKelasAttendance[];
  unrecordedSnapshots: WaliKelasStudentSnapshot[];
}

function createEmptyAttendanceCounts(): DailyAttendanceCounts {
  return {
    Hadir: 0,
    Terlambat: 0,
    Sakit: 0,
    Izin: 0,
    Alpha: 0,
  };
}

function isNewerAttendanceRecord(
  candidate: WaliKelasAttendance,
  current: WaliKelasAttendance
): boolean {
  if (candidate.version !== current.version) {
    return candidate.version > current.version;
  }
  const timeCmp = (candidate.updatedAt || '').localeCompare(current.updatedAt || '');
  if (timeCmp !== 0) return timeCmp > 0;
  return candidate.id.localeCompare(current.id) > 0;
}

/**
 * Helper murni untuk menghitung rekap presensi harian siswa aktif pada `targetDate`.
 * - Total siswa aktif dihitung berdasarkan snapshot aktif pada `targetDate`.
 * - Persentase kehadiran: (Hadir + Terlambat) / totalAktif * 100%, dibulatkan 1 angka desimal.
 * - Record presensi historis milik snapshot yang tidak aktif pada `targetDate` dipisahkan ke `outOfPeriodAttendance`
 *   dan tidak memengaruhi hitungan/persentase siswa aktif.
 * - Tidak memutasi array maupun objek input.
 */
export function summarizeDailyAttendance(
  snapshots: ReadonlyArray<WaliKelasStudentSnapshot>,
  attendanceRecords: ReadonlyArray<WaliKelasAttendance>,
  targetDate: string,
  options: SummarizeDailyAttendanceOptions = {}
): DailyAttendanceSummary {
  const emptySummary: DailyAttendanceSummary = {
    tanggal: targetDate,
    totalAktif: 0,
    tercatatAktif: 0,
    belumDiisi: 0,
    hadirEfektif: 0,
    hasAttendance: false,
    persentaseKehadiran: 0,
    persentaseLabel: '0.0%',
    counts: createEmptyAttendanceCounts(),
    activeAttendance: [],
    outOfPeriodAttendance: [],
    unrecordedSnapshots: [],
  };

  if (!isValidCalendarDate(targetDate)) {
    return emptySummary;
  }

  let normalizedSemester: WaliKelasSemester | null = null;
  if (options.semester !== undefined) {
    normalizedSemester = normalizeWaliKelasSemester(options.semester);
    if (!normalizedSemester) {
      return emptySummary;
    }
  }

  const scopedSnapshots = Array.isArray(snapshots)
    ? snapshots.filter(
        (snap) =>
          Boolean(snap) &&
          (options.assignmentId === undefined || snap.assignmentId === options.assignmentId)
      )
    : [];

  const activeSnapshots = getActiveStudentsOnDate(scopedSnapshots, targetDate);
  const activeSnapshotIdSet = new Set<string>(activeSnapshots.map((s) => s.id));

  const activeBySnapshotId = new Map<string, WaliKelasAttendance>();
  const outOfPeriodAttendance: WaliKelasAttendance[] = [];

  if (Array.isArray(attendanceRecords)) {
    for (const record of attendanceRecords) {
      if (!record || record.deletedAt !== null) continue;
      if (record.tanggal !== targetDate) continue;
      if (options.assignmentId !== undefined && record.assignmentId !== options.assignmentId) {
        continue;
      }
      if (normalizedSemester !== null && record.semester !== normalizedSemester) {
        continue;
      }

      if (activeSnapshotIdSet.has(record.snapshotId)) {
        const existing = activeBySnapshotId.get(record.snapshotId);
        if (!existing || isNewerAttendanceRecord(record, existing)) {
          activeBySnapshotId.set(record.snapshotId, record);
        }
      } else {
        outOfPeriodAttendance.push(record);
      }
    }
  }

  const counts = createEmptyAttendanceCounts();
  const activeAttendance: WaliKelasAttendance[] = [];
  const unrecordedSnapshots: WaliKelasStudentSnapshot[] = [];

  for (const snap of activeSnapshots) {
    const rec = activeBySnapshotId.get(snap.id);
    if (rec) {
      activeAttendance.push(rec);
      if (isValidAttendanceStatus(rec.status)) {
        counts[rec.status] += 1;
      }
    } else {
      unrecordedSnapshots.push(snap);
    }
  }

  const totalAktif = activeSnapshots.length;
  const tercatatAktif = activeAttendance.length;
  const belumDiisi = unrecordedSnapshots.length;
  const hadirEfektif = counts.Hadir + counts.Terlambat;
  const persentaseKehadiran =
    totalAktif > 0 ? Math.round((hadirEfektif * 1000) / totalAktif) / 10 : 0;

  return {
    tanggal: targetDate,
    totalAktif,
    tercatatAktif,
    belumDiisi,
    hadirEfektif,
    hasAttendance: tercatatAktif > 0,
    persentaseKehadiran,
    persentaseLabel: `${persentaseKehadiran.toFixed(1)}%`,
    counts,
    activeAttendance,
    outOfPeriodAttendance,
    unrecordedSnapshots,
  };
}

export interface DailyAttendanceItemInput {
  snapshotId: string;
  status: PresensiStatus;
  catatan?: string;
  /**
   * Opsional: jika disertakan pada item, nilainya wajib valid dan sama dengan semester batch (homogen).
   */
  semester?: WaliKelasSemester | 'Ganjil' | 'Genap';
}

export interface SaveDailyAttendanceBatchParams {
  assignmentId: string;
  tanggal: string;
  semester: WaliKelasSemester | 'Ganjil' | 'Genap';
  items: DailyAttendanceItemInput[];
  /**
   * Opsional: tanggal acuan lokal "hari ini" (YYYY-MM-DD) untuk validasi tanggal masa depan.
   * Default: getLocalDateString().
   */
  todayDate?: string;
}

export interface SaveDailyAttendanceBatchResult {
  hasChanges: boolean;
  message: string;
  batch: WaliKelasAttendanceBatch | null;
  savedRecords: WaliKelasAttendance[];
  createdRecords: WaliKelasAttendance[];
  updatedRecords: WaliKelasAttendance[];
  unchangedRecords: WaliKelasAttendance[];
  operationIds: string[];
  rosterCount: number;
  totalItems: number;
  skippedUnchangedCount: number;
}

/**
 * Menyimpan presensi harian Wali Kelas dalam satu transaksi IndexedDB atomik
 * yang melibatkan wk_assignments, wk_student_snapshots, wk_attendance,
 * wk_attendance_batches, wk_sync_queue, dan wk_operation_log.
 *
 * - Hanya record dengan payloadHash berubah (mengecualikan lastBatchId & metadata sync) yang ditulis.
 * - Jika seluruh item tidak berubah (unchanged), tidak ada batch, sync queue, maupun operation log baru yang dibuat.
 * - Tidak pernah mengubah snapshot, assignment, maupun record presensi historis secara otomatis.
 */
export async function saveDailyAttendanceBatch(
  params: SaveDailyAttendanceBatchParams
): Promise<SaveDailyAttendanceBatchResult> {
  if (!params || !params.assignmentId || !params.assignmentId.trim()) {
    throw new Error('ID assignment kelas binaan wajib diisi.');
  }

  if (!isValidCalendarDate(params.tanggal)) {
    throw new Error('Tanggal presensi tidak valid (harus menggunakan format YYYY-MM-DD).');
  }

  const referenceToday =
    params.todayDate !== undefined ? params.todayDate : getLocalDateString();
  if (!isValidCalendarDate(referenceToday)) {
    throw new Error('Tanggal acuan hari ini tidak valid (harus menggunakan format YYYY-MM-DD).');
  }

  if (toCalendarEpochDay(params.tanggal) > toCalendarEpochDay(referenceToday)) {
    throw new Error(
      `Tanggal presensi (${params.tanggal}) tidak boleh melebihi tanggal hari ini (${referenceToday}).`
    );
  }

  const normalizedSemester = normalizeWaliKelasSemester(params.semester);
  if (!normalizedSemester) {
    throw new Error('Semester presensi tidak valid. Gunakan Ganjil atau Genap.');
  }

  if (!Array.isArray(params.items) || params.items.length === 0) {
    throw new Error('Daftar item presensi harian wajib berisi minimal satu siswa.');
  }

  interface NormalizedAttendanceInput {
    snapshotId: string;
    status: PresensiStatus;
    catatan: string;
  }

  const seenSnapshotIds = new Set<string>();
  const normalizedItems: NormalizedAttendanceInput[] = [];

  for (const rawItem of params.items) {
    if (!rawItem || typeof rawItem !== 'object') {
      throw new Error('Terdapat item presensi yang tidak valid.');
    }

    const snapshotId = typeof rawItem.snapshotId === 'string' ? rawItem.snapshotId.trim() : '';
    if (!snapshotId) {
      throw new Error('Setiap item presensi wajib memiliki snapshotId yang valid.');
    }

    if (seenSnapshotIds.has(snapshotId)) {
      throw new Error(`Terdapat duplikasi snapshotId (${snapshotId}) dalam payload presensi.`);
    }
    seenSnapshotIds.add(snapshotId);

    if (!isValidAttendanceStatus(rawItem.status)) {
      throw new Error(
        `Status presensi tidak valid ("${String(rawItem.status)}") untuk snapshot ${snapshotId}. Gunakan Hadir, Terlambat, Sakit, Izin, atau Alpha.`
      );
    }

    if (rawItem.catatan !== undefined && typeof rawItem.catatan !== 'string') {
      throw new Error(`Catatan presensi untuk snapshot ${snapshotId} harus berupa teks.`);
    }

    if (rawItem.semester !== undefined) {
      const itemSemester = normalizeWaliKelasSemester(rawItem.semester);
      if (!itemSemester) {
        throw new Error(
          `Semester item presensi untuk snapshot ${snapshotId} tidak valid (harus Ganjil atau Genap).`
        );
      }
      if (itemSemester !== normalizedSemester) {
        throw new Error(
          `Semester dalam satu batch presensi harus homogen. Snapshot ${snapshotId} memiliki semester "${itemSemester}", berbeda dari semester batch "${normalizedSemester}".`
        );
      }
    }

    normalizedItems.push({
      snapshotId,
      status: rawItem.status,
      catatan: rawItem.catatan !== undefined ? rawItem.catatan.trim() : '',
    });
  }

  return runInWaliKelasTransaction(
    [
      STORE_NAMES.ASSIGNMENTS,
      STORE_NAMES.STUDENT_SNAPSHOTS,
      STORE_NAMES.ATTENDANCE,
      STORE_NAMES.ATTENDANCE_BATCHES,
      STORE_NAMES.SYNC_QUEUE,
      STORE_NAMES.OPERATION_LOG,
    ],
    'readwrite',
    async (_, stores) => {
      const assignmentStore = stores[STORE_NAMES.ASSIGNMENTS];
      const snapshotStore = stores[STORE_NAMES.STUDENT_SNAPSHOTS];
      const attendanceStore = stores[STORE_NAMES.ATTENDANCE];
      const batchStore = stores[STORE_NAMES.ATTENDANCE_BATCHES];
      const queueStore = stores[STORE_NAMES.SYNC_QUEUE];
      const logStore = stores[STORE_NAMES.OPERATION_LOG];

      // 1. Validasi assignment aktif (tidak arsip & tidak soft-deleted)
      const assignment = await assertActiveAssignmentInTransaction(
        assignmentStore,
        params.assignmentId,
        'Assignment kelas binaan tidak ditemukan atau sudah berstatus arsip. Penyimpanan presensi tidak diizinkan.'
      );

      // 2. Muat seluruh snapshot milik assignment via index assignmentId
      const assignmentSnapshots = await idbIndexGetAll<WaliKelasStudentSnapshot>(
        snapshotStore.index('assignmentId'),
        assignment.id
      );
      const snapshotById = new Map<string, WaliKelasStudentSnapshot>();
      for (const snap of assignmentSnapshots) {
        snapshotById.set(snap.id, snap);
      }

      // 3. Validasi tidak ada dua snapshot aktif untuk siswa yang sama pada tanggal presensi
      const activeSnapshotsOnDate = getActiveStudentsOnDate(assignmentSnapshots, params.tanggal);
      const activeBySiswaId = new Map<string, WaliKelasStudentSnapshot[]>();
      for (const snap of activeSnapshotsOnDate) {
        const list = activeBySiswaId.get(snap.siswaId);
        if (list) {
          list.push(snap);
        } else {
          activeBySiswaId.set(snap.siswaId, [snap]);
        }
      }
      for (const [siswaId, list] of activeBySiswaId.entries()) {
        if (list.length > 1) {
          const ids = list.map((s) => s.id).join(', ');
          const name = list[0].namaLengkapSnapshot || siswaId;
          throw new Error(
            `Terdapat ${list.length} snapshot aktif untuk siswa "${name}" (${siswaId}) pada tanggal ${params.tanggal} (${ids}). Penyimpanan presensi dibatalkan untuk mencegah presensi ganda.`
          );
        }
      }

      // 4. Periksa ulang overlap & validitas periode historis snapshot pada assignment (fail-closed)
      const overlapDiagnostic = detectOverlappingStudentSnapshots(assignmentSnapshots);
      if (overlapDiagnostic.overlaps.length > 0) {
        const firstOverlap = overlapDiagnostic.overlaps[0];
        throw new Error(
          `Terdeteksi overlap periode snapshot historis pada kelas binaan untuk "${firstOverlap.namaLengkapSnapshot}" (${firstOverlap.snapshotAId} & ${firstOverlap.snapshotBId}). Penyimpanan presensi dibatalkan agar tidak menghasilkan presensi ganda; data historis tidak diubah otomatis.`
        );
      }
      if (overlapDiagnostic.invalidPeriods.length > 0) {
        const firstIssue = overlapDiagnostic.invalidPeriods[0];
        throw new Error(
          `Terdeteksi data periode snapshot tidak valid pada kelas binaan (${firstIssue.snapshotId} - "${firstIssue.namaLengkapSnapshot}": ${firstIssue.detail}). Penyimpanan presensi dibatalkan; data historis tidak diubah otomatis.`
        );
      }

      // 5. Validasi setiap item terhadap snapshot assignment, duplikasi siswaId, dan keaktifan pada tanggal
      const seenSiswaIds = new Set<string>();
      const validatedEntries: Array<{
        input: NormalizedAttendanceInput;
        snapshot: WaliKelasStudentSnapshot;
      }> = [];

      for (const item of normalizedItems) {
        const snap = snapshotById.get(item.snapshotId);
        if (!snap) {
          const foreignSnap = await idbGet<WaliKelasStudentSnapshot>(
            snapshotStore,
            item.snapshotId
          );
          if (foreignSnap && foreignSnap.assignmentId !== assignment.id) {
            throw new Error(
              `Snapshot siswa (${item.snapshotId}) bukan milik assignment kelas binaan ${assignment.id}.`
            );
          }
          throw new Error(`Snapshot siswa (${item.snapshotId}) tidak ditemukan.`);
        }

        if (snap.deletedAt !== null) {
          throw new Error(
            `Snapshot siswa "${snap.namaLengkapSnapshot || snap.id}" sudah dihapus dan tidak dapat dipresensi.`
          );
        }

        if (seenSiswaIds.has(snap.siswaId)) {
          throw new Error(
            `Terdapat duplikasi siswa "${snap.namaLengkapSnapshot || snap.siswaId}" (${snap.siswaId}) dalam payload presensi.`
          );
        }
        seenSiswaIds.add(snap.siswaId);

        if (!isStudentActiveOnDate(snap, params.tanggal)) {
          const periodLabel = formatMembershipPeriodLabel({
            tanggalMulai: snap.tanggalMulai,
            tanggalSelesai: snap.tanggalSelesai,
          });
          throw new Error(
            `Siswa "${snap.namaLengkapSnapshot || snap.siswaId}" tidak aktif pada tanggal ${params.tanggal} (periode: ${periodLabel}, status: ${snap.statusKeanggotaan}).`
          );
        }

        validatedEntries.push({ input: item, snapshot: snap });
      }

      // 6. Muat presensi yang sudah ada pada tanggal tersebut via index `tanggal`
      const allAttendanceOnDate = await idbIndexGetAll<WaliKelasAttendance>(
        attendanceStore.index('tanggal'),
        params.tanggal
      );
      const existingActiveOnDate = allAttendanceOnDate.filter(
        (rec) => Boolean(rec) && rec.assignmentId === assignment.id && rec.deletedAt === null
      );

      // 7. Validasi homogenitas & konflik semester terhadap presensi aktif yang sudah tersimpan pada tanggal sama
      const existingByKey = new Map<string, WaliKelasAttendance>();
      const existingBySiswaId = new Map<string, WaliKelasAttendance>();
      const existingSemesters = new Set<WaliKelasSemester>();

      for (const rec of existingActiveOnDate) {
        if (!isValidWaliKelasSemester(rec.semester)) {
          throw new Error(
            `Terdapat presensi tersimpan pada tanggal ${params.tanggal} (${rec.id}) dengan semester tidak valid ("${String(rec.semester)}"). Penyimpanan dibatalkan tanpa mengubah data historis.`
          );
        }
        existingSemesters.add(rec.semester);

        const derivedKey = `${rec.assignmentId}::${rec.snapshotId}::${rec.tanggal}`;
        existingByKey.set(derivedKey, rec);

        const ownerSnap = snapshotById.get(rec.snapshotId);
        if (ownerSnap) {
          const priorForStudent = existingBySiswaId.get(ownerSnap.siswaId);
          if (priorForStudent && priorForStudent.snapshotId !== rec.snapshotId) {
            throw new Error(
              `Terdeteksi presensi ganda historis untuk siswa "${ownerSnap.namaLengkapSnapshot || ownerSnap.siswaId}" pada tanggal ${params.tanggal} (${priorForStudent.id} & ${rec.id}). Data historis tidak diubah otomatis.`
            );
          }
          existingBySiswaId.set(ownerSnap.siswaId, rec);
        }
      }

      if (existingSemesters.size > 1) {
        throw new Error(
          `Terdapat konflik campuran semester (${Array.from(existingSemesters).join(', ')}) pada data presensi tanggal ${params.tanggal}. Penyimpanan dibatalkan tanpa mengubah data historis.`
        );
      }

      if (existingSemesters.size === 1) {
        const storedSemester = Array.from(existingSemesters)[0];
        if (storedSemester !== normalizedSemester) {
          throw new Error(
            `Konflik semester pada tanggal ${params.tanggal}: presensi kelas ini sudah tersimpan untuk semester "${storedSemester}", sehingga tidak dapat disimpan ulang dengan semester "${normalizedSemester}".`
          );
        }
      }

      // 8. Bandingkan payloadHash kanonik (mengecualikan lastBatchId) untuk idempotensi
      const activeKeyIndex = attendanceStore.index('activeAttendanceKey');
      const now = new Date().toISOString();
      const batchId = generateUniqueId('attb');

      interface PendingAttendanceMutation {
        action: 'create' | 'update';
        operationId: string;
        record: WaliKelasAttendance;
        previousRecord: WaliKelasAttendance | null;
        snapshot: WaliKelasStudentSnapshot;
      }

      const pendingMutations: PendingAttendanceMutation[] = [];
      const createdRecords: WaliKelasAttendance[] = [];
      const updatedRecords: WaliKelasAttendance[] = [];
      const unchangedRecords: WaliKelasAttendance[] = [];

      for (const { input, snapshot } of validatedEntries) {
        const priorStudentAtt = existingBySiswaId.get(snapshot.siswaId);
        if (priorStudentAtt && priorStudentAtt.snapshotId !== snapshot.id) {
          throw new Error(
            `Siswa "${snapshot.namaLengkapSnapshot || snapshot.siswaId}" sudah memiliki presensi pada tanggal ${params.tanggal} melalui snapshot lain (${priorStudentAtt.snapshotId}). Penyimpanan dibatalkan untuk mencegah presensi ganda.`
          );
        }

        const activeKey = `${assignment.id}::${snapshot.id}::${params.tanggal}`;
        const existing =
          existingByKey.get(activeKey) ??
          (await idbIndexGet<WaliKelasAttendance>(activeKeyIndex, activeKey));

        if (existing) {
          if (
            existing.deletedAt !== null ||
            existing.assignmentId !== assignment.id ||
            existing.snapshotId !== snapshot.id ||
            existing.tanggal !== params.tanggal
          ) {
            throw new Error(
              `Inkonsistensi indeks activeAttendanceKey (${activeKey}) pada record ${existing.id}. Penyimpanan dibatalkan.`
            );
          }

          if (existing.semester !== normalizedSemester) {
            throw new Error(
              `Konflik semester pada tanggal ${params.tanggal}: record ${existing.id} tercatat pada semester "${existing.semester}", bukan "${normalizedSemester}".`
            );
          }

          const existingCanonicalHash = computeCanonicalPayloadHash('attendance', existing);
          const candidateForHash: WaliKelasAttendance = {
            ...existing,
            semester: normalizedSemester,
            status: input.status,
            catatan: input.catatan,
            deletedAt: null,
          };
          const candidateCanonicalHash = computeCanonicalPayloadHash(
            'attendance',
            candidateForHash
          );

          if (candidateCanonicalHash === existingCanonicalHash) {
            unchangedRecords.push(existing);
            continue;
          }

          const operationId = generateUniqueId('op');
          const updatedRecord: WaliKelasAttendance = {
            ...existing,
            semester: normalizedSemester,
            status: input.status,
            catatan: input.catatan,
            lastBatchId: batchId,
            version: existing.version + 1,
            baseRevision: resolveNextBaseRevision(existing),
            lastOperationId: operationId,
            syncStatus: 'pending',
            payloadHash: candidateCanonicalHash,
            updatedAt: now,
            deletedAt: null,
            activeAttendanceKey: activeKey,
          };

          updatedRecords.push(updatedRecord);
          pendingMutations.push({
            action: 'update',
            operationId,
            record: updatedRecord,
            previousRecord: existing,
            snapshot,
          });
        } else {
          const recordId = generateUniqueId('att');
          const operationId = generateUniqueId('op');
          const newRecord: WaliKelasAttendance = {
            id: recordId,
            version: 1,
            baseRevision: 0,
            lastSyncedVersion: 0,
            serverSeq: 0,
            lastOperationId: operationId,
            syncStatus: 'pending',
            payloadHash: '',
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
            assignmentId: assignment.id,
            snapshotId: snapshot.id,
            semester: normalizedSemester,
            tanggal: params.tanggal,
            status: input.status,
            catatan: input.catatan,
            lastBatchId: batchId,
            activeAttendanceKey: activeKey,
          };
          newRecord.payloadHash = computeCanonicalPayloadHash('attendance', newRecord);

          createdRecords.push(newRecord);
          pendingMutations.push({
            action: 'create',
            operationId,
            record: newRecord,
            previousRecord: null,
            snapshot,
          });
        }
      }

      // 9. Jika seluruh record unchanged: jangan buat batch, queue, maupun operation log baru
      if (pendingMutations.length === 0) {
        return {
          hasChanges: false,
          message: 'Tidak ada perubahan',
          batch: null,
          savedRecords: [],
          createdRecords: [],
          updatedRecords: [],
          unchangedRecords,
          operationIds: [],
          rosterCount: activeSnapshotsOnDate.length,
          totalItems: 0,
          skippedUnchangedCount: unchangedRecords.length,
        };
      }

      // 10. Hitung dependencyIds dalam transaksi yang sama (attendance -> snapshot -> assignment)
      const existingOps = await idbGetAll<WaliKelasSyncOperation>(queueStore);
      const savedRecords: WaliKelasAttendance[] = [];
      const syncItems: AtomicSyncQueueItemInput[] = [];

      for (const mutation of pendingMutations) {
        const refRecord = mutation.previousRecord ?? mutation.record;
        const dependencyIds = resolveRecordUpdateDependencyIds(
          existingOps,
          'attendance',
          refRecord,
          {
            excludeOperationId: mutation.operationId,
            parentSnapshotCreate: {
              snapshotId: mutation.snapshot.id,
              lastSyncedVersion: mutation.snapshot.lastSyncedVersion,
            },
            parentAssignmentCreate: {
              assignmentId: assignment.id,
              lastSyncedVersion: assignment.lastSyncedVersion,
            },
          }
        );

        savedRecords.push(mutation.record);
        syncItems.push({
          operationId: mutation.operationId,
          batchId,
          collection: 'attendance',
          recordId: mutation.record.id,
          action: mutation.action,
          baseRevision: mutation.record.baseRevision,
          targetVersion: mutation.record.version,
          payload: { ...mutation.record } as Record<string, unknown>,
          payloadHash: mutation.record.payloadHash,
          dependencyIds,
          createdAt: now,
        });
      }

      const operationIds = syncItems.map((item) => item.operationId);
      const batch: WaliKelasAttendanceBatch = {
        batchId,
        assignmentId: assignment.id,
        semester: normalizedSemester,
        tanggal: params.tanggal,
        rosterCount: activeSnapshotsOnDate.length,
        totalItems: pendingMutations.length,
        skippedUnchangedCount: unchangedRecords.length,
        recordIds: savedRecords.map((rec) => rec.id),
        operationIds,
        succeededRecordIds: [],
        failedRecordIds: [],
        status: 'queued',
        createdAt: now,
        updatedAt: now,
      };

      // 11. Tulis seluruh domain record, batch, sync queue, dan operation log secara atomik
      for (const rec of savedRecords) {
        await idbPut(attendanceStore, rec);
      }
      await idbPut(batchStore, batch);
      await writeSyncOperationsInTransaction(queueStore, logStore, syncItems, existingOps);

      const parts: string[] = [];
      if (createdRecords.length > 0) parts.push(`${createdRecords.length} baru`);
      if (updatedRecords.length > 0) parts.push(`${updatedRecords.length} diperbarui`);
      if (unchangedRecords.length > 0) parts.push(`${unchangedRecords.length} tidak berubah`);

      return {
        hasChanges: true,
        message: `Presensi harian berhasil disimpan (${parts.join(', ')}).`,
        batch,
        savedRecords,
        createdRecords,
        updatedRecords,
        unchangedRecords,
        operationIds,
        rosterCount: activeSnapshotsOnDate.length,
        totalItems: pendingMutations.length,
        skippedUnchangedCount: unchangedRecords.length,
      };
    }
  );
}



