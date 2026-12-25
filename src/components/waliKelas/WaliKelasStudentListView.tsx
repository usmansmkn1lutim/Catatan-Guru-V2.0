/**
 * WALI KELAS STUDENT LIST VIEW — TEACHEERS
 * Halaman Data Anak Wali: menampilkan daftar snapshot peserta didik pada assignment,
 * status keanggotaan historis maupun aktif, deteksi perbedaan data master,
 * serta aksi Detail, Ubah Status Keanggotaan, Tambah Siswa Susulan, dan Sinkronisasi Master.
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Eye,
  UserCog,
  RefreshCw,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { Siswa } from '../../types';
import {
  WaliKelasAssignment,
  WaliKelasMembershipStatus,
  WaliKelasStudentSnapshot,
} from '../../types/waliKelas';
import {
  detectSnapshotMasterDiff,
  getActiveStudentCount,
  getLocalDateString,
  getStudentSnapshotsForAssignment,
  isStudentActiveOnDate,
  SnapshotMasterDiffResult,
} from '../../lib/waliKelasStorage';
import { WaliKelasStudentDetailModal } from './WaliKelasStudentDetailModal';
import { WaliKelasMembershipModal } from './WaliKelasMembershipModal';
import { WaliKelasAddStudentModal } from './WaliKelasAddStudentModal';
import { WaliKelasSyncMasterModal } from './WaliKelasSyncMasterModal';

interface WaliKelasStudentListViewProps {
  assignment: WaliKelasAssignment;
  siswaList: Siswa[];
  showToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
  onDataChanged?: () => void;
}

type StudentFilterTab = 'semua' | 'aktif' | 'nonaktif' | 'diff_master';

const STATUS_BADGE: Record<
  WaliKelasMembershipStatus,
  { label: string; className: string }
> = {
  aktif: {
    label: 'Aktif',
    className:
      'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  mutasi_keluar: {
    label: 'Mutasi Keluar',
    className:
      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  lulus: {
    label: 'Lulus',
    className:
      'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  },
  selesai: {
    label: 'Selesai',
    className:
      'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
  },
};

export const WaliKelasStudentListView: React.FC<WaliKelasStudentListViewProps> = ({
  assignment,
  siswaList,
  showToast,
  onDataChanged,
}) => {
  const [snapshots, setSnapshots] = useState<WaliKelasStudentSnapshot[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [activeFilter, setActiveFilter] = useState<StudentFilterTab>('semua');

  // Modal state
  const [detailTarget, setDetailTarget] = useState<WaliKelasStudentSnapshot | null>(null);
  const [membershipTarget, setMembershipTarget] =
    useState<WaliKelasStudentSnapshot | null>(null);
  const [syncMasterTarget, setSyncMasterTarget] =
    useState<WaliKelasStudentSnapshot | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);

  const todayStr = getLocalDateString();
  const isReadOnly = assignment.status !== 'aktif' || assignment.deletedAt !== null;

  const loadSnapshots = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await getStudentSnapshotsForAssignment(assignment.id);
      const sorted = [...data].sort((a, b) => {
        const aAktif = isStudentActiveOnDate(a, todayStr) ? 0 : 1;
        const bAktif = isStudentActiveOnDate(b, todayStr) ? 0 : 1;
        if (aAktif !== bAktif) return aAktif - bAktif;
        return a.namaLengkapSnapshot.localeCompare(b.namaLengkapSnapshot, 'id');
      });
      setSnapshots(sorted);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Gagal memuat data snapshot anak wali dari penyimpanan lokal.';
      setLoadError(message);
    } finally {
      setIsLoading(false);
    }
  }, [assignment.id, todayStr]);

  useEffect(() => {
    loadSnapshots();
  }, [loadSnapshots]);

  // Deteksi perbedaan snapshot vs master (pure, tidak mengubah snapshot)
  const diffMap = useMemo(() => {
    const results = detectSnapshotMasterDiff(snapshots, siswaList);
    const map = new Map<string, SnapshotMasterDiffResult>();
    for (const item of results) {
      map.set(item.snapshotId, item);
    }
    return map;
  }, [snapshots, siswaList]);

  // Ringkasan statistik berbasis tanggal efektif
  const stats = useMemo(() => {
    const activeEffectiveCount = getActiveStudentCount(snapshots, todayStr);
    const inactiveCount = snapshots.filter(
      (s) => s.statusKeanggotaan !== 'aktif'
    ).length;
    let diffCount = 0;
    let masterMissingCount = 0;

    for (const snap of snapshots) {
      const d = diffMap.get(snap.id);
      if (d?.status === 'diff') diffCount++;
      if (d?.status === 'master_missing') masterMissingCount++;
    }

    return {
      totalSnapshots: snapshots.length,
      activeEffectiveCount,
      inactiveCount,
      diffCount,
      masterMissingCount,
    };
  }, [snapshots, diffMap, todayStr]);

  const filteredSnapshots = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return snapshots.filter((snap) => {
      const matchSearch =
        !q ||
        snap.namaLengkapSnapshot.toLowerCase().includes(q) ||
        (snap.nisnSnapshot || '').toLowerCase().includes(q) ||
        (snap.nisSnapshot || '').toLowerCase().includes(q);

      if (!matchSearch) return false;

      if (activeFilter === 'aktif') {
        return isStudentActiveOnDate(snap, todayStr);
      }
      if (activeFilter === 'nonaktif') {
        return snap.statusKeanggotaan !== 'aktif';
      }
      if (activeFilter === 'diff_master') {
        const d = diffMap.get(snap.id);
        return d?.status === 'diff' || d?.status === 'master_missing';
      }

      return true;
    });
  }, [snapshots, searchTerm, activeFilter, todayStr, diffMap]);

  const handleMutationSuccess = async (message: string) => {
    await loadSnapshots();
    if (onDataChanged) onDataChanged();
    if (showToast) showToast(message, 'success');
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12 bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-2xl shadow-sm">
        <p className="text-sm text-slate-500 animate-pulse">
          Memuat daftar anak wali...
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
            Gagal Memuat Data Anak Wali
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{loadError}</p>
        </div>
        <button
          type="button"
          onClick={loadSnapshots}
          className="px-4 py-2 text-xs font-semibold bg-violet-600 hover:bg-violet-700 text-white rounded-xl transition-colors"
        >
          Muat Ulang
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Banner Mode Arsip (jika assignment bukan aktif) */}
      {isReadOnly && (
        <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center space-x-3 text-slate-700 dark:text-slate-300 text-xs sm:text-sm">
          <Lock className="w-5 h-5 shrink-0 text-slate-500" />
          <span>
            Anda sedang melihat data historis kelas binaan berstatus <strong>Arsip</strong>. Penambahan siswa, perubahan status, dan sinkronisasi master dinonaktifkan pada mode arsip.
          </span>
        </div>
      )}

      {/* Header & Ringkasan */}
      <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-3.5">
            <div className="w-11 h-11 rounded-xl bg-violet-100 dark:bg-violet-900/50 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Data Anak Wali — Kelas {assignment.namaKelasSnapshot}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                <strong>{stats.activeEffectiveCount}</strong> siswa aktif per {todayStr} •{' '}
                {stats.totalSnapshots} total snapshot tercatat ({stats.inactiveCount} nonaktif/historis)
              </p>
            </div>
          </div>

          {!isReadOnly && (
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center justify-center space-x-2 px-4 py-2.5 bg-violet-600 hover:bg-violet-700 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-md shadow-violet-600/20 transition-all shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>Tambah Anak Wali</span>
            </button>
          )}
        </div>

        {/* Notifikasi Perbedaan / Master Hilang */}
        {(stats.diffCount > 0 || stats.masterMissingCount > 0) && (
          <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-start sm:items-center space-x-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5 sm:mt-0" />
              <span>
                {stats.diffCount > 0 && (
                  <>
                    <strong>{stats.diffCount}</strong> siswa memiliki perbedaan identitas terhadap data master.{' '}
                  </>
                )}
                {stats.masterMissingCount > 0 && (
                  <>
                    <strong>{stats.masterMissingCount}</strong> data master tidak ditemukan (identitas snapshot historis tetap aman).
                  </>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveFilter('diff_master')}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs shrink-0 self-start sm:self-auto transition-colors"
            >
              Tinjau Perubahan Master
            </button>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'semua', label: `Semua (${stats.totalSnapshots})` },
                { id: 'aktif', label: `Aktif Hari Ini (${stats.activeEffectiveCount})` },
                { id: 'nonaktif', label: `Nonaktif / Riwayat (${stats.inactiveCount})` },
                ...(stats.diffCount + stats.masterMissingCount > 0
                  ? [
                      {
                        id: 'diff_master' as const,
                        label: `Master Berbeda / Hilang (${stats.diffCount + stats.masterMissingCount})`,
                      },
                    ]
                  : []),
              ] as Array<{ id: StudentFilterTab; label: string }>
            ).map((tab) => {
              const active = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border ${
                    active
                      ? 'bg-violet-600 text-white border-violet-600 shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama, NISN, atau NIS..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredSnapshots.length === 0 ? (
        <div className="bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
            {snapshots.length === 0
              ? 'Belum Ada Siswa Tercatat di Kelas Binaan Ini'
              : 'Tidak Ada Siswa yang Sesuai Filter'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {snapshots.length === 0
              ? 'Tambahkan siswa dari Data Siswa menggunakan tombol "Tambah Anak Wali" di atas.'
              : 'Coba ubah kata kunci pencarian atau pilih tab status lain.'}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700/60 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5 w-12">No</th>
                    <th className="px-5 py-3.5">Identitas Snapshot</th>
                    <th className="px-5 py-3.5">NIS / NISN</th>
                    <th className="px-5 py-3.5">L/P</th>
                    <th className="px-5 py-3.5">Periode Keanggotaan</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Data Master</th>
                    <th className="px-5 py-3.5 text-right">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/50">
                  {filteredSnapshots.map((snap, idx) => {
                    const badge = STATUS_BADGE[snap.statusKeanggotaan];
                    const diff = diffMap.get(snap.id);
                    const activeToday = isStudentActiveOnDate(snap, todayStr);
                    const scheduledFuture =
                      snap.statusKeanggotaan === 'aktif' && snap.tanggalMulai > todayStr;

                    return (
                      <tr
                        key={snap.id}
                        className={`transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40 ${
                          snap.statusKeanggotaan !== 'aktif'
                            ? 'bg-slate-50/40 dark:bg-slate-900/20'
                            : ''
                        }`}
                      >
                        <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400 font-medium">
                          {idx + 1}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {snap.namaLengkapSnapshot}
                          </div>
                          {scheduledFuture && (
                            <span className="text-[11px] text-violet-600 dark:text-violet-400">
                              Mulai aktif: {snap.tanggalMulai}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                          <div>NIS: {snap.nisSnapshot || '-'}</div>
                          <div className="text-slate-400">NISN: {snap.nisnSnapshot || '-'}</div>
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-slate-700 dark:text-slate-300">
                          {snap.jenisKelaminSnapshot}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                          <div>Mulai: {snap.tanggalMulai}</div>
                          <div className="text-slate-400">
                            Selesai: {snap.tanggalSelesai ?? 'Sekarang'}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                            {snap.statusKeanggotaan === 'aktif' && !activeToday && (
                              <span className="text-[10px] text-slate-400">
                                Belum efektif hari ini
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          {diff?.status === 'master_missing' ? (
                            <span className="inline-flex items-center space-x-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                              <span>Master Hilang</span>
                            </span>
                          ) : diff?.status === 'diff' ? (
                            <span className="inline-flex items-center space-x-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span>{diff.diffs.length} Perbedaan</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Sinkron</span>
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDetailTarget(snap)}
                              title="Lihat Detail Siswa"
                              className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/70 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Detail</span>
                            </button>

                            {!isReadOnly && (
                              <button
                                type="button"
                                onClick={() => setMembershipTarget(snap)}
                                title="Ubah Status Keanggotaan"
                                className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-violet-50 hover:bg-violet-100 dark:bg-violet-950/60 dark:hover:bg-violet-900/60 text-violet-700 dark:text-violet-300 transition-colors"
                              >
                                <UserCog className="w-3.5 h-3.5" />
                                <span>Status</span>
                              </button>
                            )}

                            {!isReadOnly && diff?.status === 'diff' && (
                              <button
                                type="button"
                                onClick={() => setSyncMasterTarget(snap)}
                                title="Periksa & Sinkronkan dari Data Master"
                                className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/70 dark:hover:bg-amber-900/70 text-amber-800 dark:text-amber-300 transition-colors"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>Sinkron</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden space-y-3">
            {filteredSnapshots.map((snap, idx) => {
              const badge = STATUS_BADGE[snap.statusKeanggotaan];
              const diff = diffMap.get(snap.id);

              return (
                <div
                  key={snap.id}
                  className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {idx + 1}. {snap.namaLengkapSnapshot}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                        NIS: {snap.nisSnapshot || '-'} • NISN: {snap.nisnSnapshot || '-'} •{' '}
                        {snap.jenisKelaminSnapshot}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/60 dark:border-slate-700/50">
                    <span>
                      Periode: <strong>{snap.tanggalMulai}</strong> s.d.{' '}
                      <strong>{snap.tanggalSelesai ?? 'Sekarang'}</strong>
                    </span>

                    {diff?.status === 'master_missing' ? (
                      <span className="inline-flex items-center space-x-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Master Tidak Ditemukan</span>
                      </span>
                    ) : diff?.status === 'diff' ? (
                      <span className="inline-flex items-center space-x-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>{diff.diffs.length} Perbedaan Master</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center space-x-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Master Sinkron</span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setDetailTarget(snap)}
                      className="flex-1 inline-flex items-center justify-center space-x-1 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Detail</span>
                    </button>

                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={() => setMembershipTarget(snap)}
                        className="flex-1 inline-flex items-center justify-center space-x-1 px-3 py-2 rounded-xl text-xs font-semibold bg-violet-50 hover:bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 transition-colors"
                      >
                        <UserCog className="w-3.5 h-3.5" />
                        <span>Ubah Status</span>
                      </button>
                    )}

                    {!isReadOnly && diff?.status === 'diff' && (
                      <button
                        type="button"
                        onClick={() => setSyncMasterTarget(snap)}
                        className="w-full inline-flex items-center justify-center space-x-1 px-3 py-2 rounded-xl text-xs font-semibold bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Periksa &amp; Sinkronkan Master</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Modals */}
      <WaliKelasStudentDetailModal
        isOpen={detailTarget !== null}
        onClose={() => setDetailTarget(null)}
        snapshot={detailTarget}
        diffResult={detailTarget ? diffMap.get(detailTarget.id) ?? null : null}
        assignment={assignment}
        isReadOnly={isReadOnly}
        onOpenMembershipModal={(snap) => setMembershipTarget(snap)}
        onOpenSyncMasterModal={(snap) => setSyncMasterTarget(snap)}
      />

      <WaliKelasMembershipModal
        isOpen={membershipTarget !== null}
        onClose={() => setMembershipTarget(null)}
        snapshot={membershipTarget}
        onSuccess={(updated) => {
          handleMutationSuccess(
            `Status keanggotaan ${updated.namaLengkapSnapshot} berhasil diperbarui.`
          );
        }}
      />

      <WaliKelasAddStudentModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        assignment={assignment}
        existingSnapshots={snapshots}
        masterSiswaList={siswaList}
        onSuccess={(created) => {
          handleMutationSuccess(
            `${created.namaLengkapSnapshot} berhasil ditambahkan ke kelas binaan.`
          );
        }}
      />

      <WaliKelasSyncMasterModal
        isOpen={syncMasterTarget !== null}
        onClose={() => setSyncMasterTarget(null)}
        snapshot={syncMasterTarget}
        masterSiswaList={siswaList}
        onSuccess={(updated) => {
          handleMutationSuccess(
            `Identitas snapshot ${updated.namaLengkapSnapshot} berhasil disinkronkan dari master.`
          );
        }}
      />
    </div>
  );
};
