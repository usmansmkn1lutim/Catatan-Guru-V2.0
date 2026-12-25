/**
 * WALI KELAS MEMBERSHIP MODAL — TEACHEERS
 * Modal perubahan & koreksi status keanggotaan siswa (aktif, mutasi_keluar, lulus, selesai)
 * dengan validasi tanggal inklusif, langkah konfirmasi eksplisit, dan penanganan collision.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  UserCog,
  AlertCircle,
  CheckCircle2,
  Calendar,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import {
  WaliKelasMembershipStatus,
  WaliKelasStudentSnapshot,
} from '../../types/waliKelas';
import {
  getLocalDateString,
  isValidCalendarDate,
  updateStudentMembershipStatus,
} from '../../lib/waliKelasStorage';

interface WaliKelasMembershipModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updated: WaliKelasStudentSnapshot) => void;
  snapshot: WaliKelasStudentSnapshot | null;
}

const STATUS_OPTIONS: Array<{
  value: WaliKelasMembershipStatus;
  label: string;
  description: string;
}> = [
  {
    value: 'aktif',
    label: 'Aktif',
    description:
      'Anggota kelas aktif. Tanggal selesai akan dikosongkan (null) dan keanggotaan dipulihkan jika tidak bentrok.',
  },
  {
    value: 'mutasi_keluar',
    label: 'Mutasi Keluar',
    description:
      'Siswa pindah keluar kelas/sekolah. Riwayat presensi dan catatan tetap terjaga hingga tanggal selesai.',
  },
  {
    value: 'lulus',
    label: 'Lulus',
    description:
      'Siswa telah menyelesaikan jenjang pendidikan/lulus pada tanggal efektif selesai.',
  },
  {
    value: 'selesai',
    label: 'Selesai',
    description:
      'Keanggotaan perwalian berakhir karena alasan administratif lain pada tanggal selesai.',
  },
];

export const WaliKelasMembershipModal: React.FC<WaliKelasMembershipModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  snapshot,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [selectedStatus, setSelectedStatus] =
    useState<WaliKelasMembershipStatus>('aktif');
  const [tanggalSelesai, setTanggalSelesai] = useState<string>(getLocalDateString());
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && snapshot) {
      setSelectedStatus(snapshot.statusKeanggotaan);
      setTanggalSelesai(snapshot.tanggalSelesai ?? getLocalDateString());
      setIsConfirming(false);
      setIsSaving(false);
      setErrorMsg(null);
    }
  }, [isOpen, snapshot]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && snapshot) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else {
      if (dialog.open) {
        dialog.close();
      }
    }
  }, [isOpen, snapshot]);

  const handleRequestClose = () => {
    if (isSaving) return;
    onClose();
  };

  const validateBeforeConfirm = (): string | null => {
    if (!snapshot) return 'Snapshot siswa tidak ditemukan.';

    if (selectedStatus !== 'aktif') {
      if (!tanggalSelesai || !isValidCalendarDate(tanggalSelesai)) {
        return 'Tanggal selesai keanggotaan wajib diisi dengan tanggal kalender yang valid.';
      }
      if (tanggalSelesai < snapshot.tanggalMulai) {
        return `Tanggal selesai (${tanggalSelesai}) tidak boleh lebih awal dari tanggal mulai keanggotaan (${snapshot.tanggalMulai}).`;
      }
    }

    return null;
  };

  const handleContinueConfirm = () => {
    const validationError = validateBeforeConfirm();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }
    setErrorMsg(null);
    setIsConfirming(true);
  };

  const handleSubmit = async () => {
    if (!snapshot) return;

    const validationError = validateBeforeConfirm();
    if (validationError) {
      setErrorMsg(validationError);
      setIsConfirming(false);
      return;
    }

    setErrorMsg(null);
    setIsSaving(true);
    try {
      const updated = await updateStudentMembershipStatus({
        snapshotId: snapshot.id,
        statusKeanggotaan: selectedStatus,
        tanggalSelesai: selectedStatus === 'aktif' ? null : tanggalSelesai,
      });
      setIsSaving(false);
      onSuccess(updated);
      onClose();
    } catch (err: unknown) {
      setIsSaving(false);
      setIsConfirming(false);
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal memperbarui status keanggotaan siswa.';
      setErrorMsg(message);
    }
  };

  const currentStatusLabel =
    STATUS_OPTIONS.find((opt) => opt.value === snapshot?.statusKeanggotaan)?.label ??
    snapshot?.statusKeanggotaan;
  const targetStatusLabel =
    STATUS_OPTIONS.find((opt) => opt.value === selectedStatus)?.label ??
    selectedStatus;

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
      className="backdrop:bg-[rgba(15,23,42,0.25)] backdrop:backdrop-blur-[3px] bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-hidden shadow-2xl p-0 m-auto outline-none"
    >
      {snapshot && (
        <div className="flex flex-col max-h-[90vh]">
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50 shrink-0">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="w-10 h-10 bg-violet-100 dark:bg-violet-900/50 rounded-xl flex items-center justify-center text-violet-600 dark:text-violet-400 shrink-0">
                <UserCog className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold truncate">
                  Ubah Status Keanggotaan Siswa
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {snapshot.namaLengkapSnapshot} ({snapshot.nisnSnapshot || snapshot.nisSnapshot || '-'})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRequestClose}
              disabled={isSaving}
              aria-label="Tutup modal status keanggotaan"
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

            {/* Info Snapshot */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Tanggal Mulai Keanggotaan:</span>{' '}
                <strong className="text-slate-800 dark:text-slate-100">
                  {snapshot.tanggalMulai}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">Status Saat Ini:</span>{' '}
                <strong className="text-violet-700 dark:text-violet-300">
                  {currentStatusLabel}
                </strong>
              </div>
            </div>

            {!isConfirming ? (
              <>
                {/* Pilihan Status */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    1. Pilih Status Keanggotaan
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {STATUS_OPTIONS.map((opt) => {
                      const isSelected = selectedStatus === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setSelectedStatus(opt.value);
                            setErrorMsg(null);
                          }}
                          className={`text-left p-3.5 rounded-xl border transition-all ${
                            isSelected
                              ? 'border-violet-600 bg-violet-50/70 dark:bg-violet-950/40 ring-2 ring-violet-500/20'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`text-sm font-bold ${
                                isSelected
                                  ? 'text-violet-700 dark:text-violet-300'
                                  : 'text-slate-800 dark:text-slate-100'
                              }`}
                            >
                              {opt.label}
                            </span>
                            {isSelected && (
                              <CheckCircle2 className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                            {opt.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tanggal Selesai */}
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <label
                    htmlFor="wk-membership-end-date"
                    className="flex items-center space-x-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>2. Tanggal Efektif Selesai (Inklusif)</span>
                  </label>

                  {selectedStatus === 'aktif' ? (
                    <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-200 leading-relaxed">
                      Status <strong>Aktif</strong> menetapkan tanggal selesai ke{' '}
                      <code className="font-mono font-semibold">null</code> dan memulihkan key keanggotaan aktif. Jika siswa sudah memiliki snapshot aktif lain di kelas binaan ini, transaksi akan dibatalkan otomatis.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <input
                        id="wk-membership-end-date"
                        type="date"
                        value={tanggalSelesai}
                        min={snapshot.tanggalMulai}
                        onChange={(e) => {
                          setTanggalSelesai(e.target.value);
                          setErrorMsg(null);
                        }}
                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Tanggal selesai bersifat inklusif (hari terakhir siswa masih terhitung anggota). Tanggal retrospektif diperbolehkan selama tidak lebih awal dari {snapshot.tanggalMulai}.
                      </p>
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* Langkah Konfirmasi Eksplisit */
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800/60 space-y-3">
                  <div className="flex items-center space-x-2 text-violet-800 dark:text-violet-200 font-bold text-sm">
                    <ShieldCheck className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                    <span>Konfirmasi Perubahan Status Keanggotaan</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold">
                      {currentStatusLabel}
                    </span>
                    <ArrowRight className="w-4 h-4 text-violet-500" />
                    <span className="px-2.5 py-1 rounded-lg bg-violet-600 text-white font-semibold">
                      {targetStatusLabel}
                    </span>
                  </div>

                  <div className="text-xs text-slate-700 dark:text-slate-300 space-y-1">
                    <p>
                      <strong>Nama Siswa:</strong> {snapshot.namaLengkapSnapshot}
                    </p>
                    <p>
                      <strong>Tanggal Mulai:</strong> {snapshot.tanggalMulai}
                    </p>
                    <p>
                      <strong>Tanggal Selesai:</strong>{' '}
                      {selectedStatus === 'aktif'
                        ? 'null (Aktif tanpa tanggal berakhir)'
                        : tanggalSelesai}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Riwayat presensi harian dan catatan wali kelas milik siswa ini tidak akan dihapus atau diubah. Perubahan akan disimpan atomik ke penyimpanan lokal beserta antrean sinkronisasi.
                </p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end space-x-3 bg-slate-50/70 dark:bg-slate-800/50 shrink-0">
            {!isConfirming ? (
              <>
                <button
                  type="button"
                  onClick={handleRequestClose}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleContinueConfirm}
                  className="inline-flex items-center space-x-2 px-5 py-2 bg-violet-600 hover:bg-violet-700 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-md shadow-violet-600/20 transition-all"
                >
                  <span>Lanjutkan ke Konfirmasi</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsConfirming(false)}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-50"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSubmit}
                  className="inline-flex items-center space-x-2 px-5 py-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-md shadow-violet-600/20 transition-all"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isSaving ? 'Menyimpan...' : 'Konfirmasi & Simpan'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
};
