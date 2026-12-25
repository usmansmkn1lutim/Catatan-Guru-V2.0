/**
 * WALI KELAS ATTENDANCE VIEW — TEACHEERS
 * Halaman Presensi Harian Wali Kelas (/wali-kelas/presensi).
 * Menggunakan API storage atomik di src/lib/waliKelasStorage.ts tanpa menyentuh presensiList lama.
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ClipboardCheck,
  Calendar,
  ChevronLeft,
  ChevronRight,
  CheckCheck,
  Save,
  RotateCcw,
  Search,
  Lock,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  History,
  MessageSquare,
  X,
  ChevronDown,
  ChevronUp,
  Archive,
} from 'lucide-react';
import { PresensiStatus } from '../../types';
import {
  WaliKelasAssignment,
  WaliKelasAttendance,
  WaliKelasAttendanceBatch,
  WaliKelasBatchStatus,
  WaliKelasSemester,
  WaliKelasStudentSnapshot,
} from '../../types/waliKelas';
import {
  VALID_ATTENDANCE_STATUSES,
  detectOverlappingStudentSnapshots,
  getActiveStudentsOnDate,
  getAttendanceBatchesForAssignmentAndDate,
  getAttendanceForAssignmentAndDate,
  getAttendanceForAssignmentByRange,
  getLocalDateString,
  getStudentSnapshotsForAssignment,
  isValidCalendarDate,
  normalizeWaliKelasSemester,
  saveDailyAttendanceBatch,
  summarizeDailyAttendance,
  DailyAttendanceSummary,
} from '../../lib/waliKelasStorage';

export interface AttendanceDraftEntry {
  status: PresensiStatus | null;
  catatan: string;
}

export type AttendanceDraftMap = Record<string, AttendanceDraftEntry>;

export interface AttendanceRecordedDateInfo {
  tanggal: string;
  count: number;
  semesters: WaliKelasSemester[];
}

export interface WaliKelasAttendanceViewProps {
  assignment: WaliKelasAssignment;
  defaultSemester?: 'Ganjil' | 'Genap' | WaliKelasSemester;
  showToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
  onDataChanged?: () => void;
  onUnsavedChangesChange?: (hasUnsaved: boolean) => void;
  /** Opsional untuk pengujian deterministik (default: getLocalDateString()). */
  initialDate?: string;
  /** Opsional untuk pengujian deterministik (default: getLocalDateString()). */
  todayDateOverride?: string;
  /** Opsional: preloaded state khusus pengujian render murni tanpa mengubah storage. */
  preloadedState?: {
    snapshots: WaliKelasStudentSnapshot[];
    attendance: WaliKelasAttendance[];
    batches?: WaliKelasAttendanceBatch[];
    rangeAttendance?: WaliKelasAttendance[];
  };
}

const STATUS_STYLE: Record<
  PresensiStatus,
  {
    active: string;
    inactive: string;
    badge: string;
    statText: string;
    statBg: string;
  }
> = {
  Hadir: {
    active:
      'bg-emerald-600 text-white border-emerald-600 shadow-sm ring-1 ring-emerald-600/30',
    inactive:
      'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300',
    badge:
      'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    statText: 'text-emerald-700 dark:text-emerald-400',
    statBg: 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/70 dark:border-emerald-800/50',
  },
  Terlambat: {
    active:
      'bg-amber-500 text-white border-amber-500 shadow-sm ring-1 ring-amber-500/30',
    inactive:
      'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400 hover:text-amber-700 dark:hover:text-amber-300',
    badge:
      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    statText: 'text-amber-700 dark:text-amber-400',
    statBg: 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200/70 dark:border-amber-800/50',
  },
  Sakit: {
    active:
      'bg-blue-600 text-white border-blue-600 shadow-sm ring-1 ring-blue-600/30',
    inactive:
      'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:text-blue-700 dark:hover:text-blue-300',
    badge: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    statText: 'text-blue-700 dark:text-blue-400',
    statBg: 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-200/70 dark:border-blue-800/50',
  },
  Izin: {
    active:
      'bg-violet-600 text-white border-violet-600 shadow-sm ring-1 ring-violet-600/30',
    inactive:
      'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-violet-400 hover:text-violet-700 dark:hover:text-violet-300',
    badge:
      'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
    statText: 'text-violet-700 dark:text-violet-400',
    statBg: 'bg-violet-50/70 dark:bg-violet-950/30 border-violet-200/70 dark:border-violet-800/50',
  },
  Alpha: {
    active:
      'bg-rose-600 text-white border-rose-600 shadow-sm ring-1 ring-rose-600/30',
    inactive:
      'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-rose-400 hover:text-rose-700 dark:hover:text-rose-300',
    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
    statText: 'text-rose-700 dark:text-rose-400',
    statBg: 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200/70 dark:border-rose-800/50',
  },
};

const BATCH_STATUS_LABEL: Record<
  WaliKelasBatchStatus,
  { label: string; className: string }
> = {
  queued: {
    label: 'Antrean Lokal',
    className:
      'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  },
  partial_synced: {
    label: 'Sebagian Tersinkron',
    className:
      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  completed: {
    label: 'Tersinkron',
    className:
      'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  attention_required: {
    label: 'Perlu Perhatian',
    className: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
};

// ==========================================
// PURE VIEW-STATE HELPERS (NO STORAGE DUPLICATION)
// ==========================================

export function sortSnapshotsByName(
  snapshots: ReadonlyArray<WaliKelasStudentSnapshot>
): WaliKelasStudentSnapshot[] {
  return [...snapshots].sort((a, b) => {
    const nameCmp = (a.namaLengkapSnapshot || '').localeCompare(
      b.namaLengkapSnapshot || '',
      'id',
      { sensitivity: 'base' }
    );
    return nameCmp !== 0 ? nameCmp : a.id.localeCompare(b.id);
  });
}

/**
 * Membangun draft awal untuk siswa aktif pada tanggal terpilih.
 * Jika belum ada presensi tersimpan untuk snapshot, status WAJIB `null` (kosong).
 */
export function buildInitialAttendanceDraft(
  activeSnapshots: ReadonlyArray<WaliKelasStudentSnapshot>,
  savedAttendance: ReadonlyArray<WaliKelasAttendance>
): AttendanceDraftMap {
  const savedBySnapshot = new Map<string, WaliKelasAttendance>();
  for (const rec of savedAttendance) {
    if (!rec || rec.deletedAt !== null) continue;
    const prev = savedBySnapshot.get(rec.snapshotId);
    if (!prev || rec.version > prev.version) {
      savedBySnapshot.set(rec.snapshotId, rec);
    }
  }

  const draft: AttendanceDraftMap = {};
  for (const snap of activeSnapshots) {
    const rec = savedBySnapshot.get(snap.id);
    if (rec) {
      draft[snap.id] = {
        status: rec.status,
        catatan: rec.catatan ?? '',
      };
    } else {
      draft[snap.id] = {
        status: null,
        catatan: '',
      };
    }
  }
  return draft;
}

/**
 * Menerapkan status 'Hadir' ke seluruh siswa aktif tanpa mengubah catatan & tanpa menyimpan otomatis.
 */
export function applySetAllHadirToDraft(
  activeSnapshots: ReadonlyArray<WaliKelasStudentSnapshot>,
  currentDraft: AttendanceDraftMap
): AttendanceDraftMap {
  const next: AttendanceDraftMap = { ...currentDraft };
  for (const snap of activeSnapshots) {
    const existing = currentDraft[snap.id];
    next[snap.id] = {
      status: 'Hadir',
      catatan: existing?.catatan ?? '',
    };
  }
  return next;
}

export function countExistingStatusesForOverwrite(
  activeSnapshots: ReadonlyArray<WaliKelasStudentSnapshot>,
  currentDraft: AttendanceDraftMap
): { totalFilled: number; nonHadirFilled: number; emptyCount: number } {
  let totalFilled = 0;
  let nonHadirFilled = 0;
  let emptyCount = 0;
  for (const snap of activeSnapshots) {
    const status = currentDraft[snap.id]?.status ?? null;
    if (status === null) {
      emptyCount++;
    } else {
      totalFilled++;
      if (status !== 'Hadir') nonHadirFilled++;
    }
  }
  return { totalFilled, nonHadirFilled, emptyCount };
}

export function detectUnsavedAttendanceChanges(
  activeSnapshots: ReadonlyArray<WaliKelasStudentSnapshot>,
  currentDraft: AttendanceDraftMap,
  baselineDraft: AttendanceDraftMap,
  selectedSemester: WaliKelasSemester,
  storedSemestersOnDate: ReadonlyArray<WaliKelasSemester>
): boolean {
  if (
    storedSemestersOnDate.length === 1 &&
    storedSemestersOnDate[0] !== selectedSemester
  ) {
    return true;
  }

  for (const snap of activeSnapshots) {
    const cur = currentDraft[snap.id] ?? { status: null, catatan: '' };
    const base = baselineDraft[snap.id] ?? { status: null, catatan: '' };
    if (cur.status !== base.status) return true;
    if (cur.catatan.trim() !== base.catatan.trim()) return true;
  }
  return false;
}

/**
 * Menyusun daftar record sementara untuk diteruskan langsung ke `summarizeDailyAttendance()`
 * sehingga ringkasan live dan pemisahan record out-of-period 100% mengikuti rumus storage.
 */
export function buildPreviewAttendanceForSummary(
  assignmentId: string,
  targetDate: string,
  selectedSemester: WaliKelasSemester,
  activeSnapshots: ReadonlyArray<WaliKelasStudentSnapshot>,
  draft: AttendanceDraftMap,
  savedAttendance: ReadonlyArray<WaliKelasAttendance>
): WaliKelasAttendance[] {
  const activeIdSet = new Set(activeSnapshots.map((s) => s.id));
  const savedBySnapshot = new Map<string, WaliKelasAttendance>();
  const outOfPeriodRaw: WaliKelasAttendance[] = [];

  for (const rec of savedAttendance) {
    if (!rec || rec.deletedAt !== null || rec.tanggal !== targetDate) continue;
    if (activeIdSet.has(rec.snapshotId)) {
      savedBySnapshot.set(rec.snapshotId, rec);
    } else {
      outOfPeriodRaw.push(rec);
    }
  }

  const preview: WaliKelasAttendance[] = [...outOfPeriodRaw];

  for (const snap of activeSnapshots) {
    const entry = draft[snap.id];
    if (!entry || entry.status === null) continue;
    const base = savedBySnapshot.get(snap.id);
    if (base) {
      preview.push({
        ...base,
        status: entry.status,
        catatan: entry.catatan.trim(),
        semester: selectedSemester,
      });
    } else {
      preview.push({
        id: `draft_${snap.id}`,
        version: 1,
        baseRevision: 0,
        lastSyncedVersion: 0,
        serverSeq: 0,
        lastOperationId: null,
        syncStatus: 'pending',
        payloadHash: '',
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
        assignmentId,
        snapshotId: snap.id,
        semester: selectedSemester,
        tanggal: targetDate,
        status: entry.status,
        catatan: entry.catatan.trim(),
        lastBatchId: null,
      });
    }
  }

  return preview;
}

export function extractRecordedDates(
  records: ReadonlyArray<WaliKelasAttendance>
): AttendanceRecordedDateInfo[] {
  const map = new Map<string, { count: number; semesters: Set<WaliKelasSemester> }>();
  for (const rec of records) {
    if (!rec || rec.deletedAt !== null || !isValidCalendarDate(rec.tanggal)) continue;
    let entry = map.get(rec.tanggal);
    if (!entry) {
      entry = { count: 0, semesters: new Set<WaliKelasSemester>() };
      map.set(rec.tanggal, entry);
    }
    entry.count++;
    if (rec.semester === 'ganjil' || rec.semester === 'genap') {
      entry.semesters.add(rec.semester);
    }
  }
  return [...map.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([tanggal, info]) => ({
      tanggal,
      count: info.count,
      semesters: [...info.semesters].sort(),
    }));
}

function shiftCalendarDate(dateStr: string, deltaDays: number): string {
  if (!isValidCalendarDate(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utc.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatTanggalIndonesia(dateStr: string): string {
  if (!isValidCalendarDate(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  try {
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  } catch {
    return dateStr;
  }
}

function formatSemesterLabel(semester: WaliKelasSemester): string {
  return semester === 'genap' ? 'Genap' : 'Ganjil';
}

function formatBatchTimestamp(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
}

function formatMembershipTag(snap: WaliKelasStudentSnapshot): string | null {
  if (snap.statusKeanggotaan === 'aktif') return null;
  const label =
    snap.statusKeanggotaan === 'mutasi_keluar'
      ? 'Mutasi Keluar'
      : snap.statusKeanggotaan === 'lulus'
      ? 'Lulus'
      : 'Selesai';
  return snap.tanggalSelesai ? `${label} s.d. ${snap.tanggalSelesai}` : label;
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export const WaliKelasAttendanceView: React.FC<WaliKelasAttendanceViewProps> = ({
  assignment,
  defaultSemester = 'Ganjil',
  showToast,
  onDataChanged,
  onUnsavedChangesChange,
  initialDate,
  todayDateOverride,
  preloadedState,
}) => {
  const todayStr = todayDateOverride && isValidCalendarDate(todayDateOverride)
    ? todayDateOverride
    : getLocalDateString();

  const normalizedDefaultSemester: WaliKelasSemester =
    normalizeWaliKelasSemester(defaultSemester) ?? 'ganjil';

  const isReadOnly = assignment.status !== 'aktif' || assignment.deletedAt !== null;

  const [selectedDate, setSelectedDate] = useState<string>(() =>
    initialDate && isValidCalendarDate(initialDate) ? initialDate : todayStr
  );
  const [selectedSemester, setSelectedSemester] = useState<WaliKelasSemester>(() => {
    if (preloadedState?.attendance && preloadedState.attendance.length > 0) {
      const target = initialDate && isValidCalendarDate(initialDate) ? initialDate : todayStr;
      const semSet = new Set<WaliKelasSemester>();
      for (const r of preloadedState.attendance) {
        if (r.deletedAt === null && r.tanggal === target) {
          semSet.add(r.semester);
        }
      }
      if (semSet.size === 1) return [...semSet][0];
    }
    return normalizedDefaultSemester;
  });

  const [snapshots, setSnapshots] = useState<WaliKelasStudentSnapshot[]>(
    () => preloadedState?.snapshots ?? []
  );
  const [savedAttendance, setSavedAttendance] = useState<WaliKelasAttendance[]>(
    () => preloadedState?.attendance ?? []
  );
  const [batches, setBatches] = useState<WaliKelasAttendanceBatch[]>(
    () => (preloadedState?.batches ?? []).filter((b) => b.totalItems > 0)
  );
  const [recordedDates, setRecordedDates] = useState<AttendanceRecordedDateInfo[]>(() =>
    preloadedState?.rangeAttendance
      ? extractRecordedDates(preloadedState.rangeAttendance)
      : []
  );

  const [draft, setDraft] = useState<AttendanceDraftMap>(() => {
    if (!preloadedState) return {};
    const target = initialDate && isValidCalendarDate(initialDate) ? initialDate : todayStr;
    const active = sortSnapshotsByName(getActiveStudentsOnDate(preloadedState.snapshots, target));
    return buildInitialAttendanceDraft(active, preloadedState.attendance);
  });
  const [baselineDraft, setBaselineDraft] = useState<AttendanceDraftMap>(() => {
    if (!preloadedState) return {};
    const target = initialDate && isValidCalendarDate(initialDate) ? initialDate : todayStr;
    const active = sortSnapshotsByName(getActiveStudentsOnDate(preloadedState.snapshots, target));
    return buildInitialAttendanceDraft(active, preloadedState.attendance);
  });

  const [isLoading, setIsLoading] = useState<boolean>(!preloadedState);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [onlyUnfilled, setOnlyUnfilled] = useState<boolean>(false);
  const [mobileNoteOpen, setMobileNoteOpen] = useState<Record<string, boolean>>({});
  const [showBatchHistory, setShowBatchHistory] = useState<boolean>(false);

  // Native <dialog> confirmation modals (no window.confirm)
  const [isConfirmSetAllOpen, setIsConfirmSetAllOpen] = useState<boolean>(false);
  const [pendingDateChange, setPendingDateChange] = useState<string | null>(null);

  const setAllDialogRef = useRef<HTMLDialogElement>(null);
  const dateChangeDialogRef = useRef<HTMLDialogElement>(null);

  const isDateValid = isValidCalendarDate(selectedDate);
  const isFutureDate = isDateValid && selectedDate > todayStr;

  // Sync native <dialog> refs safely
  useEffect(() => {
    const dialog = setAllDialogRef.current;
    if (!dialog) return;
    if (isConfirmSetAllOpen) {
      if (!dialog.open) dialog.showModal?.();
    } else if (dialog.open) {
      dialog.close?.();
    }
  }, [isConfirmSetAllOpen]);

  useEffect(() => {
    const dialog = dateChangeDialogRef.current;
    if (!dialog) return;
    if (pendingDateChange !== null) {
      if (!dialog.open) dialog.showModal?.();
    } else if (dialog.open) {
      dialog.close?.();
    }
  }, [pendingDateChange]);

  // Load recent recorded dates for this assignment via indexed range API
  const loadRecordedDates = useCallback(async () => {
    if (preloadedState) return;
    try {
      const rangeRecords = await getAttendanceForAssignmentByRange({
        assignmentId: assignment.id,
      });
      setRecordedDates(extractRecordedDates(rangeRecords));
    } catch (err) {
      console.error('Gagal memuat riwayat tanggal presensi:', err);
    }
  }, [assignment.id, preloadedState]);

  useEffect(() => {
    loadRecordedDates();
  }, [loadRecordedDates]);

  // Load snapshots + saved attendance + batches for (assignment.id, selectedDate)
  const loadDateData = useCallback(
    async (targetDate: string, opts?: { preserveFeedback?: boolean }) => {
      if (preloadedState) return;
      if (!opts?.preserveFeedback) {
        setFeedback(null);
      }

      setIsLoading(true);
      setLoadError(null);
      try {
        const snapList = await getStudentSnapshotsForAssignment(assignment.id);
        setSnapshots(snapList);

        if (!isValidCalendarDate(targetDate)) {
          setSavedAttendance([]);
          setBatches([]);
          setDraft({});
          setBaselineDraft({});
          return;
        }

        const [attList, batchList] = await Promise.all([
          getAttendanceForAssignmentAndDate(assignment.id, targetDate),
          getAttendanceBatchesForAssignmentAndDate(assignment.id, targetDate),
        ]);

        const nonEmptyBatches = batchList.filter((b) => b.totalItems > 0);
        const active = sortSnapshotsByName(getActiveStudentsOnDate(snapList, targetDate));
        const initialDraft = buildInitialAttendanceDraft(active, attList);

        setSavedAttendance(attList);
        setBatches(nonEmptyBatches);
        setDraft(initialDraft);
        setBaselineDraft(initialDraft);
        setMobileNoteOpen({});

        // Selaraskan semester dengan data tersimpan pada tanggal tersebut bila homogen;
        // jika belum ada data tersimpan, gunakan default dari scheduleConfig.semester.
        const savedSemesters = new Set<WaliKelasSemester>();
        for (const rec of attList) {
          if (rec.deletedAt === null) {
            savedSemesters.add(rec.semester);
          }
        }
        if (savedSemesters.size === 1) {
          setSelectedSemester([...savedSemesters][0]);
        } else if (savedSemesters.size === 0) {
          setSelectedSemester(normalizedDefaultSemester);
        }
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'Gagal memuat data presensi harian dari penyimpanan lokal.';
        setLoadError(message);
      } finally {
        setIsLoading(false);
      }
    },
    [assignment.id, normalizedDefaultSemester, preloadedState]
  );

  useEffect(() => {
    loadDateData(selectedDate);
  }, [loadDateData, selectedDate]);

  // Active snapshots sorted by name on selectedDate
  const activeSnapshots = useMemo(() => {
    if (!isDateValid) return [];
    return sortSnapshotsByName(getActiveStudentsOnDate(snapshots, selectedDate));
  }, [snapshots, selectedDate, isDateValid]);

  const snapshotById = useMemo(() => {
    const map = new Map<string, WaliKelasStudentSnapshot>();
    for (const s of snapshots) map.set(s.id, s);
    return map;
  }, [snapshots]);

  // Read-only overlap diagnostic (does NOT mutate data)
  const overlapDiagnostic = useMemo(
    () => detectOverlappingStudentSnapshots(snapshots),
    [snapshots]
  );

  // Stored semesters on currently loaded date
  const storedSemestersOnDate = useMemo<WaliKelasSemester[]>(() => {
    const set = new Set<WaliKelasSemester>();
    for (const rec of savedAttendance) {
      if (rec.deletedAt === null && rec.tanggal === selectedDate) {
        set.add(rec.semester);
      }
    }
    return [...set].sort();
  }, [savedAttendance, selectedDate]);

  const hasSavedAttendanceOnDate = useMemo(
    () => savedAttendance.some((r) => r.deletedAt === null && r.tanggal === selectedDate),
    [savedAttendance, selectedDate]
  );

  const hasSemesterConflictPreview =
    storedSemestersOnDate.length === 1 &&
    storedSemestersOnDate[0] !== selectedSemester;

  const hasMixedStoredSemesters = storedSemestersOnDate.length > 1;

  // Live summary computed directly via storage helper summarizeDailyAttendance()
  const summary: DailyAttendanceSummary = useMemo(() => {
    if (!isDateValid) {
      return summarizeDailyAttendance([], [], selectedDate);
    }
    const previewRecords = buildPreviewAttendanceForSummary(
      assignment.id,
      selectedDate,
      selectedSemester,
      activeSnapshots,
      draft,
      savedAttendance
    );
    return summarizeDailyAttendance(snapshots, previewRecords, selectedDate, {
      assignmentId: assignment.id,
    });
  }, [
    assignment.id,
    selectedDate,
    selectedSemester,
    activeSnapshots,
    draft,
    savedAttendance,
    snapshots,
    isDateValid,
  ]);

  const hasUnsavedChanges = useMemo(() => {
    if (isReadOnly || !isDateValid || isFutureDate) return false;
    return detectUnsavedAttendanceChanges(
      activeSnapshots,
      draft,
      baselineDraft,
      selectedSemester,
      storedSemestersOnDate
    );
  }, [
    isReadOnly,
    isDateValid,
    isFutureDate,
    activeSnapshots,
    draft,
    baselineDraft,
    selectedSemester,
    storedSemestersOnDate,
  ]);

  // Notify parent router guard about unsaved changes
  useEffect(() => {
    onUnsavedChangesChange?.(hasUnsavedChanges);
  }, [hasUnsavedChanges, onUnsavedChangesChange]);

  // Clear parent unsaved flag on unmount
  useEffect(() => {
    return () => {
      onUnsavedChangesChange?.(false);
    };
  }, [onUnsavedChangesChange]);

  // Browser tab close/reload protection
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // Filtered rows for display (does NOT change summary or save payload)
  const visibleSnapshots = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return activeSnapshots.filter((snap) => {
      if (onlyUnfilled && (draft[snap.id]?.status ?? null) !== null) {
        return false;
      }
      if (!q) return true;
      return (
        snap.namaLengkapSnapshot.toLowerCase().includes(q) ||
        (snap.nisnSnapshot || '').toLowerCase().includes(q) ||
        (snap.nisSnapshot || '').toLowerCase().includes(q)
      );
    });
  }, [activeSnapshots, searchTerm, onlyUnfilled, draft]);

  const overwriteStats = useMemo(
    () => countExistingStatusesForOverwrite(activeSnapshots, draft),
    [activeSnapshots, draft]
  );

  // Date navigation with unsaved-changes guard
  const requestDateChange = (nextDate: string) => {
    if (!nextDate || nextDate === selectedDate) return;
    if (hasUnsavedChanges) {
      setPendingDateChange(nextDate);
      return;
    }
    setOnlyUnfilled(false);
    setSelectedDate(nextDate);
  };

  const confirmDateChange = () => {
    if (!pendingDateChange) return;
    const next = pendingDateChange;
    setPendingDateChange(null);
    setOnlyUnfilled(false);
    setSelectedDate(next);
  };

  // Draft mutators (blocked in read-only mode)
  const handleSelectStatus = (snapshotId: string, status: PresensiStatus) => {
    if (isReadOnly || isFutureDate || isSaving) return;
    setFeedback(null);
    setDraft((prev) => ({
      ...prev,
      [snapshotId]: {
        status,
        catatan: prev[snapshotId]?.catatan ?? '',
      },
    }));
  };

  const handleChangeNote = (snapshotId: string, catatan: string) => {
    if (isReadOnly || isFutureDate || isSaving) return;
    setFeedback(null);
    setDraft((prev) => ({
      ...prev,
      [snapshotId]: {
        status: prev[snapshotId]?.status ?? null,
        catatan,
      },
    }));
  };

  const handleConfirmSetAllHadir = () => {
    if (isReadOnly || isFutureDate || isSaving) {
      setIsConfirmSetAllOpen(false);
      return;
    }
    setDraft((prev) => applySetAllHadirToDraft(activeSnapshots, prev));
    setIsConfirmSetAllOpen(false);
    setFeedback({
      type: 'info',
      message: `Semua ${activeSnapshots.length} siswa aktif ditandai Hadir. Klik "Simpan Presensi" untuk menyimpan.`,
    });
  };

  const handleResetChanges = () => {
    if (isReadOnly || isSaving) return;
    const cloned: AttendanceDraftMap = {};
    for (const snap of activeSnapshots) {
      const base = baselineDraft[snap.id] ?? { status: null, catatan: '' };
      cloned[snap.id] = { status: base.status, catatan: base.catatan };
    }
    setDraft(cloned);
    if (storedSemestersOnDate.length === 1) {
      setSelectedSemester(storedSemestersOnDate[0]);
    }
    setFeedback(null);
  };

  const canSave =
    !isReadOnly &&
    !isSaving &&
    isDateValid &&
    !isFutureDate &&
    activeSnapshots.length > 0 &&
    summary.belumDiisi === 0;

  const saveDisabledReason = useMemo(() => {
    if (isReadOnly) return 'Mode arsip (read-only): penyimpanan dinonaktifkan.';
    if (!isDateValid) return 'Format tanggal tidak valid.';
    if (isFutureDate) return 'Tanggal masa depan tidak dapat disimpan.';
    if (activeSnapshots.length === 0) return 'Tidak ada siswa aktif pada tanggal ini.';
    if (summary.belumDiisi > 0) {
      return `Pilih status untuk ${summary.belumDiisi} siswa yang belum diisi.`;
    }
    return null;
  }, [isReadOnly, isDateValid, isFutureDate, activeSnapshots.length, summary.belumDiisi]);

  const handleSaveAttendance = async () => {
    if (!canSave) return;

    const items = activeSnapshots.map((snap) => {
      const entry = draft[snap.id];
      return {
        snapshotId: snap.id,
        status: entry.status as PresensiStatus,
        catatan: entry.catatan,
      };
    });

    setIsSaving(true);
    setFeedback(null);
    try {
      const result = await saveDailyAttendanceBatch({
        assignmentId: assignment.id,
        tanggal: selectedDate,
        semester: selectedSemester,
        items,
        todayDate: todayStr,
      });

      if (!result.hasChanges) {
        const msg = result.message || 'Tidak ada perubahan';
        setFeedback({ type: 'info', message: msg });
        showToast?.(msg, 'info');
        return;
      }

      // Perbarui state dari hasil penyimpanan & segarkan index tanggal/batch
      const [freshAtt, freshBatches] = await Promise.all([
        getAttendanceForAssignmentAndDate(assignment.id, selectedDate),
        getAttendanceBatchesForAssignmentAndDate(assignment.id, selectedDate),
      ]);
      const freshDraft = buildInitialAttendanceDraft(activeSnapshots, freshAtt);
      setSavedAttendance(freshAtt);
      setBatches(freshBatches.filter((b) => b.totalItems > 0));
      setDraft(freshDraft);
      setBaselineDraft(freshDraft);

      await loadRecordedDates();
      onDataChanged?.();

      setFeedback({ type: 'success', message: result.message });
      showToast?.(result.message, 'success');
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan presensi harian. Tidak ada perubahan parsial yang disimpan.';
      setFeedback({ type: 'error', message });
      showToast?.(message, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12 bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-2xl shadow-sm">
        <p className="text-sm text-slate-500 animate-pulse">
          Memuat data presensi harian wali kelas...
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="bg-white dark:bg-slate-800/80 border border-rose-200 dark:border-rose-800/60 rounded-2xl p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Gagal Memuat Presensi Harian
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{loadError}</p>
        </div>
        <button
          type="button"
          onClick={() => loadDateData(selectedDate)}
          className="px-4 py-2 text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white rounded-xl transition-colors"
        >
          Muat Ulang
        </button>
      </div>
    );
  }

  const prevDate = isDateValid ? shiftCalendarDate(selectedDate, -1) : selectedDate;
  const nextDate = isDateValid ? shiftCalendarDate(selectedDate, 1) : selectedDate;
  const canGoNextDate = isDateValid && nextDate <= todayStr;

  return (
    <div className="space-y-5">
      {/* Banner Mode Arsip (Read-Only) */}
      {isReadOnly && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-start sm:items-center space-x-3 text-slate-700 dark:text-slate-300 text-xs sm:text-sm"
        >
          <Lock className="w-5 h-5 shrink-0 text-slate-500 mt-0.5 sm:mt-0" />
          <span>
            Mode <strong>Read-Only (Kelas Arsip)</strong>. Anda dapat meninjau riwayat presensi harian, namun seluruh perubahan dan penyimpanan dinonaktifkan.
          </span>
        </div>
      )}

      {/* Header & Kontrol Konteks (Tanggal + Semester) */}
      <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start space-x-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-violet-100 dark:bg-violet-900/50 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Presensi Harian
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wide ${
                    isReadOnly
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  }`}
                >
                  {isReadOnly && <Lock className="w-3 h-3" />}
                  {isReadOnly ? 'Arsip' : 'Aktif'}
                </span>
                {hasUnsavedChanges && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300/60 dark:border-amber-700/60">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    Perubahan belum disimpan
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Kelas <strong className="text-slate-700 dark:text-slate-200">{assignment.namaKelasSnapshot}</strong> • Tahun Ajaran{' '}
                <strong className="text-slate-700 dark:text-slate-200">{assignment.tahunAjaran}</strong>
                {hasSavedAttendanceOnDate && !hasUnsavedChanges && (
                  <span className="ml-2 text-emerald-600 dark:text-emerald-400 font-medium">
                    • Tersimpan ({storedSemestersOnDate.map(formatSemesterLabel).join(' / ')})
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Pemilih Tanggal & Semester */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Kontrol Tanggal */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => requestDateChange(prevDate)}
                disabled={!isDateValid || isSaving}
                aria-label="Hari sebelumnya"
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="relative flex-1 sm:flex-none">
                <label htmlFor="wk-attendance-date" className="sr-only">
                  Tanggal Presensi
                </label>
                <input
                  id="wk-attendance-date"
                  type="date"
                  value={selectedDate}
                  max={todayStr}
                  disabled={isSaving}
                  onChange={(e) => requestDateChange(e.target.value)}
                  className="w-full sm:w-auto px-3 py-2 text-xs sm:text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-500"
                />
              </div>
              <button
                type="button"
                onClick={() => requestDateChange(nextDate)}
                disabled={!canGoNextDate || isSaving}
                aria-label="Hari berikutnya"
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              {selectedDate !== todayStr && (
                <button
                  type="button"
                  onClick={() => requestDateChange(todayStr)}
                  disabled={isSaving}
                  className="px-2.5 py-2 text-xs font-semibold rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/60 transition-colors whitespace-nowrap"
                >
                  Hari Ini
                </button>
              )}
            </div>

            {/* Kontrol Semester */}
            <div
              role="group"
              aria-label="Pilih semester"
              className="grid grid-cols-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 p-0.5 shrink-0"
            >
              {(['ganjil', 'genap'] as const).map((sem) => {
                const active = selectedSemester === sem;
                return (
                  <button
                    key={sem}
                    type="button"
                    disabled={isReadOnly || isSaving}
                    aria-pressed={active}
                    onClick={() => {
                      setFeedback(null);
                      setSelectedSemester(sem);
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all disabled:cursor-not-allowed ${
                      active
                        ? 'bg-violet-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white disabled:opacity-50'
                    }`}
                  >
                    {formatSemesterLabel(sem)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sub-bar tanggal terbaca + tanggal tersimpan terakhir */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-700/60 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-violet-500 shrink-0" />
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {isDateValid ? formatTanggalIndonesia(selectedDate) : 'Tanggal tidak valid'}
            </span>
            <span>• Semester {formatSemesterLabel(selectedSemester)}</span>
          </div>

          {recordedDates.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <span className="text-[11px] shrink-0 text-slate-400">Riwayat tanggal:</span>
              {recordedDates.slice(0, 6).map((item) => {
                const isCur = item.tanggal === selectedDate;
                return (
                  <button
                    key={item.tanggal}
                    type="button"
                    onClick={() => requestDateChange(item.tanggal)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium border shrink-0 transition-colors ${
                      isCur
                        ? 'bg-violet-600 text-white border-violet-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-violet-400'
                    }`}
                  >
                    {item.tanggal}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Peringatan Tanggal Masa Depan */}
      {isFutureDate && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-start space-x-3 text-amber-900 dark:text-amber-200 text-xs sm:text-sm"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <span>
            Tanggal <strong>{selectedDate}</strong> berada di masa depan (hari ini: <strong>{todayStr}</strong>). Pengisian dan penyimpanan presensi untuk tanggal masa depan dinonaktifkan.
          </span>
        </div>
      )}

      {/* Peringatan Overlap Snapshot Historis (Read-Only Diagnostic) */}
      {overlapDiagnostic.hasIssues && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-start space-x-3 text-rose-800 dark:text-rose-200 text-xs sm:text-sm"
        >
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
          <div>
            <strong>Anomali periode snapshot terdeteksi pada kelas ini</strong> (
            {overlapDiagnostic.overlaps.length} overlap, {overlapDiagnostic.invalidPeriods.length} periode tidak valid). Penyimpanan presensi akan ditolak oleh sistem untuk mencegah presensi ganda tanpa mengubah data historis.
          </div>
        </div>
      )}

      {/* Peringatan Konflik Semester */}
      {hasSemesterConflictPreview && !isReadOnly && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-start space-x-3 text-amber-900 dark:text-amber-200 text-xs sm:text-sm"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <span>
            Presensi tanggal <strong>{selectedDate}</strong> sudah tersimpan pada Semester{' '}
            <strong>{formatSemesterLabel(storedSemestersOnDate[0])}</strong>. Mengubah ke Semester{' '}
            <strong>{formatSemesterLabel(selectedSemester)}</strong> akan ditolak saat disimpan untuk menjaga konsistensi semester per tanggal.
          </span>
        </div>
      )}

      {hasMixedStoredSemesters && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-start space-x-3 text-rose-800 dark:text-rose-200 text-xs sm:text-sm"
        >
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
          <span>
            Data presensi tersimpan pada tanggal <strong>{selectedDate}</strong> memiliki campuran semester ({storedSemestersOnDate.map(formatSemesterLabel).join(', ')}). Penyimpanan baru pada tanggal ini akan ditolak tanpa mengubah data historis.
          </span>
        </div>
      )}

      {/* Banner Feedback Simpan (Success / Info / Error) */}
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`p-3.5 sm:p-4 rounded-2xl border flex items-start justify-between gap-3 text-xs sm:text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200'
              : feedback.type === 'info'
              ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800/60 text-blue-800 dark:text-blue-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-200'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5" />
            ) : feedback.type === 'info' ? (
              <Info className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Tutup notifikasi"
            className="opacity-60 hover:opacity-100 p-0.5 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Ringkasan Presensi Harian (menggunakan summarizeDailyAttendance) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
        <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-xl px-3 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Aktif
          </p>
          <p className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
            {summary.totalAktif}
          </p>
        </div>

        {VALID_ATTENDANCE_STATUSES.map((status) => (
          <div
            key={status}
            className={`border rounded-xl px-3 py-2.5 ${STATUS_STYLE[status].statBg}`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              {status}
            </p>
            <p className={`text-lg font-extrabold mt-0.5 tabular-nums ${STATUS_STYLE[status].statText}`}>
              {summary.counts[status]}
            </p>
          </div>
        ))}

        <div
          className={`border rounded-xl px-3 py-2.5 ${
            summary.belumDiisi > 0
              ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600'
              : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700/60'
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Belum Diisi
          </p>
          <p
            className={`text-lg font-extrabold mt-0.5 tabular-nums ${
              summary.belumDiisi > 0
                ? 'text-slate-900 dark:text-white'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {summary.belumDiisi}
          </p>
        </div>

        <div className="bg-violet-50/80 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800/60 rounded-xl px-3 py-2.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
            Kehadiran
          </p>
          <p
            className="text-lg font-extrabold text-violet-800 dark:text-violet-200 mt-0.5 tabular-nums"
            title="Rumus: (Hadir + Terlambat) / Total Siswa Aktif × 100%"
          >
            {summary.persentaseLabel}
          </p>
        </div>
      </div>

      {/* Toolbar Aksi + Daftar Siswa Ringkas */}
      <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl shadow-sm overflow-hidden">
        {/* Toolbar */}
        <div className="px-4 py-3.5 sm:px-5 border-b border-slate-200 dark:border-slate-700/60 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="flex flex-1 items-center gap-2 min-w-0">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari nama / NISN / NIS..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500"
              />
            </div>
            {summary.belumDiisi > 0 && (
              <button
                type="button"
                aria-pressed={onlyUnfilled}
                onClick={() => setOnlyUnfilled((prev) => !prev)}
                className={`px-2.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                  onlyUnfilled
                    ? 'bg-slate-800 text-white border-slate-800 dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Belum Diisi ({summary.belumDiisi})
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasUnsavedChanges && !isReadOnly && (
              <button
                type="button"
                onClick={handleResetChanges}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsConfirmSetAllOpen(true)}
              disabled={isReadOnly || isFutureDate || activeSnapshots.length === 0 || isSaving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Set Hadir Semua</span>
            </button>
            <button
              type="button"
              onClick={handleSaveAttendance}
              disabled={!canSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-violet-600 hover:bg-violet-700 text-white shadow-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'Menyimpan...' : 'Simpan Presensi'}</span>
            </button>
          </div>
        </div>

        {/* Empty State */}
        {activeSnapshots.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Tidak ada siswa aktif pada tanggal {selectedDate}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Periksa kembali tanggal mulai atau tanggal selesai keanggotaan siswa pada menu Data Anak Wali.
            </p>
          </div>
        ) : visibleSnapshots.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Tidak ada siswa yang sesuai dengan filter pencarian.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setOnlyUnfilled(false);
              }}
              className="text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline"
            >
              Tampilkan semua ({activeSnapshots.length}) siswa aktif
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table (lg+) — baris ringkas */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700/60 bg-slate-50/50 dark:bg-slate-900/30 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pl-5 pr-2 w-12">No</th>
                    <th className="py-2.5 px-3">Peserta Didik</th>
                    <th className="py-2.5 px-3 w-[410px]">Status Presensi</th>
                    <th className="py-2.5 pl-3 pr-5 w-60">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                  {visibleSnapshots.map((snap, idx) => {
                    const entry = draft[snap.id] ?? { status: null, catatan: '' };
                    const isUnfilled = entry.status === null;
                    const membershipTag = formatMembershipTag(snap);
                    const identityParts = [
                      snap.nisnSnapshot ? `NISN ${snap.nisnSnapshot}` : null,
                      snap.nisSnapshot ? `NIS ${snap.nisSnapshot}` : null,
                      snap.jenisKelaminSnapshot,
                    ].filter(Boolean);

                    return (
                      <tr
                        key={snap.id}
                        className={`transition-colors ${
                          isUnfilled && !isReadOnly
                            ? 'bg-amber-50/30 dark:bg-amber-950/10'
                            : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <td className="py-2.5 pl-5 pr-2 text-xs text-slate-400 tabular-nums align-middle">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 align-middle min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {snap.namaLengkapSnapshot}
                            </span>
                            {isUnfilled && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                                Belum diisi
                              </span>
                            )}
                            {membershipTag && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-100/80 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 shrink-0">
                                {membershipTag}
                              </span>
                            )}
                          </div>
                          {identityParts.length > 0 && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                              {identityParts.join(' • ')}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 px-3 align-middle">
                          <div
                            role="radiogroup"
                            aria-label={`Status presensi ${snap.namaLengkapSnapshot}`}
                            className="grid grid-cols-5 gap-1.5"
                          >
                            {VALID_ATTENDANCE_STATUSES.map((status) => {
                              const isSelected = entry.status === status;
                              return (
                                <button
                                  key={status}
                                  type="button"
                                  role="radio"
                                  aria-checked={isSelected}
                                  disabled={isReadOnly || isFutureDate || isSaving}
                                  onClick={() => handleSelectStatus(snap.id, status)}
                                  className={`py-1.5 px-2 rounded-lg border text-xs font-semibold transition-all disabled:cursor-not-allowed ${
                                    isSelected
                                      ? STATUS_STYLE[status].active
                                      : `${STATUS_STYLE[status].inactive} disabled:opacity-50`
                                  }`}
                                >
                                  {status}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-2.5 pl-3 pr-5 align-middle">
                          <input
                            type="text"
                            value={entry.catatan}
                            disabled={isReadOnly || isFutureDate || isSaving}
                            onChange={(e) => handleChangeNote(snap.id, e.target.value)}
                            placeholder={isReadOnly ? '-' : 'Catatan opsional...'}
                            aria-label={`Catatan untuk ${snap.namaLengkapSnapshot}`}
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 disabled:bg-slate-50 dark:disabled:bg-slate-800/50 disabled:text-slate-500"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile / Tablet Compact Rows (< lg) */}
            <ul className="lg:hidden divide-y divide-slate-100 dark:divide-slate-700/60">
              {visibleSnapshots.map((snap, idx) => {
                const entry = draft[snap.id] ?? { status: null, catatan: '' };
                const isUnfilled = entry.status === null;
                const hasNote = entry.catatan.trim().length > 0;
                const noteExpanded = Boolean(mobileNoteOpen[snap.id]) || (isReadOnly && hasNote);
                const membershipTag = formatMembershipTag(snap);
                const identity = snap.nisnSnapshot || snap.nisSnapshot || '';

                return (
                  <li
                    key={snap.id}
                    className={`px-3.5 py-3 space-y-2 ${
                      isUnfilled && !isReadOnly
                        ? 'bg-amber-50/30 dark:bg-amber-950/10'
                        : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                            {idx + 1}.
                          </span>
                          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {snap.namaLengkapSnapshot}
                          </span>
                          {isUnfilled && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                              Kosong
                            </span>
                          )}
                          {membershipTag && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300">
                              {membershipTag}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          {identity ? `${identity} • ` : ''}
                          {snap.jenisKelaminSnapshot}
                        </p>
                      </div>

                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() =>
                            setMobileNoteOpen((prev) => ({
                              ...prev,
                              [snap.id]: !prev[snap.id],
                            }))
                          }
                          aria-label={`Catatan ${snap.namaLengkapSnapshot}`}
                          aria-expanded={noteExpanded}
                          className={`relative p-2 rounded-lg border text-xs transition-colors shrink-0 ${
                            hasNote || noteExpanded
                              ? 'border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                          }`}
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          {hasNote && (
                            <span className="w-1.5 h-1.5 rounded-full bg-violet-600 dark:bg-violet-400 absolute top-1 right-1" />
                          )}
                        </button>
                      )}
                    </div>

                    <div
                      role="radiogroup"
                      aria-label={`Status presensi ${snap.namaLengkapSnapshot}`}
                      className="grid grid-cols-5 gap-1"
                    >
                      {VALID_ATTENDANCE_STATUSES.map((status) => {
                        const isSelected = entry.status === status;
                        return (
                          <button
                            key={status}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            disabled={isReadOnly || isFutureDate || isSaving}
                            onClick={() => handleSelectStatus(snap.id, status)}
                            className={`min-h-[40px] py-2 px-1 rounded-lg border text-[10px] sm:text-xs font-semibold leading-tight text-center transition-all disabled:cursor-not-allowed ${
                              isSelected
                                ? STATUS_STYLE[status].active
                                : `${STATUS_STYLE[status].inactive} disabled:opacity-50`
                            }`}
                          >
                            {status}
                          </button>
                        );
                      })}
                    </div>

                    {noteExpanded && (
                      <input
                        type="text"
                        value={entry.catatan}
                        disabled={isReadOnly || isFutureDate || isSaving}
                        onChange={(e) => handleChangeNote(snap.id, e.target.value)}
                        placeholder={isReadOnly ? '' : 'Tambahkan catatan opsional...'}
                        aria-label={`Catatan untuk ${snap.namaLengkapSnapshot}`}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 disabled:bg-slate-50 dark:disabled:bg-slate-800/50"
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {/* Footer Simpan Ringkas */}
        <div className="px-4 py-3 sm:px-5 border-t border-slate-200 dark:border-slate-700/60 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {saveDisabledReason ? (
              <span className="font-medium text-amber-700 dark:text-amber-300">
                {saveDisabledReason}
              </span>
            ) : hasUnsavedChanges ? (
              <span>
                Semua <strong>{summary.totalAktif}</strong> siswa aktif sudah memiliki status. Siap disimpan.
              </span>
            ) : (
              <span>
                Menampilkan <strong>{summary.tercatatAktif}</strong> dari{' '}
                <strong>{summary.totalAktif}</strong> siswa aktif (kehadiran{' '}
                <strong>{summary.persentaseLabel}</strong>).
              </span>
            )}
          </p>
          <button
            type="button"
            onClick={handleSaveAttendance}
            disabled={!canSave}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-xl bg-violet-600 hover:bg-violet-700 text-white shadow-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Menyimpan...' : 'Simpan Presensi'}</span>
          </button>
        </div>
      </div>

      {/* Bagian Terpisah: Presensi Historis Out-of-Period (Read-Only) */}
      {summary.outOfPeriodAttendance.length > 0 && (
        <section
          aria-label="Presensi historis di luar periode keanggotaan"
          className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Archive className="w-4 h-4 text-slate-500 shrink-0" />
              <h3 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                Presensi Historis di Luar Periode Keanggotaan ({summary.outOfPeriodAttendance.length})
              </h3>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
              <Lock className="w-3 h-3" />
              Read-Only
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Catatan presensi berikut tercatat untuk snapshot yang tidak lagi aktif pada tanggal{' '}
            <strong>{selectedDate}</strong>. Data tetap dipertahankan sebagai arsip dan{' '}
            <strong>tidak dimasukkan</strong> ke total siswa aktif maupun persentase kehadiran.
          </p>
          <ul className="divide-y divide-slate-200/70 dark:divide-slate-700/60 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700/60 rounded-xl overflow-hidden">
            {summary.outOfPeriodAttendance.map((rec) => {
              const snap = snapshotById.get(rec.snapshotId);
              const badgeStyle =
                STATUS_STYLE[rec.status]?.badge ??
                'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200';
              return (
                <li
                  key={rec.id}
                  className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {snap ? snap.namaLengkapSnapshot : `Snapshot ${rec.snapshotId}`}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {snap
                        ? `Periode: ${snap.tanggalMulai} s.d. ${snap.tanggalSelesai ?? 'sekarang'} (${snap.statusKeanggotaan})`
                        : 'Snapshot tidak ditemukan pada daftar aktif'}
                      {' • '}Semester {formatSemesterLabel(rec.semester)}
                    </p>
                    {rec.catatan && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 italic">
                        Catatan: {rec.catatan}
                      </p>
                    )}
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 self-start sm:self-center ${badgeStyle}`}
                  >
                    {rec.status}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Riwayat Batch Tanggal Terpilih (hanya batch non-kosong) */}
      {batches.length > 0 && (
        <section
          aria-label="Riwayat batch presensi"
          className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl overflow-hidden shadow-sm"
        >
          <button
            type="button"
            onClick={() => setShowBatchHistory((prev) => !prev)}
            aria-expanded={showBatchHistory}
            className="w-full px-4 py-3.5 sm:px-5 flex items-center justify-between text-left hover:bg-slate-50/80 dark:hover:bg-slate-800 transition-colors"
          >
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                Riwayat Penyimpanan (Batch) — {selectedDate}
              </span>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 tabular-nums">
                {batches.length}
              </span>
            </div>
            {showBatchHistory ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {showBatchHistory && (
            <ul className="divide-y divide-slate-100 dark:divide-slate-700/60 border-t border-slate-200 dark:border-slate-700/60">
              {batches.map((batch) => {
                const statusInfo = BATCH_STATUS_LABEL[batch.status] ?? {
                  label: batch.status,
                  className: 'bg-slate-100 text-slate-700',
                };
                return (
                  <li
                    key={batch.batchId}
                    className="px-4 py-3 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                        {batch.batchId}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatBatchTimestamp(batch.createdAt)} • Semester{' '}
                        {formatSemesterLabel(batch.semester)} •{' '}
                        <strong>{batch.totalItems}</strong> berubah
                        {batch.skippedUnchangedCount > 0
                          ? `, ${batch.skippedUnchangedCount} tidak berubah`
                          : ''}{' '}
                        (roster {batch.rosterCount} aktif)
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 self-start sm:self-center ${statusInfo.className}`}
                    >
                      {statusInfo.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Modal Konfirmasi: Set Hadir Semua (native <dialog>, tanpa flex di <dialog>) */}
      <dialog
        ref={setAllDialogRef}
        onClose={() => setIsConfirmSetAllOpen(false)}
        onCancel={(e) => {
          e.preventDefault();
          setIsConfirmSetAllOpen(false);
        }}
        onClick={(e) => {
          if (e.target === setAllDialogRef.current) {
            setIsConfirmSetAllOpen(false);
          }
        }}
        className="backdrop:bg-[rgba(15,23,42,0.3)] backdrop:backdrop-blur-[3px] bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md max-h-[90vh] overflow-hidden shadow-2xl p-0 m-auto outline-none"
      >
        <div className="flex flex-col max-h-[90vh]">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCheck className="w-5 h-5" />
              </div>
              <h3 className="text-sm sm:text-base font-bold">
                Konfirmasi Set Hadir Semua
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setIsConfirmSetAllOpen(false)}
              aria-label="Tutup konfirmasi Set Hadir Semua"
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            <p>
              Tindakan ini akan menetapkan status <strong>Hadir</strong> untuk seluruh{' '}
              <strong>{activeSnapshots.length}</strong> siswa aktif pada tanggal{' '}
              <strong>{selectedDate}</strong>.
            </p>
            {overwriteStats.totalFilled > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs">
                <strong>{overwriteStats.totalFilled}</strong> siswa sudah memiliki status
                {overwriteStats.nonHadirFilled > 0
                  ? ` (${overwriteStats.nonHadirFilled} di antaranya bukan Hadir dan akan ditimpa menjadi Hadir)`
                  : ''}
                .
              </div>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Catatan per siswa tetap dipertahankan. Perubahan <strong>tidak disimpan otomatis</strong> — Anda masih harus menekan tombol <em>Simpan Presensi</em>.
            </p>
          </div>
          <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsConfirmSetAllOpen(false)}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleConfirmSetAllHadir}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
            >
              Ya, Set Hadir Semua
            </button>
          </div>
        </div>
      </dialog>

      {/* Modal Konfirmasi: Perubahan Belum Disimpan saat Ganti Tanggal */}
      <dialog
        ref={dateChangeDialogRef}
        onClose={() => setPendingDateChange(null)}
        onCancel={(e) => {
          e.preventDefault();
          setPendingDateChange(null);
        }}
        onClick={(e) => {
          if (e.target === dateChangeDialogRef.current) {
            setPendingDateChange(null);
          }
        }}
        className="backdrop:bg-[rgba(15,23,42,0.3)] backdrop:backdrop-blur-[3px] bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md max-h-[90vh] overflow-hidden shadow-2xl p-0 m-auto outline-none"
      >
        <div className="flex flex-col max-h-[90vh]">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 className="text-sm sm:text-base font-bold">
                Perubahan Belum Disimpan
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setPendingDateChange(null)}
              aria-label="Tutup konfirmasi ganti tanggal"
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            <p>
              Anda memiliki perubahan presensi pada tanggal <strong>{selectedDate}</strong> yang belum disimpan.
            </p>
            <p>
              Jika berpindah ke tanggal <strong>{pendingDateChange ?? ''}</strong>, perubahan tersebut akan dibuang.
            </p>
          </div>
          <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingDateChange(null)}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Tetap di Halaman Ini
            </button>
            <button
              type="button"
              onClick={confirmDateChange}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
            >
              Buang &amp; Ganti Tanggal
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
};
