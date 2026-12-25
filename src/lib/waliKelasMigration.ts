/**
 * MIGRATION & QUARANTINE MODULE — MODUL WALI KELAS TEACHEERS
 * Berdasarkan Spesifikasi Final P0 Revision 1–7
 */

import {
  STORE_NAMES,
  runInWaliKelasTransaction,
} from './waliKelasStorage';
import {
  WaliKelasQuarantineRecord,
  WaliKelasQuarantineCollection,
  WaliKelasQuarantineReason,
  WaliKelasSemester,
  WaliKelasSyncOperation,
} from '../types/waliKelas';

export const CURRENT_MIGRATION_ID = 'init_wali_kelas_migration_v1';

export interface MigrationMetaRecord {
  id: string;
  migratedAt: string;
  version: number;
  status: 'completed' | 'failed';
  details: string;
}

/**
 * Menjalankan migrasi idempoten untuk Modul Wali Kelas.
 * Tidak menyentuh presensiList atau jurnalList modul mata pelajaran.
 * Jika belum ada data wali kelas lama, cukup menginisialisasi metadata migrasi.
 */
export async function runWaliKelasMigration(): Promise<{ success: boolean; message: string }> {
  try {
    return await runInWaliKelasTransaction(
      [STORE_NAMES.MIGRATION_META, STORE_NAMES.QUARANTINE, STORE_NAMES.SYNC_META],
      'readwrite',
      async (_, stores) => {
        const metaStore = stores[STORE_NAMES.MIGRATION_META];
        
        // Cek apakah migrasi sudah pernah sukses dijalankan (Idempotensi)
        const existingMeta = await new Promise<MigrationMetaRecord | null>((resolve, reject) => {
          const req = metaStore.get(CURRENT_MIGRATION_ID);
          req.onsuccess = () => resolve((req.result as MigrationMetaRecord) || null);
          req.onerror = () => reject(req.error);
        });

        if (existingMeta && existingMeta.status === 'completed') {
          return { success: true, message: 'Migrasi Wali Kelas sudah pernah dijalankan sebelumnya (Idempoten).' };
        }

        const now = new Date().toISOString();
        const migrationRecord: MigrationMetaRecord = {
          id: CURRENT_MIGRATION_ID,
          migratedAt: now,
          version: 1,
          status: 'completed',
          details: 'Inisialisasi store Wali Kelas dan pemeriksaan migrasi idempoten selesai tanpa menyentuh modul lain.',
        };

        await new Promise<void>((resolve, reject) => {
          const req = metaStore.put(migrationRecord);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });

        return { success: true, message: 'Migrasi dan inisialisasi penyimpanan Wali Kelas berhasil diselesaikan.' };
      }
    );
  } catch (error: any) {
    console.error('WaliKelas migration error:', error);
    return { success: false, message: `Gagal menjalankan migrasi Wali Kelas: ${error?.message || 'Unknown error'}` };
  }
}

/**
 * Helper untuk menempatkan record yang tidak memiliki semester / tidak valid ke dalam karantina (Quarantine).
 */
export async function quarantineLegacyRecord(
  collection: WaliKelasQuarantineCollection,
  originalRecordId: string,
  rawRecord: Record<string, unknown>,
  reason: WaliKelasQuarantineReason,
  reasonDetail: string
): Promise<void> {
  const quarantineId = `qrn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const activeQuarantineKey = `${collection}::${originalRecordId}`;

  const quarantineRecord: WaliKelasQuarantineRecord = {
    quarantineId,
    originalRecordId,
    sourceCollection: collection,
    rawRecord,
    quarantineReason: reason,
    reasonDetail,
    reviewStatus: 'pending_review',
    detectedAt: new Date().toISOString(),
    userDecision: null,
    recoveryAudit: null,
    activeQuarantineKey,
  };

  await runInWaliKelasTransaction([STORE_NAMES.QUARANTINE], 'readwrite', (_, stores) => {
    return new Promise<void>((resolve, reject) => {
      const req = stores[STORE_NAMES.QUARANTINE].put(quarantineRecord);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  });
}

/**
 * Pemulihan record dari karantina berdasarkan aturan Revision 7:
 * - Active record (deletedAt === null): dipulihkan sebagai aktif, versi naik, enqueue create/update.
 * - Tombstone (deletedAt !== null): dipulihkan sebagai tombstone, deletedAt asli dipertahankan, enqueue soft_delete.
 * - Natural key collision: ditahan untuk konflik manual.
 * - Semester belum dipilih/tidak valid: tetap dikarantina.
 * - Transaksi atomik di seluruh store terkait.
 */
export async function restoreWaliKelasQuarantineRecord(
  quarantineId: string,
  chosenSemester: WaliKelasSemester
): Promise<{ success: boolean; message: string }> {
  try {
    return await runInWaliKelasTransaction(
      [STORE_NAMES.QUARANTINE, STORE_NAMES.ATTENDANCE, STORE_NAMES.NOTES, STORE_NAMES.SYNC_QUEUE, STORE_NAMES.OPERATION_LOG],
      'readwrite',
      async (_, stores) => {
        const quarantineStore = stores[STORE_NAMES.QUARANTINE];

        // 1. Ambil data karantina
        const qRecord = await new Promise<WaliKelasQuarantineRecord | null>((resolve, reject) => {
          const req = quarantineStore.get(quarantineId);
          req.onsuccess = () => resolve((req.result as WaliKelasQuarantineRecord) || null);
          req.onerror = () => reject(req.error);
        });

        if (!qRecord || qRecord.reviewStatus === 'resolved_restored') {
          throw new Error('Record karantina tidak ditemukan atau sudah dipulihkan.');
        }

        if (!chosenSemester || (chosenSemester !== 'ganjil' && chosenSemester !== 'genap')) {
          throw new Error('Semester pilihan tidak valid untuk pemulihan karantina.');
        }

        const raw = qRecord.rawRecord;
        const targetCollectionName = qRecord.sourceCollection === 'attendance' ? STORE_NAMES.ATTENDANCE : STORE_NAMES.NOTES;
        const targetStore = stores[targetCollectionName];

        const isTombstone = raw.deletedAt !== null && raw.deletedAt !== undefined;
        const originalId = (raw.id as string) || qRecord.originalRecordId;
        const currentVersion = typeof raw.version === 'number' ? raw.version : 1;
        const nextVersion = isTombstone ? currentVersion : currentVersion + 1;
        const now = new Date().toISOString();

        // 2. Periksa natural key / ID collision di target store
        const existingTargetRecord = await new Promise<any | null>((resolve, reject) => {
          const req = targetStore.get(originalId);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        });

        if (existingTargetRecord && existingTargetRecord.id === originalId) {
          // Terjadi collision ID/natural key -> tahan untuk review konflik manual
          throw new Error('Terjadi benturan ID/natural key pada target store. Record ditahan untuk resolusi konflik manual.');
        }

        // 3. Susun record pulihan sesuai Revision 7
        const restoredRecord: Record<string, unknown> = {
          ...raw,
          id: originalId,
          semester: chosenSemester,
          version: nextVersion,
          updatedAt: now,
          deletedAt: isTombstone ? raw.deletedAt : null, // Tombstone pertahankan deletedAt asli, aktif jadi null
        };

        // Bangun active key jika aktif
        if (!isTombstone) {
          if (qRecord.sourceCollection === 'attendance') {
            restoredRecord.activeAttendanceKey = `${restoredRecord.assignmentId}::${restoredRecord.snapshotId}::${restoredRecord.tanggal}`;
          }
        } else {
          // Kosongkan active keys jika tombstone
          delete restoredRecord.activeAttendanceKey;
          delete restoredRecord.activeTahunAjaranKey;
          delete restoredRecord.activeStudentAssignmentKey;
          delete restoredRecord.unresolvedConflictKey;
          delete restoredRecord.activeQuarantineKey;
        }

        // 4. Simpan ke target store
        await new Promise<void>((resolve, reject) => {
          const req = targetStore.put(restoredRecord);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });

        // 5. Enqueue sync operation (create/update jika aktif, soft_delete jika tombstone)
        const operationId = `op_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const syncAction = isTombstone ? 'soft_delete' : (currentVersion === 1 ? 'create' : 'update');

        const syncOp: WaliKelasSyncOperation = {
          operationId,
          sequence: Date.now(),
          batchId: (raw.lastBatchId as string) || null,
          collection: qRecord.sourceCollection === 'attendance' ? 'attendance' : 'notes',
          recordId: originalId,
          action: syncAction,
          baseRevision: typeof raw.baseRevision === 'number' ? raw.baseRevision : 0,
          targetVersion: nextVersion,
          payload: restoredRecord,
          payloadHash: (raw.payloadHash as string) || 'recovered_hash',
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
          const req = stores[STORE_NAMES.SYNC_QUEUE].put(syncOp);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });

        // 6. Perbarui status record karantina menjadi resolved_restored
        qRecord.reviewStatus = 'resolved_restored';
        qRecord.userDecision = {
          chosenSemester,
          decidedAt: now,
        };
        qRecord.recoveryAudit = {
          previousRawSemester: raw.semester || null,
          previousVersion: currentVersion,
          resolvedVersion: nextVersion,
          restoredAt: now,
          syncOperationId: operationId,
        };
        delete qRecord.activeQuarantineKey; // Hapus dari sparse unique index karantina

        await new Promise<void>((resolve, reject) => {
          const req = quarantineStore.put(qRecord);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });

        return { success: true, message: `Record berhasil dipulihkan sebagai ${isTombstone ? 'tombstone' : 'aktif'} dengan semester ${chosenSemester}.` };
      }
    );
  } catch (error: any) {
    console.error('Quarantine recovery error:', error);
    return { success: false, message: `Gagal memulihkan record karantina: ${error?.message || 'Unknown error'}` };
  }
}
