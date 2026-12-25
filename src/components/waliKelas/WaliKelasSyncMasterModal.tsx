/**
 * WALI KELAS SYNC MASTER MODAL — TEACHEERS
 * Memeriksa dan menampilkan perbedaan antara snapshot siswa dan master `Siswa`
 * menggunakan `detectSnapshotMasterDiff()`, serta mengeksekusi pembaruan eksplisit
 * melalui `syncStudentSnapshotWithMaster()` setelah konfirmasi pengguna.
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  AlertTriangle,
} from 'lucide-react';
import { Siswa } from '../../types';
import { WaliKelasStudentSnapshot } from '../../types/waliKelas';
import {
  detectSnapshotMasterDiff,
  SnapshotMasterSyncField,
  syncStudentSnapshotWithMaster,
} from '../../lib/waliKelasStorage';

interface WaliKelasSyncMasterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updated: WaliKelasStudentSnapshot) => void;
  snapshot: WaliKelasStudentSnapshot | null;
  masterSiswaList: Siswa[];
}

export const WaliKelasSyncMasterModal: React.FC<WaliKelasSyncMasterModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  snapshot,
  masterSiswaList,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [selectedFields, setSelectedFields] = useState<SnapshotMasterSyncField[]>([]);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const diffResult = useMemo(() => {
    if (!snapshot) return null;
    return detectSnapshotMasterDiff([snapshot], masterSiswaList)[0] ?? null;
  }, [snapshot, masterSiswaList]);

  useEffect(() => {
    if (isOpen && diffResult) {
      setSelectedFields(diffResult.diffs.map((d) => d.field));
      setIsSaving(false);
      setErrorMsg(null);
    }
  }, [isOpen, diffResult]);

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

  const toggleField = (field: SnapshotMasterSyncField) => {
    setErrorMsg(null);
    setSelectedFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
    );
  };

  const handleConfirmSync = async () => {
    if (!snapshot || !diffResult || diffResult.status !== 'diff') return;

    if (selectedFields.length === 0) {
      setErrorMsg('Pilih minimal satu field perbedaan yang ingin disinkronkan.');
      return;
    }

    setErrorMsg(null);
    setIsSaving(true);
    try {
      const updated = await syncStudentSnapshotWithMaster({
        snapshotId: snapshot.id,
        masterSiswaList,
        approvedFields: selectedFields,
      });
      setIsSaving(false);
      onSuccess(updated);
      onClose();
    } catch (err: unknown) {
      setIsSaving(false);
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal menyinkronkan identitas snapshot dengan master.';
      setErrorMsg(message);
    }
  };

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
      {snapshot && diffResult && (
        <div className="flex flex-col max-h-[90vh]">
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50 shrink-0">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="w-10 h-10 bg-violet-100 dark:bg-violet-900/50 rounded-xl flex items-center justify-center text-violet-600 dark:text-violet-400 shrink-0">
                <RefreshCw className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold truncate">
                  Sinkronisasi Identitas Snapshot dengan Master
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {snapshot.namaLengkapSnapshot} (ID Master: {snapshot.siswaId})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRequestClose}
              disabled={isSaving}
              aria-label="Tutup modal sinkronisasi master"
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

            {diffResult.status === 'master_missing' && (
              <div className="p-5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 flex items-start space-x-3 text-rose-800 dark:text-rose-200">
                <ShieldAlert className="w-6 h-6 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <div className="space-y-1.5 text-xs sm:text-sm">
                  <p className="font-bold">Data Master Siswa Tidak Ditemukan (master_missing)</p>
                  <p className="leading-relaxed">
                    Record siswa dengan ID <code className="font-mono">{snapshot.siswaId}</code> sudah tidak tersedia di modul Data Siswa. Pembaruan identitas tidak dapat dilakukan dan identitas historis snapshot akan tetap dipertahankan sebagaimana adanya.
                  </p>
                </div>
              </div>
            )}

            {diffResult.status === 'synced' && (
              <div className="p-5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex items-start space-x-3 text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="w-6 h-6 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                <div className="space-y-1.5 text-xs sm:text-sm">
                  <p className="font-bold">Identitas Snapshot Sudah Sinkron (synced)</p>
                  <p className="leading-relaxed">
                    Tidak ada perbedaan antara identitas snapshot dan data master saat ini. Tidak ada operasi sinkronisasi baru yang perlu dijalankan.
                  </p>
                </div>
              </div>
            )}

            {diffResult.status === 'diff' && (
              <>
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start space-x-3 text-amber-900 dark:text-amber-200 text-xs">
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <p className="leading-relaxed">
                    Ditemukan perbedaan antara data snapshot tersimpan dan data master di Data Siswa. Pilih field yang ingin diperbarui ke snapshot. <strong>ID siswa, tanggal mulai/selesai, dan status keanggotaan tidak akan berubah.</strong>
                  </p>
                </div>

                <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-xl">
                  <table className="w-full text-xs sm:text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 text-xs uppercase font-bold">
                      <tr>
                        <th className="px-4 py-3 w-10">Pilih</th>
                        <th className="px-4 py-3">Field Identitas</th>
                        <th className="px-4 py-3">Nilai Snapshot Saat Ini</th>
                        <th className="px-4 py-3">Nilai Data Master</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60">
                      {diffResult.diffs.map((diff) => {
                        const checked = selectedFields.includes(diff.field);
                        return (
                          <tr
                            key={diff.field}
                            onClick={() => toggleField(diff.field)}
                            className={`cursor-pointer transition-colors ${
                              checked
                                ? 'bg-violet-50/40 dark:bg-violet-950/20'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <td className="px-4 py-3">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleField(diff.field)}
                                onClick={(e) => e.stopPropagation()}
                                aria-label={`Pilih sinkronisasi field ${diff.label}`}
                                className="w-4 h-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                              />
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-100">
                              {diff.label}
                            </td>
                            <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                              {diff.snapshotValue || <span className="italic text-slate-400">(kosong)</span>}
                            </td>
                            <td className="px-4 py-3 font-semibold text-violet-700 dark:text-violet-300">
                              {diff.masterValue || <span className="italic text-slate-400">(kosong)</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end space-x-3 bg-slate-50/70 dark:bg-slate-800/50 shrink-0">
            <button
              type="button"
              disabled={isSaving}
              onClick={handleRequestClose}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-50"
            >
              {diffResult.status === 'diff' ? 'Batal' : 'Tutup'}
            </button>

            {diffResult.status === 'diff' && (
              <button
                type="button"
                disabled={isSaving || selectedFields.length === 0}
                onClick={handleConfirmSync}
                className="inline-flex items-center space-x-2 px-5 py-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-md shadow-violet-600/20 transition-all"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isSaving ? 'Menyimpan...' : 'Perbarui Snapshot Terpilih'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
};
