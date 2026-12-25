/**
 * WALI KELAS STUDENT DETAIL MODAL — TEACHEERS
 * Menampilkan detail identitas historis snapshot siswa, status keanggotaan,
 * serta status ketersediaan dan perbandingan terhadap data master.
 */

import React, { useEffect, useRef } from 'react';
import {
  X,
  User,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  UserCog,
  ShieldAlert,
} from 'lucide-react';
import {
  WaliKelasAssignment,
  WaliKelasMembershipStatus,
  WaliKelasStudentSnapshot,
} from '../../types/waliKelas';
import { SnapshotMasterDiffResult } from '../../lib/waliKelasStorage';

interface WaliKelasStudentDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  snapshot: WaliKelasStudentSnapshot | null;
  diffResult: SnapshotMasterDiffResult | null;
  assignment: WaliKelasAssignment;
  isReadOnly?: boolean;
  onOpenMembershipModal?: (snapshot: WaliKelasStudentSnapshot) => void;
  onOpenSyncMasterModal?: (snapshot: WaliKelasStudentSnapshot) => void;
}

const STATUS_BADGE_MAP: Record<
  WaliKelasMembershipStatus,
  { label: string; className: string }
> = {
  aktif: {
    label: 'Aktif',
    className:
      'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
  },
  mutasi_keluar: {
    label: 'Mutasi Keluar',
    className:
      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
  },
  lulus: {
    label: 'Lulus',
    className:
      'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800/60',
  },
  selesai: {
    label: 'Selesai',
    className:
      'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700',
  },
};

export const WaliKelasStudentDetailModal: React.FC<WaliKelasStudentDetailModalProps> = ({
  isOpen,
  onClose,
  snapshot,
  diffResult,
  assignment,
  isReadOnly = false,
  onOpenMembershipModal,
  onOpenSyncMasterModal,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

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

  const statusMeta = snapshot ? STATUS_BADGE_MAP[snapshot.statusKeanggotaan] : null;

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      className="backdrop:bg-[rgba(15,23,42,0.25)] backdrop:backdrop-blur-[3px] bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl p-0 m-auto outline-none"
    >
      {snapshot && statusMeta && (
        <div className="flex flex-col max-h-[90vh]">
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50 shrink-0">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="w-10 h-10 bg-violet-100 dark:bg-violet-900/50 rounded-xl flex items-center justify-center text-violet-600 dark:text-violet-400 shrink-0">
                <User className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold truncate">
                  Detail Data Anak Wali
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Kelas {assignment.namaKelasSnapshot} • Tahun Ajaran {assignment.tahunAjaran}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal detail"
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 overflow-y-auto space-y-6 flex-1">
            {/* Identitas Historis Snapshot */}
            <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                    Identitas Snapshot Historis
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {snapshot.namaLengkapSnapshot}
                  </h3>
                </div>
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${statusMeta.className}`}
                >
                  {statusMeta.label}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200/70 dark:border-slate-700/50 text-sm">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">NIS</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5 font-mono">
                    {snapshot.nisSnapshot || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">NISN</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5 font-mono">
                    {snapshot.nisnSnapshot || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Jenis Kelamin</p>
                  <p className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {snapshot.jenisKelaminSnapshot === 'L' ? 'Laki-laki (L)' : 'Perempuan (P)'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">ID Snapshot</p>
                  <p className="font-medium text-slate-600 dark:text-slate-300 mt-0.5 text-xs font-mono truncate">
                    {snapshot.id}
                  </p>
                </div>
              </div>
            </div>

            {/* Periode Keanggotaan */}
            <div className="bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl p-5 space-y-3">
              <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Calendar className="w-4 h-4 text-violet-500" />
                <span>Periode Keanggotaan Kelas Binaan</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tanggal Mulai (Inklusif)
                  </p>
                  <p className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {snapshot.tanggalMulai}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tanggal Selesai (Inklusif)
                  </p>
                  <p className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {snapshot.tanggalSelesai ?? 'Masih aktif (Belum berakhir)'}
                  </p>
                </div>
              </div>

              {snapshot.statusKeanggotaan !== 'aktif' && (
                <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800 rounded-lg p-3 border border-slate-200/70 dark:border-slate-700/60">
                  Siswa berstatus historis <strong>{statusMeta.label}</strong> tetap tercatat dalam arsip keanggotaan serta mempertahankan riwayat presensi dan catatan hingga tanggal {snapshot.tanggalSelesai || '-'}.
                </p>
              )}
            </div>

            {/* Status Keterhubungan dengan Data Master */}
            <div className="rounded-xl border p-5 space-y-3 bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/60">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Status Ketersediaan Data Master
              </h4>

              {!diffResult || diffResult.status === 'master_missing' ? (
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 flex items-start space-x-3 text-rose-800 dark:text-rose-200">
                  <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                  <div className="text-xs space-y-1">
                    <p className="font-bold">Data Master Tidak Ditemukan</p>
                    <p className="leading-relaxed">
                      Siswa rujukan (ID: <span className="font-mono">{snapshot.siswaId}</span>) sudah dihapus atau tidak ada lagi pada modul Data Siswa. Identitas historis snapshot tetap dipertahankan secara aman.
                    </p>
                  </div>
                </div>
              ) : diffResult.status === 'synced' ? (
                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex items-start space-x-3 text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                  <div className="text-xs space-y-1">
                    <p className="font-bold">Data Master Tersedia &amp; Sinkron</p>
                    <p className="leading-relaxed">
                      Keempat field identitas snapshot (Nama Lengkap, NISN, NIS, Jenis Kelamin) sesuai dengan data master di Data Siswa.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start space-x-3 text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <div className="text-xs space-y-1">
                      <p className="font-bold">
                        Ditemukan {diffResult.diffs.length} Perbedaan dengan Data Master
                      </p>
                      <p className="leading-relaxed">
                        Data master di modul Data Siswa telah berubah, sedangkan snapshot historis tidak berubah otomatis. Anda dapat meninjau dan menyetujui pembaruan secara eksplisit.
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-xl">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 uppercase font-bold">
                        <tr>
                          <th className="px-3 py-2">Field</th>
                          <th className="px-3 py-2">Snapshot Tersimpan</th>
                          <th className="px-3 py-2">Data Master Saat Ini</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60">
                        {diffResult.diffs.map((d) => (
                          <tr key={d.field}>
                            <td className="px-3 py-2 font-semibold">{d.label}</td>
                            <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                              {d.snapshotValue || '-'}
                            </td>
                            <td className="px-3 py-2 font-semibold text-violet-700 dark:text-violet-300">
                              {d.masterValue || '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/50 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              {!isReadOnly && onOpenMembershipModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMembershipModal(snapshot);
                  }}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <UserCog className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                  <span>Ubah Status Keanggotaan</span>
                </button>
              )}

              {!isReadOnly && diffResult?.status === 'diff' && onOpenSyncMasterModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSyncMasterModal(snapshot);
                  }}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-amber-600 hover:bg-amber-700 text-white shadow-sm transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Sinkronkan dari Master</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white rounded-xl transition-colors ml-auto"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
};
