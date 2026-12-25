/**
 * WALI KELAS ADD STUDENT MODAL — TEACHEERS
 * Modal penambahan siswa susulan dari master `siswaList` ke assignment aktif.
 * Selalu membuat snapshot baru dengan ID baru; menolak duplikasi aktif;
 * tidak mengaktifkan kembali snapshot historis yang sudah keluar.
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  UserPlus,
  Search,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Info,
} from 'lucide-react';
import { Siswa } from '../../types';
import {
  WaliKelasAssignment,
  WaliKelasStudentSnapshot,
} from '../../types/waliKelas';
import {
  addStudentSnapshotToAssignment,
  getLocalDateString,
  isValidCalendarDate,
} from '../../lib/waliKelasStorage';

interface WaliKelasAddStudentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (created: WaliKelasStudentSnapshot) => void;
  assignment: WaliKelasAssignment;
  existingSnapshots: WaliKelasStudentSnapshot[];
  masterSiswaList: Siswa[];
}

export const WaliKelasAddStudentModal: React.FC<WaliKelasAddStudentModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  assignment,
  existingSnapshots,
  masterSiswaList,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedSiswaId, setSelectedSiswaId] = useState<string>('');
  const [tanggalMulai, setTanggalMulai] = useState<string>(getLocalDateString());
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSearchTerm('');
      setSelectedSiswaId('');
      setTanggalMulai(getLocalDateString());
      setIsSaving(false);
      setErrorMsg(null);
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else {
      if (dialog.open) {
        dialog.close();
      }
    }
  }, [isOpen]);

  // Peta status siswa pada assignment saat ini
  const membershipLookup = useMemo(() => {
    const activeIds = new Set<string>();
    const inactiveHistoryIds = new Set<string>();

    for (const snap of existingSnapshots) {
      if (snap.deletedAt !== null) continue;
      if (snap.statusKeanggotaan === 'aktif') {
        activeIds.add(snap.siswaId);
      } else {
        inactiveHistoryIds.add(snap.siswaId);
      }
    }

    return { activeIds, inactiveHistoryIds };
  }, [existingSnapshots]);

  const filteredMasterSiswa = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return masterSiswaList.filter((s) => {
      if (!q) return true;
      return (
        s.namaLengkap.toLowerCase().includes(q) ||
        (s.nisn || '').toLowerCase().includes(q) ||
        (s.nis || '').toLowerCase().includes(q) ||
        (s.namaKelas || '').toLowerCase().includes(q)
      );
    });
  }, [masterSiswaList, searchTerm]);

  const selectedSiswa = useMemo(
    () => masterSiswaList.find((s) => s.id === selectedSiswaId) ?? null,
    [masterSiswaList, selectedSiswaId]
  );

  const handleRequestClose = () => {
    if (isSaving) return;
    onClose();
  };

  const handleSave = async () => {
    setErrorMsg(null);

    if (!selectedSiswa) {
      setErrorMsg('Silakan pilih peserta didik dari daftar master terlebih dahulu.');
      return;
    }

    if (membershipLookup.activeIds.has(selectedSiswa.id)) {
      setErrorMsg(
        `Siswa "${selectedSiswa.namaLengkap}" masih memiliki snapshot aktif pada kelas binaan ini.`
      );
      return;
    }

    if (!tanggalMulai || !isValidCalendarDate(tanggalMulai)) {
      setErrorMsg('Tanggal mulai keanggotaan wajib diisi dengan format kalender yang valid.');
      return;
    }

    setIsSaving(true);
    try {
      const created = await addStudentSnapshotToAssignment({
        assignmentId: assignment.id,
        siswa: selectedSiswa,
        tanggalMulai,
      });
      setIsSaving(false);
      onSuccess(created);
      onClose();
    } catch (err: unknown) {
      setIsSaving(false);
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal menambahkan siswa susulan ke kelas binaan.';
      setErrorMsg(message);
    }
  };

  const hadPreviousMembership =
    selectedSiswa !== null &&
    membershipLookup.inactiveHistoryIds.has(selectedSiswa.id) &&
    !membershipLookup.activeIds.has(selectedSiswa.id);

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
      className="backdrop:bg-[rgba(15,23,42,0.25)] backdrop:backdrop-blur-[3px] bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl p-0 m-auto outline-none"
    >
      <div className="flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50 shrink-0">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-10 h-10 bg-violet-100 dark:bg-violet-900/50 rounded-xl flex items-center justify-center text-violet-600 dark:text-violet-400 shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold truncate">
                Tambah Anak Wali (Susulan)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Kelas {assignment.namaKelasSnapshot} • Tahun Ajaran {assignment.tahunAjaran}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRequestClose}
            disabled={isSaving}
            aria-label="Tutup modal tambah anak wali"
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg transition-colors shrink-0 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {errorMsg && (
            <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl flex items-start space-x-3 text-rose-700 dark:text-rose-300 text-xs sm:text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 1. Cari dan pilih siswa dari master */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              1. Pilih Siswa dari Master Data Siswa
            </label>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari nama siswa, NISN, NIS, atau kelas asal..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <div className="max-h-56 overflow-y-auto border border-slate-200 dark:border-slate-700/60 rounded-xl divide-y divide-slate-200/70 dark:divide-slate-700/50 bg-slate-50/40 dark:bg-slate-800/30">
              {masterSiswaList.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Belum ada data master siswa pada menu Data Siswa.
                </div>
              ) : filteredMasterSiswa.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Tidak ada siswa master yang cocok dengan pencarian &ldquo;{searchTerm}&rdquo;.
                </div>
              ) : (
                filteredMasterSiswa.map((siswa) => {
                  const isAlreadyActive = membershipLookup.activeIds.has(siswa.id);
                  const isFormerMember =
                    !isAlreadyActive && membershipLookup.inactiveHistoryIds.has(siswa.id);
                  const isSelected = selectedSiswaId === siswa.id;

                  return (
                    <button
                      key={siswa.id}
                      type="button"
                      disabled={isAlreadyActive}
                      onClick={() => {
                        setSelectedSiswaId(siswa.id);
                        setErrorMsg(null);
                      }}
                      className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                        isAlreadyActive
                          ? 'opacity-55 cursor-not-allowed bg-slate-100/70 dark:bg-slate-800/60'
                          : isSelected
                          ? 'bg-violet-50 dark:bg-violet-950/40'
                          : 'hover:bg-slate-100/60 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {siswa.namaLengkap}
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium">
                            {siswa.namaKelas || 'Tanpa Kelas'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                          NIS: {siswa.nis || '-'} • NISN: {siswa.nisn || '-'} • {siswa.jenisKelamin}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        {isAlreadyActive ? (
                          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Sudah Aktif
                          </span>
                        ) : isFormerMember ? (
                          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            Pernah Keluar
                          </span>
                        ) : isSelected ? (
                          <CheckCircle2 className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                        ) : (
                          <span className="text-xs font-semibold text-violet-600 dark:text-violet-400">
                            Pilih
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* 2. Pratinjau Identitas Siswa & Peringatan Snapshot Baru */}
          {selectedSiswa && (
            <div className="p-4 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800/60 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                2. Pratinjau Identitas Snapshot yang Akan Dibuat
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Nama Lengkap:</span>{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {selectedSiswa.namaLengkap}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Jenis Kelamin:</span>{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {selectedSiswa.jenisKelamin === 'L' ? 'Laki-laki (L)' : 'Perempuan (P)'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">NIS:</span>{' '}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {selectedSiswa.nis || '-'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">NISN:</span>{' '}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {selectedSiswa.nisn || '-'}
                  </strong>
                </div>
              </div>

              {hadPreviousMembership && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-start space-x-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <span>
                    Siswa ini sebelumnya pernah berstatus nonaktif di kelas binaan ini. Penambahan ini akan membuat <strong>snapshot keanggotaan baru dengan ID baru</strong> tanpa mengubah atau mengaktifkan kembali catatan riwayat lamanya.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* 3. Tanggal Mulai Keanggotaan */}
          <div className="space-y-2 pt-1">
            <label
              htmlFor="wk-add-student-start-date"
              className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>3. Tanggal Mulai Keanggotaan (Inklusif)</span>
            </label>
            <input
              id="wk-add-student-start-date"
              type="date"
              value={tanggalMulai}
              onChange={(e) => {
                setTanggalMulai(e.target.value);
                setErrorMsg(null);
              }}
              className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end space-x-3 bg-slate-50/70 dark:bg-slate-800/50 shrink-0">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleRequestClose}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isSaving || !selectedSiswa}
            onClick={handleSave}
            className="inline-flex items-center space-x-2 px-5 py-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-md shadow-violet-600/20 transition-all"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isSaving ? 'Menyimpan...' : 'Tambahkan ke Kelas Binaan'}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
};
