/**
 * WALI KELAS ASSIGNMENT MODAL — TEACHEERS
 * Alur penetapan awal kelas binaan serta penggantian/pengarsipan kelas binaan aktif
 * dalam tahun ajaran yang sama secara atomik.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  GraduationCap,
  Users,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  Info,
} from 'lucide-react';
import { Kelas, Siswa, ProfilGuru } from '../../types';
import { WaliKelasAssignment, WaliKelasStudentSnapshot } from '../../types/waliKelas';
import {
  archiveAndReplaceAssignment,
  computeCanonicalPayloadHash,
  getActiveWaliKelasAssignment,
  getLocalDateString,
  saveWaliKelasAssignmentWithSnapshots,
} from '../../lib/waliKelasStorage';

interface WaliKelasAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  kelasList: Kelas[];
  siswaList: Siswa[];
  profilGuru: ProfilGuru | null;
}

export const WaliKelasAssignmentModal: React.FC<WaliKelasAssignmentModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  kelasList,
  siswaList,
  profilGuru,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [selectedKelasId, setSelectedKelasId] = useState<string>('');
  const [tahunAjaran, setTahunAjaran] = useState<string>('2025/2026');
  const [semester, setSemester] = useState<'ganjil' | 'genap'>('ganjil');
  const [activeAssignmentForYear, setActiveAssignmentForYear] =
    useState<WaliKelasAssignment | null>(null);
  const [isCheckingActive, setIsCheckingActive] = useState<boolean>(false);
  const [isConfirmingReplace, setIsConfirmingReplace] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Reset state transien setiap kali modal dibuka agar tidak membawa konfirmasi/error lama
  useEffect(() => {
    if (isOpen) {
      setSelectedKelasId('');
      setSemester('ganjil');
      setIsConfirmingReplace(false);
      setErrorMsg(null);
      setIsSaving(false);
    }
  }, [isOpen]);

  // Sinkronisasi native <dialog> showModal() dan close()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Deteksi assignment aktif untuk tahun ajaran yang dipilih (hanya untuk tahun ajaran tersebut)
  useEffect(() => {
    if (!isOpen) return;

    const trimmedYear = tahunAjaran.trim();
    if (!trimmedYear) {
      setActiveAssignmentForYear(null);
      setIsCheckingActive(false);
      setIsConfirmingReplace(false);
      return;
    }

    let cancelled = false;
    setIsCheckingActive(true);
    setActiveAssignmentForYear(null);

    getActiveWaliKelasAssignment(trimmedYear)
      .then((found) => {
        if (!cancelled) {
          setActiveAssignmentForYear(found);
          setIsCheckingActive(false);
          setIsConfirmingReplace(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setActiveAssignmentForYear(null);
          setIsCheckingActive(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, tahunAjaran]);

  const handleRequestClose = () => {
    if (isSaving) return;
    setIsConfirmingReplace(false);
    setErrorMsg(null);
    onClose();
  };

  // Filter siswa berdasarkan kelas yang dipilih
  const selectedKelas = kelasList.find(
    (k) => k.id === selectedKelasId || k.namaKelas === selectedKelasId
  );
  const resolvedKelasId = selectedKelas ? selectedKelas.id : selectedKelasId;
  const resolvedNamaKelas = selectedKelas ? selectedKelas.namaKelas : selectedKelasId;

  const filteredSiswa = selectedKelas
    ? siswaList.filter(
        (s) =>
          s.namaKelas.trim().toLowerCase() ===
          selectedKelas.namaKelas.trim().toLowerCase()
      )
    : [];

  const isSameAsActiveClass = Boolean(
    activeAssignmentForYear &&
      selectedKelasId &&
      (activeAssignmentForYear.kelasId === resolvedKelasId ||
        activeAssignmentForYear.namaKelasSnapshot.trim().toLowerCase() ===
          resolvedNamaKelas.trim().toLowerCase())
  );

  const buildAssignmentAndSnapshots = (): {
    assignment: WaliKelasAssignment;
    snapshots: WaliKelasStudentSnapshot[];
  } => {
    const normalizedYear = tahunAjaran.trim();
    const assignmentId = `asg_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
    const now = new Date().toISOString();
    const localStartDate = getLocalDateString();

    const assignment: WaliKelasAssignment = {
      id: assignmentId,
      version: 1,
      baseRevision: 0,
      lastSyncedVersion: 0,
      serverSeq: 0,
      lastOperationId: null,
      syncStatus: 'pending',
      payloadHash: '',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      kelasId: resolvedKelasId,
      namaKelasSnapshot: resolvedNamaKelas,
      tahunAjaran: normalizedYear,
      namaWaliKelasSnapshot: profilGuru?.namaGuru || 'Guru Wali',
      nipWaliKelasSnapshot: profilGuru?.nip || '-',
      status: 'aktif',
      activeTahunAjaranKey: normalizedYear,
    };
    assignment.payloadHash = computeCanonicalPayloadHash('assignments', assignment);

    const snapshots: WaliKelasStudentSnapshot[] = filteredSiswa.map((siswa, idx) => {
      const snapId = `snp_${Date.now()}_${Math.random().toString(36).slice(2, 11)}_${idx}_${siswa.id}`;
      const snapshot: WaliKelasStudentSnapshot = {
        id: snapId,
        version: 1,
        baseRevision: 0,
        lastSyncedVersion: 0,
        serverSeq: 0,
        lastOperationId: null,
        syncStatus: 'pending',
        payloadHash: '',
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
        assignmentId,
        siswaId: siswa.id,
        nisnSnapshot: siswa.nisn || '',
        nisSnapshot: siswa.nis || '',
        namaLengkapSnapshot: siswa.namaLengkap,
        jenisKelaminSnapshot: siswa.jenisKelamin,
        tanggalMulai: localStartDate,
        tanggalSelesai: null,
        statusKeanggotaan: 'aktif',
        activeStudentAssignmentKey: `${assignmentId}::${siswa.id}`,
      };
      snapshot.payloadHash = computeCanonicalPayloadHash('studentSnapshots', snapshot);
      return snapshot;
    });

    return { assignment, snapshots };
  };

  const validateSelections = (): string | null => {
    if (!selectedKelasId) {
      return 'Silakan pilih kelas binaan terlebih dahulu.';
    }
    if (!tahunAjaran.trim()) {
      return 'Tahun ajaran wajib diisi.';
    }
    if (isCheckingActive) {
      return 'Sedang memeriksa status kelas binaan aktif untuk tahun ajaran ini. Silakan tunggu sebentar.';
    }
    if (isSameAsActiveClass) {
      return `Kelas ${resolvedNamaKelas} sudah menjadi kelas binaan aktif untuk Tahun Ajaran ${tahunAjaran.trim()}.`;
    }
    if (filteredSiswa.length === 0) {
      return 'Kelas yang dipilih tidak memiliki anggota siswa. Silakan pilih kelas lain atau tambahkan siswa pada Data Siswa.';
    }
    return null;
  };

  const handlePrimaryAction = async () => {
    setErrorMsg(null);
    const validationError = validateSelections();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    // Jika tahun ajaran ini sudah memiliki assignment aktif, arahkan ke langkah konfirmasi eksplisit terlebih dahulu
    if (activeAssignmentForYear) {
      setIsConfirmingReplace(true);
      return;
    }

    // Alur penetapan pertama untuk tahun ajaran ini
    setIsSaving(true);
    try {
      const { assignment, snapshots } = buildAssignmentAndSnapshots();
      await saveWaliKelasAssignmentWithSnapshots(assignment, snapshots);
      setIsSaving(false);
      setIsConfirmingReplace(false);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      setIsSaving(false);
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan penetapan kelas binaan.';
      setErrorMsg(message);
    }
  };

  const handleConfirmReplace = async () => {
    if (!activeAssignmentForYear) {
      setIsConfirmingReplace(false);
      return;
    }

    setErrorMsg(null);
    const validationError = validateSelections();
    if (validationError) {
      setErrorMsg(validationError);
      setIsConfirmingReplace(false);
      return;
    }

    if (activeAssignmentForYear.tahunAjaran.trim() !== tahunAjaran.trim()) {
      setErrorMsg('Tahun ajaran berubah saat konfirmasi. Silakan periksa kembali pilihan Anda.');
      setIsConfirmingReplace(false);
      return;
    }

    setIsSaving(true);
    try {
      const { assignment, snapshots } = buildAssignmentAndSnapshots();
      await archiveAndReplaceAssignment({
        oldAssignmentId: activeAssignmentForYear.id,
        newAssignment: assignment,
        newSnapshots: snapshots,
      });
      setIsSaving(false);
      setIsConfirmingReplace(false);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      setIsSaving(false);
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal mengarsipkan kelas lama dan mengganti kelas binaan.';
      setErrorMsg(message);
    }
  };

  const isReplacementMode = Boolean(activeAssignmentForYear && !isSameAsActiveClass);

  return (
    <dialog
      ref={dialogRef}
      onClose={handleRequestClose}
      onCancel={(e) => {
        e.preventDefault();
        handleRequestClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          handleRequestClose();
        }
      }}
      className="backdrop:bg-[rgba(15,23,42,0.25)] backdrop:backdrop-blur-[3px] bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-xl max-h-[90vh] p-0 m-auto overflow-hidden outline-none"
    >
      <div className="flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50 shrink-0">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-10 h-10 bg-violet-100 dark:bg-violet-900/50 rounded-xl flex items-center justify-center text-violet-600 dark:text-violet-400 shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold truncate">
                {isConfirmingReplace
                  ? 'Konfirmasi Penggantian Kelas Binaan'
                  : 'Penetapan Kelas Binaan Wali Kelas'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isConfirmingReplace
                  ? 'Periksa ringkasan pengarsipan kelas lama dan kelas pengganti'
                  : 'Pilih kelas dan tentukan tahun ajaran perwalian'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRequestClose}
            disabled={isSaving}
            aria-label="Tutup modal penetapan kelas binaan"
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg transition-colors shrink-0 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {errorMsg && (
            <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl flex items-start space-x-3 text-rose-700 dark:text-rose-300 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!isConfirmingReplace ? (
            <>
              {/* Info assignment aktif pada tahun ajaran yang sama */}
              {activeAssignmentForYear && (
                <div
                  className={`p-4 rounded-xl border flex items-start space-x-3 text-xs sm:text-sm ${
                    isSameAsActiveClass
                      ? 'bg-blue-50/80 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800/60 text-blue-800 dark:text-blue-200'
                      : 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200'
                  }`}
                >
                  {isSameAsActiveClass ? (
                    <Info className="w-5 h-5 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  )}
                  <div className="space-y-1 leading-relaxed">
                    {isSameAsActiveClass ? (
                      <>
                        <p className="font-bold">
                          Kelas {resolvedNamaKelas} sudah menjadi kelas binaan aktif untuk Tahun Ajaran {activeAssignmentForYear.tahunAjaran}.
                        </p>
                        <p className="text-xs opacity-90">
                          Tidak diperlukan penetapan ulang atau pengarsipan untuk kelas yang sama. Pilih kelas lain atau ubah tahun ajaran jika Anda ingin menetapkan kelas berbeda.
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-bold">
                          Tahun Ajaran {activeAssignmentForYear.tahunAjaran} sudah memiliki kelas binaan aktif: {activeAssignmentForYear.namaKelasSnapshot}
                        </p>
                        <p className="text-xs opacity-90">
                          {selectedKelasId
                            ? `Jika Anda melanjutkan ke kelas ${resolvedNamaKelas}, kelas lama (${activeAssignmentForYear.namaKelasSnapshot}) akan diarsipkan dan seluruh snapshot siswa, presensi, catatan, serta riwayat lama tetap terhubung dengan kelas lama.`
                            : 'Memilih kelas baru untuk tahun ajaran ini akan meminta konfirmasi untuk mengarsipkan kelas aktif lama. Seluruh snapshot, presensi, catatan, dan riwayat lama tetap terjaga.'}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* 1. Pilih Kelas */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  1. Pilih Kelas Binaan
                </label>
                <select
                  value={selectedKelasId}
                  onChange={(e) => {
                    setSelectedKelasId(e.target.value);
                    setIsConfirmingReplace(false);
                    setErrorMsg(null);
                  }}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-violet-500"
                >
                  <option value="">-- Pilih Kelas dari Data Kelas --</option>
                  {kelasList.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.namaKelas} {k.ruangan ? `(${k.ruangan})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Tahun Ajaran */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  2. Tahun Ajaran
                </label>
                <input
                  type="text"
                  value={tahunAjaran}
                  onChange={(e) => {
                    setTahunAjaran(e.target.value);
                    setIsConfirmingReplace(false);
                    setErrorMsg(null);
                  }}
                  placeholder="Contoh: 2025/2026"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
                {isCheckingActive && (
                  <p className="text-[11px] text-slate-400">
                    Memeriksa status kelas binaan pada tahun ajaran {tahunAjaran.trim()}...
                  </p>
                )}
              </div>

              {/* 3. Semester Konteks */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  3. Semester Konteks Kegiatan
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSemester('ganjil')}
                    className={`py-3 px-4 rounded-xl border text-sm font-semibold transition-all ${
                      semester === 'ganjil'
                        ? 'bg-violet-600 text-white border-violet-600 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Semester Ganjil
                  </button>
                  <button
                    type="button"
                    onClick={() => setSemester('genap')}
                    className={`py-3 px-4 rounded-xl border text-sm font-semibold transition-all ${
                      semester === 'genap'
                        ? 'bg-violet-600 text-white border-violet-600 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Semester Genap
                  </button>
                </div>
              </div>

              {/* 4. Pratinjau Snapshot Siswa */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    4. Pratinjau Anggota Kelas
                  </span>
                  <span className="text-xs font-semibold text-violet-600 dark:text-violet-400 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {filteredSiswa.length} Siswa Terdaftar
                  </span>
                </div>

                {selectedKelasId ? (
                  <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4 max-h-48 overflow-y-auto space-y-2">
                    {filteredSiswa.length > 0 ? (
                      filteredSiswa.map((s, idx) => (
                        <div
                          key={s.id || idx}
                          className="flex items-center justify-between text-xs py-1.5 border-b border-slate-200/60 dark:border-slate-700/40 last:border-0"
                        >
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {idx + 1}. {s.namaLengkap} ({s.nisn || s.nis || '-'})
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 font-mono">
                            {s.jenisKelamin}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-rose-500 italic text-center py-4">
                        Tidak ada siswa yang terdaftar pada kelas ini. Silakan tambahkan siswa di menu Data Siswa.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 rounded-xl text-center text-xs text-slate-400">
                    Pilih kelas di atas untuk melihat pratinjau daftar siswa.
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Langkah Konfirmasi Eksplisit Penggantian Kelas Binaan */
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-3">
                <div className="flex items-center space-x-2 text-amber-800 dark:text-amber-200 font-bold text-sm">
                  <RefreshCw className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Konfirmasi Pengarsipan & Penggantian Kelas</span>
                </div>

                <p className="text-xs sm:text-sm text-amber-900 dark:text-amber-100 leading-relaxed">
                  Anda akan mengganti kelas binaan untuk tahun ajaran ini. Kelas lama akan diarsipkan dan kelas baru akan menjadi kelas binaan aktif. Seluruh snapshot siswa, presensi, dan catatan pada kelas lama tetap dipertahankan sebagai riwayat.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-3 text-xs sm:text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Tahun Ajaran</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {tahunAjaran.trim()}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-700/60">
                  <div className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                      Kelas Lama (Diarsipkan)
                    </span>
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {activeAssignmentForYear?.namaKelasSnapshot}
                    </span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-violet-500 shrink-0" />
                  <div className="px-3 py-1.5 rounded-lg bg-violet-600 text-white">
                    <span className="block text-[10px] uppercase tracking-wider text-violet-100">
                      Kelas Baru (Aktif)
                    </span>
                    <span className="font-bold">{resolvedNamaKelas}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-700/60 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    Jumlah Snapshot Siswa Kelas Baru
                  </span>
                  <span className="font-semibold text-violet-600 dark:text-violet-400">
                    {filteredSiswa.length} Siswa (Tanggal Mulai: {getLocalDateString()})
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-3 bg-slate-50/70 dark:bg-slate-800/50 shrink-0">
          {!isConfirmingReplace ? (
            <>
              <button
                type="button"
                onClick={handleRequestClose}
                disabled={isSaving}
                className="px-5 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={
                  isSaving ||
                  isCheckingActive ||
                  isSameAsActiveClass ||
                  !selectedKelasId ||
                  !tahunAjaran.trim() ||
                  filteredSiswa.length === 0
                }
                onClick={handlePrimaryAction}
                className={`flex items-center space-x-2 px-6 py-2.5 text-white text-sm font-semibold rounded-xl shadow-md transition-all disabled:opacity-50 ${
                  isReplacementMode
                    ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20'
                    : 'bg-violet-600 hover:bg-violet-700 shadow-violet-600/20'
                }`}
              >
                {isSaving ? (
                  <span>Menyimpan...</span>
                ) : isReplacementMode ? (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    <span>Lanjutkan Penggantian Kelas</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Simpan Penetapan</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setIsConfirmingReplace(false);
                  setErrorMsg(null);
                }}
                className="px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-50"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleRequestClose}
                className="px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleConfirmReplace}
                className="flex items-center space-x-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl shadow-md shadow-amber-600/20 transition-all"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{isSaving ? 'Mengarsipkan & Mengganti...' : 'Ya, Arsipkan dan Ganti Kelas'}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
};

