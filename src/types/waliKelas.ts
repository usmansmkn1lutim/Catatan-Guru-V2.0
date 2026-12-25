/**
 * KONTRAK TIPE DATA MODUL WALI KELAS — TEACHERS
 * Berdasarkan Spesifikasi Final P0 Revision 1–7
 */

import { PresensiStatus } from '../types';

export type WaliKelasSemester = 'ganjil' | 'genap';

export type WaliKelasCollectionName =
  | 'assignments'
  | 'studentSnapshots'
  | 'attendance'
  | 'notes';

export type WaliKelasSyncStatus = 'synced' | 'pending' | 'conflict' | 'error';

export interface WaliKelasSyncMeta {
  id: string;                    // Primary key stabil (ULID/UUID)
  version: number;               // Revisi mutasi state record (>= 1)
  baseRevision: number;          // Revisi remote dasar saat edit lokal dimulai (0 jika baru)
  lastSyncedVersion: number;     // Revisi server tertinggi yang terkonfirmasi tersimpan
  serverSeq: number;             // Cursor urutan mutasi per koleksi dari GAS (0 sebelum sync)
  lastOperationId: string | null;// operationId terakhir yang sukses ditulis pada record ini
  syncStatus: WaliKelasSyncStatus;
  payloadHash: string;           // Hash kanonik field domain + deletedAt (+ semester untuk attendance & notes)
  createdAt: string;             // ISO-8601 UTC (audit info, bukan penentu konflik)
  updatedAt: string;             // ISO-8601 UTC (audit info, bukan penentu konflik)
  deletedAt: string | null;      // null = aktif; ISO-8601 UTC = soft-deleted tombstone
}

// ==========================================
// A. ASSIGNMENT
// ==========================================
export type WaliKelasAssignmentStatus = 'aktif' | 'arsip';

export interface WaliKelasAssignment extends WaliKelasSyncMeta {
  kelasId: string;                // Rujukan ke Kelas.id sumber
  namaKelasSnapshot: string;      // Snapshot nama kelas (kebal terhadap rename DataKelas)
  tahunAjaran: string;            // Dinormalisasi trim(); maks 1 aktif per tahun ajaran per akun guru
  namaWaliKelasSnapshot: string;
  nipWaliKelasSnapshot: string;
  status: WaliKelasAssignmentStatus;
  /**
   * Key unik turunan untuk indeks IndexedDB (wk_assignments):
   * Diisi `tahunAjaran.trim()` HANYA jika `status === 'aktif' && deletedAt === null`.
   * Dikosongkan (undefined) jika 'arsip' atau soft-deleted.
   */
  activeTahunAjaranKey?: string;
}

// ==========================================
// B. STUDENT SNAPSHOT
// ==========================================
export type WaliKelasMembershipStatus = 'aktif' | 'mutasi_keluar' | 'lulus' | 'selesai';

export interface WaliKelasStudentSnapshot extends WaliKelasSyncMeta {
  assignmentId: string;           // FK -> WaliKelasAssignment.id
  siswaId: string;                // Rujukan historis ke Siswa.id master
  nisnSnapshot: string;
  nisSnapshot: string;
  namaLengkapSnapshot: string;
  jenisKelaminSnapshot: 'L' | 'P';
  tanggalMulai: string;           // YYYY-MM-DD (inklusif)
  tanggalSelesai: string | null;  // YYYY-MM-DD (inklusif) atau null jika masih aktif
  statusKeanggotaan: WaliKelasMembershipStatus;
  /**
   * Key unik turunan untuk indeks IndexedDB (wk_student_snapshots):
   * Diisi `${assignmentId}::${siswaId}` HANYA jika `statusKeanggotaan === 'aktif' && deletedAt === null`.
   * Dikosongkan (undefined) jika mutasi/lulus/selesai atau soft-deleted.
   */
  activeStudentAssignmentKey?: string;
}

// ==========================================
// C. ATTENDANCE
// ==========================================
export interface WaliKelasAttendance extends WaliKelasSyncMeta {
  assignmentId: string;           // FK -> WaliKelasAssignment.id
  snapshotId: string;             // FK -> WaliKelasStudentSnapshot.id
  semester: WaliKelasSemester;    // WAJIB: 'ganjil' | 'genap'
  tanggal: string;                // YYYY-MM-DD (inklusif dalam periode snapshot)
  status: PresensiStatus;         // 'Hadir' | 'Terlambat' | 'Sakit' | 'Izin' | 'Alpha'
  catatan: string;                // "" jika kosong
  lastBatchId: string | null;     // ID batch Simpan Presensi terakhir
  /**
   * Key unik turunan untuk indeks IndexedDB (wk_attendance):
   * Diisi `${assignmentId}::${snapshotId}::${tanggal}` (TANPA semester) HANYA jika `deletedAt === null`.
   * Dikosongkan (undefined) saat soft-delete agar tombstone tidak memblokir entri baru.
   */
  activeAttendanceKey?: string;
}

// ==========================================
// D. ATTENDANCE BATCH
// ==========================================
export type WaliKelasBatchStatus =
  | 'queued'
  | 'partial_synced'
  | 'completed'
  | 'attention_required';

export interface WaliKelasAttendanceBatch {
  batchId: string;                // attb_${uuid}
  assignmentId: string;
  semester: WaliKelasSemester;    // WAJIB: homogen untuk seluruh item batch
  tanggal: string;                // YYYY-MM-DD
  rosterCount: number;            // Jumlah siswa anggota aktif kelas pada tanggal tersebut
  totalItems: number;             // HANYA jumlah operasi create/update yang benar-benar dikirim
  skippedUnchangedCount: number;  // Anggota aktif dengan payloadHash tidak berubah
  recordIds: string[];            // Daftar ID WaliKelasAttendance dalam batch
  operationIds: string[];         // Daftar operationId dalam wk_sync_queue
  succeededRecordIds: string[];   // Record terkonfirmasi sukses di GAS
  failedRecordIds: string[];      // Record gagal/konflik
  status: WaliKelasBatchStatus;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// E. NOTES (Tepat 4 Kategori Utama)
// ==========================================
export type WaliKelasNoteCategory =
  | 'perkembangan'          // Perkembangan siswa
  | 'perilaku'              // Perilaku dan kedisiplinan
  | 'bimbingan'             // Bimbingan dan konseling
  | 'komunikasi_orang_tua'; // Komunikasi dengan orang tua

export type WaliKelasNoteScope = 'individu' | 'kelas';
export type WaliKelasFollowUpStatus = 'terbuka' | 'dipantau' | 'selesai';

interface WaliKelasNoteBase extends WaliKelasSyncMeta {
  assignmentId: string;            // Selalu terisi -> WaliKelasAssignment.id
  semester: WaliKelasSemester;     // WAJIB: 'ganjil' | 'genap'
  tanggal: string;                 // YYYY-MM-DD
  kategori: WaliKelasNoteCategory; // Tepat satu kategori utama
  judul: string;
  isi: string;
  tindakLanjut: string;
  statusTindakLanjut: WaliKelasFollowUpStatus;
}

export interface WaliKelasIndividualNote extends WaliKelasNoteBase {
  scope: 'individu';
  snapshotId: string;              // Wajib non-null -> WaliKelasStudentSnapshot.id
}

export interface WaliKelasClassNote extends WaliKelasNoteBase {
  scope: 'kelas';
  snapshotId: null;                // Wajib null untuk catatan seluruh kelas
}

export type WaliKelasNote = WaliKelasIndividualNote | WaliKelasClassNote;

// ==========================================
// F. SYNC QUEUE & OPERATION LOG
// ==========================================
/**
 * Aksi operasi sinkronisasi Wali Kelas yang dikirim ke server via sync queue:
 * - 'create': Pembuatan record baru.
 * - 'update': Pemutakhiran record aktif.
 * - 'soft_delete': Penandaan tombstone (deletedAt diset ke timestamp ISO-8601 UTC).
 */
export type WaliKelasOperationAction =
  | 'create'
  | 'update'
  | 'soft_delete';

export type WaliKelasQueueStatus =
  | 'pending'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'conflict'
  | 'uncertain';

export interface WaliKelasSyncOperation {
  operationId: string;                  // op_${uuid} stabil di seluruh retry
  sequence: number;                     // Counter monoton lokal untuk FIFO
  batchId: string | null;               // attb_${uuid} untuk batch presensi, null selain itu
  collection: WaliKelasCollectionName;
  recordId: string;
  action: WaliKelasOperationAction;
  baseRevision: number;
  targetVersion: number;
  payload: Record<string, unknown>;     // Field domain + deletedAt + payloadHash (+ semester)
  payloadHash: string;
  dependencyIds: string[];              // operationId parent yang harus sukses lebih dulu
  status: WaliKelasQueueStatus;
  retryCount: number;
  maxRetries: number;
  nextRetryAt: string | null;
  lastAttemptAt: string | null;
  lastError: string | null;
  processingSessionId: string | null;   // Penanda sesi tab aktif untuk crash recovery
  createdAt: string;
}

export interface WaliKelasOperationLog {
  operationId: string;
  batchId: string | null;
  collection: WaliKelasCollectionName;
  recordId: string;
  action: WaliKelasOperationAction;
  status: WaliKelasQueueStatus;
  processingSessionId: string | null;
  startTime: string;
  endTime: string | null;
  retryCount: number;
  lastError: string | null;
  resultSummary?: Record<string, unknown>;
}

// ==========================================
// G. CONFLICT & CONFLICT ARCHIVE
// ==========================================
export type WaliKelasConflictType =
  | 'concurrent_update'
  | 'delete_vs_update'
  | 'update_vs_delete'
  | 'restore_vs_delete'
  | 'parent_missing';

export type WaliKelasConflictResolutionStatus =
  | 'unresolved'
  | 'resolved_keep_local'
  | 'resolved_keep_remote'
  | 'resolved_manual_choice';

export interface WaliKelasFieldDiff {
  field: string;
  baseValue: unknown;
  localValue: unknown;
  remoteValue: unknown;
}

export interface WaliKelasConflictRecord {
  conflictId: string;                   // cf_${uuid}
  collection: WaliKelasCollectionName;
  recordId: string;
  operationId: string | null;
  batchId: string | null;
  conflictType: WaliKelasConflictType;
  baseRevision: number;
  baseSnapshot: Record<string, unknown> | null;
  localVersion: number;
  localRecord: Record<string, unknown>;
  remoteVersion: number;
  remoteRecord: Record<string, unknown> | null;
  fieldDiffs: WaliKelasFieldDiff[];
  detectedAt: string;                   // ISO-8601 UTC
  resolutionStatus: WaliKelasConflictResolutionStatus;
  resolvedAt: string | null;
  /**
   * Unique index sparse di IndexedDB (wk_conflicts):
   * Diisi `${collection}::${recordId}` HANYA jika `resolutionStatus === 'unresolved'`.
   * Dikosongkan (undefined) setelah konflik diselesaikan.
   */
  unresolvedConflictKey?: string;
}

export interface WaliKelasConflictArchiveItem {
  archiveId: string;                    // arc_${uuid}
  conflictId: string;
  collection: WaliKelasCollectionName;
  recordId: string;
  chosenSide: 'local' | 'remote' | 'manual';
  discardedSide: 'local' | 'remote';
  discardedVersion: number;
  discardedRecord: Record<string, unknown>;
  archivedAt: string;                   // ISO-8601 UTC
  retentionPolicy: 'pending_policy';
  expiresAt: null;                      // Kebijakan retensi ditentukan kemudian
}

// ==========================================
// H. QUARANTINE (Record lama tanpa semester)
// ==========================================
export type WaliKelasQuarantineCollection =
  | 'attendance'
  | 'notes'
  | 'attendance_batches';

export type WaliKelasQuarantineReason =
  | 'missing_semester'
  | 'invalid_semester_value'
  | 'mixed_batch_semester';

export type WaliKelasQuarantineReviewStatus =
  | 'pending_review'
  | 'kept_quarantined'
  | 'resolved_restored';

/**
 * Tindakan pemulihan lokal dari quarantine (Revision 7):
 * - 'restore_active': rawRecord.deletedAt === null -> dipulihkan sebagai aktif, enqueues 'create' atau 'update'.
 * - 'restore_tombstone': rawRecord.deletedAt !== null -> dipulihkan sebagai tombstone, enqueues 'soft_delete' (deletedAt asli dipertahankan).
 * - 'keep_quarantined': tetap di karantina (belum direview / semester belum dipilih).
 * - 'manual_collision': terjadi natural key collision -> pertahankan keduanya untuk konflik manual.
 */
export type WaliKelasQuarantineRecoveryAction =
  | 'restore_active'
  | 'restore_tombstone'
  | 'keep_quarantined'
  | 'manual_collision';

/**
 * Record karantina untuk data lama tanpa semester atau tidak valid (Revision 7).
 * Aturan pemulihan:
 * - Jika rawRecord.deletedAt === null: dipulihkan sebagai aktif (version naik, enqueue create/update).
 * - Jika rawRecord.deletedAt !== null: dipulihkan sebagai tombstone (deletedAt dipertahankan, jangan diset ke null, enqueue soft_delete).
 * - Natural key collision: pertahankan keduanya untuk konflik manual.
 * - Semester belum/tidak valid: tetap di karantina.
 * - Transaksi atomik & idempoten (quarantine, target store, sync queue, metadata).
 */
export interface WaliKelasQuarantineRecord {
  quarantineId: string;                 // qrn_${uuid}
  originalRecordId: string;             // ID asli record / batch
  sourceCollection: WaliKelasQuarantineCollection;
  rawRecord: Record<string, unknown>;   // Salinan mentah utuh (immutable secara konseptual)
  quarantineReason: WaliKelasQuarantineReason;
  reasonDetail: string;                 // Penjelasan nilai asli yang gagal validasi
  reviewStatus: WaliKelasQuarantineReviewStatus;
  detectedAt: string;                   // ISO-8601 UTC
  userDecision: {
    chosenSemester: WaliKelasSemester;
    decidedAt: string;
    note?: string;
  } | null;
  recoveryAudit: {
    previousRawSemester: unknown;
    previousVersion: number;
    resolvedVersion: number;
    restoredAt: string;
    syncOperationId: string | null;
    collisionResolvedWithRecordId?: string;
  } | null;
  /**
   * Unique index sparse di IndexedDB (wk_quarantine):
   * Diisi `${sourceCollection}::${originalRecordId}` selama `reviewStatus !== 'resolved_restored'`.
   * Dikosongkan (undefined) setelah dipulihkan.
   */
  activeQuarantineKey?: string;
}

// ==========================================
// I. PROTOCOL & CAPABILITIES (GAS)
// ==========================================
export interface WaliKelasCapabilitiesResponse {
  status: string;
  protocolVersion: string;
  schemaVersion: number;
  serverTime: string;
  capabilities: {
    waliKelas: boolean;
    batchOperations: boolean;
    attendanceBatchPartialRecovery: boolean;
    semesterPartitioning: boolean;
    opLogIdempotency: boolean;
    deltaPullByServerSeq: boolean;
    lockServiceEnforced: boolean;
  };
  sheets: string[];
}

export interface WaliKelasPushBatchRequest {
  action: 'waliKelasPushBatch';
  protocolVersion: string;
  schemaVersion: number;
  clientId: string;
  batchMeta?: {
    batchId: string;
    assignmentId: string;
    semester: WaliKelasSemester;
    tanggal: string;
    rosterCount: number;
    totalItems: number;
    skippedUnchangedCount: number;
  };
  operations: WaliKelasSyncOperation[];
}

export interface WaliKelasPushBatchResponse {
  status: 'success' | 'partial' | 'error';
  protocolVersion: string;
  schemaVersion: number;
  batchId?: string;
  serverTime: string;
  batchSummary?: {
    batchId: string;
    semester: WaliKelasSemester;
    totalItems: number;
    appliedCount: number;
    duplicateIgnoredCount: number;
    conflictCount: number;
    rejectedCount: number;
    notProcessedCount: number;
  };
  results: Array<{
    operationId: string;
    batchId: string | null;
    collection: WaliKelasCollectionName;
    recordId: string;
    status: 'applied' | 'duplicate_ignored' | 'conflict' | 'rejected' | 'blocked_dependency';
    appliedVersion?: number;
    serverSeq?: number;
    conflictDetail?: {
      conflictType: WaliKelasConflictType;
      expectedBaseRevision: number;
      remoteVersion: number;
      remoteRecord: Record<string, unknown> | null;
    };
    message?: string;
  }>;
  checkpoints: Record<WaliKelasCollectionName, number>;
  message?: string;
}

export interface WaliKelasPullDeltaRequest {
  action: 'waliKelasPullDelta';
  protocolVersion: string;
  schemaVersion: number;
  checkpoints: Record<WaliKelasCollectionName, number>;
}

export interface WaliKelasPullDeltaResponse {
  status: string;
  protocolVersion: string;
  schemaVersion: number;
  serverTime: string;
  records: Record<WaliKelasCollectionName, Record<string, unknown>[]>;
  checkpoints: Record<WaliKelasCollectionName, number>;
  purgedIds?: Record<WaliKelasCollectionName, string[]>;
}
