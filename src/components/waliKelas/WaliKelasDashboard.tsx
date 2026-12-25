/**
 * WALI KELAS DASHBOARD — TEACHEERS
 * Menampilkan ringkasan kelas binaan, jumlah siswa, navigasi cepat Data Anak Wali,
 * riwayat kelas binaan, serta mode read-only saat meninjau assignment arsip.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  ClipboardCheck,
  Award,
  Calendar,
  AlertCircle,
  PlusCircle,
  History,
  ArrowRight,
  Lock,
  RotateCcw,
} from 'lucide-react';
import { WaliKelasAssignment, WaliKelasStudentSnapshot, WaliKelasAttendance } from '../../types/waliKelas';
import {
  getStudentSnapshotsForAssignment,
  getAttendanceForAssignmentAndDate,
  getAllWaliKelasAssignments,
  summarizeDailyAttendance,
  getLocalDateString,
} from '../../lib/waliKelasStorage';

interface WaliKelasDashboardProps {
  assignment: WaliKelasAssignment;
  activeAssignment?: WaliKelasAssignment | null;
  allAssignments?: WaliKelasAssignment[];
  onOpenAssignModal: () => void;
  onSwitchAssignment?: (assignmentId: string) => void;
  onReturnToActiveAssignment?: () => void;
  onNavigateToStudents?: () => void;
  /** Opsional untuk pengujian deterministik (default: getLocalDateString()). */
  todayDateOverride?: string;
  /** Opsional: preloaded state khusus pengujian render murni tanpa menyentuh storage. */
  preloadedState?: {
    snapshots: WaliKelasStudentSnapshot[];
    todayAttendance: WaliKelasAttendance[];
  };
}

export const WaliKelasDashboard: React.FC<WaliKelasDashboardProps> = ({
  assignment,
  activeAssignment,
  allAssignments: allAssignmentsProp,
  onOpenAssignModal,
  onSwitchAssignment,
  onReturnToActiveAssignment,
  onNavigateToStudents,
  todayDateOverride,
  preloadedState,
}) => {
  const navigate = useNavigate();
  const [snapshots, setSnapshots] = useState<WaliKelasStudentSnapshot[]>(
    () => preloadedState?.snapshots ?? []
  );
  const [todayAttendance, setTodayAttendance] = useState<WaliKelasAttendance[]>(
    () => preloadedState?.todayAttendance ?? []
  );
  const [localAllAssignments, setLocalAllAssignments] = useState<WaliKelasAssignment[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(() => !preloadedState);
  const [showHistory, setShowHistory] = useState<boolean>(false);

  const todayStr = todayDateOverride ?? getLocalDateString();
  const isArchived = assignment.status !== 'aktif' || assignment.deletedAt !== null;

  useEffect(() => {
    if (preloadedState) return;
    let isMounted = true;
    async function loadData() {
      setIsLoading(true);
      try {
        const [snaps, atts, history] = await Promise.all([
          getStudentSnapshotsForAssignment(assignment.id),
          getAttendanceForAssignmentAndDate(assignment.id, todayStr),
          getAllWaliKelasAssignments(),
        ]);
        if (isMounted) {
          setSnapshots(snaps);
          setTodayAttendance(atts);
          setLocalAllAssignments(history);
        }
      } catch (err) {
        console.error('Error loading dashboard data:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, [assignment.id, todayStr, preloadedState]);

  const historyList = (allAssignmentsProp ?? localAllAssignments).filter(
    (a) => a.deletedAt === null
  );
  const resolvedActiveAssignment =
    activeAssignment ??
    historyList.find((a) => a.status === 'aktif' && a.deletedAt === null) ??
    null;

  const handleGoToStudents = () => {
    if (onNavigateToStudents) {
      onNavigateToStudents();
    } else {
      navigate('/wali-kelas/siswa');
    }
  };

  const handleReturnToActive = () => {
    if (onReturnToActiveAssignment) {
      onReturnToActiveAssignment();
    } else if (resolvedActiveAssignment && onSwitchAssignment) {
      onSwitchAssignment(resolvedActiveAssignment.id);
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12 bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-2xl shadow-sm">
        <p className="text-sm text-slate-500 animate-pulse">Memuat ringkasan dashboard wali kelas...</p>
      </div>
    );
  }

  const dailySummary = summarizeDailyAttendance(snapshots, todayAttendance, todayStr, {
    assignmentId: assignment.id,
  });
  const totalSiswa = dailySummary.totalAktif;
  const hadirCount = dailySummary.hadirEfektif;
  const hasAttendanceToday = dailySummary.hasAttendance;
  const attendanceLabel = dailySummary.persentaseLabel;

  return (
    <div className="space-y-6">
      {/* Top Banner / Kelas Info */}
      <div className="bg-gradient-to-br from-violet-600 to-indigo-700 text-white rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-white/5 backdrop-blur-sm transform skew-x-12 pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <div className="inline-flex items-center space-x-2 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-xs font-semibold uppercase tracking-wider">
                <Calendar className="w-3.5 h-3.5" />
                <span>Tahun Ajaran {assignment.tahunAjaran}</span>
              </div>
              <span
                className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                  isArchived
                    ? 'bg-amber-400/20 text-amber-100 border border-amber-300/40'
                    : 'bg-emerald-400/20 text-emerald-100 border border-emerald-300/40'
                }`}
              >
                {isArchived && <Lock className="w-3 h-3" />}
                <span>{isArchived ? 'Arsip (Read-Only)' : 'Aktif'}</span>
              </span>
            </div>
            <h2 className="text-3xl font-extrabold tracking-tight">
              Kelas {assignment.namaKelasSnapshot}
            </h2>
            <p className="text-violet-100 text-sm mt-1">
              Wali Kelas: <span className="font-semibold text-white">{assignment.namaWaliKelasSnapshot}</span> (NIP: {assignment.nipWaliKelasSnapshot})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleGoToStudents}
              className="flex items-center space-x-2 px-4 py-2.5 bg-white/15 hover:bg-white/25 backdrop-blur-md text-white text-xs font-semibold rounded-xl transition-all border border-white/25"
            >
              <Users className="w-4 h-4" />
              <span>Data Anak Wali</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowHistory(!showHistory)}
              className="flex items-center space-x-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white text-xs font-semibold rounded-xl transition-all border border-white/20"
            >
              <History className="w-4 h-4" />
              <span>Riwayat Kelas Binaan</span>
            </button>
            {isArchived && resolvedActiveAssignment ? (
              <button
                type="button"
                onClick={handleReturnToActive}
                className="flex items-center space-x-2 px-4 py-2.5 bg-amber-300 hover:bg-amber-200 text-slate-900 text-xs font-bold rounded-xl shadow-lg transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Kembali ke Kelas Aktif</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={onOpenAssignModal}
              className="flex items-center space-x-2 px-4 py-2.5 bg-white text-violet-700 hover:bg-violet-50 text-xs font-semibold rounded-xl shadow-lg transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Ganti / Tambah Binaan</span>
            </button>
          </div>
        </div>
      </div>

      {/* Banner Mode Arsip (Read-Only) */}
      {isArchived && (
        <div className="p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
          <div className="flex items-start sm:items-center space-x-3">
            <Lock className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5 sm:mt-0" />
            <span>
              Anda sedang melihat kelas binaan berstatus <strong>Arsip (Mode Read-Only)</strong>. Data siswa dan riwayat tetap terjaga dan tidak dapat diubah pada kelas arsip ini.
            </span>
          </div>
          {resolvedActiveAssignment && (
            <button
              type="button"
              onClick={handleReturnToActive}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 self-start sm:self-auto transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Kembali ke Kelas Aktif ({resolvedActiveAssignment.namaKelasSnapshot})</span>
            </button>
          )}
        </div>
      )}

      {/* History Drawer / Section (jika dibuka) */}
      {showHistory && (
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 shadow-sm space-y-4 animate-in fade-in duration-200">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                Daftar Riwayat Kelas Binaan
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pilih kelas binaan di bawah ini untuk meninjau ringkasan dan daftar anak wali (arsip bersifat read-only).
              </p>
            </div>
            <span className="text-xs text-slate-500">{historyList.length} Penugasan Tercatat</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {historyList.map((item) => {
              const isSelected = item.id === assignment.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (!isSelected && onSwitchAssignment) {
                      onSwitchAssignment(item.id);
                    }
                  }}
                  disabled={!onSwitchAssignment}
                  className={`text-left p-4 rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-violet-50/70 dark:bg-violet-950/40 border-violet-400 dark:border-violet-600 ring-2 ring-violet-500/20'
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 hover:border-violet-300 dark:hover:border-violet-700 hover:bg-violet-50/30 dark:hover:bg-slate-800 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2 gap-2">
                    <span className="text-xs font-bold text-violet-600 dark:text-violet-400">
                      {item.tahunAjaran}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {isSelected && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-600 text-white">
                          DIPILIH
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          item.status === 'aktif'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {item.status.toUpperCase()}
                      </span>
                    </div>
                  </div>
                  <h4 className="text-base font-bold text-slate-800 dark:text-slate-100">
                    Kelas {item.namaKelasSnapshot}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Wali: {item.namaWaliKelasSnapshot}
                  </p>
                  {!isSelected && onSwitchAssignment && (
                    <span className="inline-flex items-center space-x-1 text-[11px] font-semibold text-violet-600 dark:text-violet-400 mt-3">
                      <span>{item.status === 'arsip' ? 'Tinjau Arsip (Read-Only)' : 'Buka Kelas Aktif'}</span>
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Card 1: Jumlah Siswa Aktif */}
        <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-6 shadow-sm flex items-center justify-between gap-4">
          <div className="flex items-center space-x-4 min-w-0">
            <div className="w-14 h-14 bg-blue-50 dark:bg-blue-900/40 rounded-2xl flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
              <Users className="w-7 h-7" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Jumlah Siswa Aktif
              </p>
              <h3 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 mt-1">
                {totalSiswa} <span className="text-sm font-normal text-slate-500">Peserta Didik</span>
              </h3>
              {snapshots.length !== totalSiswa && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  dari {snapshots.length} snapshot tercatat per {todayStr}
                </p>
              )}
              <button
                type="button"
                onClick={handleGoToStudents}
                className="inline-flex items-center space-x-1 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline mt-2"
              >
                <span>{isArchived ? 'Lihat Snapshot Siswa' : 'Kelola Data Anak Wali'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Card 2: Kehadiran Hari Ini */}
        <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-6 shadow-sm flex items-center space-x-4">
          <div className="w-14 h-14 bg-emerald-50 dark:bg-emerald-900/40 rounded-2xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <ClipboardCheck className="w-7 h-7" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Kehadiran Hari Ini
            </p>
            {totalSiswa === 0 ? (
              <h3 className="text-sm font-bold text-slate-500 dark:text-slate-400 mt-1 italic">
                Belum Ada Siswa Aktif
              </h3>
            ) : hasAttendanceToday ? (
              <div className="flex items-baseline space-x-2 mt-1">
                <h3 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tabular-nums">
                  {attendanceLabel}
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  ({hadirCount} dari {totalSiswa} hadir)
                </span>
              </div>
            ) : (
              <h3 className="text-sm font-bold text-amber-600 dark:text-amber-400 mt-1 italic">
                Belum Ada Presensi Hari Ini
              </h3>
            )}
          </div>
        </div>

        {/* Card 3: Status Sistem Lokal */}
        <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-6 shadow-sm flex items-center space-x-4">
          <div className="w-14 h-14 bg-violet-50 dark:bg-violet-900/40 rounded-2xl flex items-center justify-center text-violet-600 dark:text-violet-400 shrink-0">
            <Award className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Penyimpanan Lokal
            </p>
            <h3 className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              IndexedDB Aktif
            </h3>
          </div>
        </div>
      </div>

      {/* Info Box / Panduan Cepat */}
      <div className="bg-violet-50/60 dark:bg-violet-950/30 border border-violet-200/60 dark:border-violet-800/50 rounded-2xl p-6 shadow-sm flex items-start space-x-4">
        <div className="w-10 h-10 bg-violet-100 dark:bg-violet-900/60 rounded-xl flex items-center justify-center text-violet-600 dark:text-violet-400 shrink-0 mt-0.5">
          <AlertCircle className="w-5 h-5" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-violet-900 dark:text-violet-200">
            Panduan Penggunaan Modul Wali Kelas
          </h4>
          <p className="text-xs text-violet-700 dark:text-violet-300 mt-1 leading-relaxed">
            Gunakan menu di atas untuk beralih antara <strong>Dashboard</strong>, <strong>Data Anak Wali</strong>, <strong>Presensi Harian</strong>, dan <strong>Catatan Wali Kelas</strong>. Seluruh perubahan disimpan secara aman dan terenkripsi secara lokal di browser Anda.
          </p>
        </div>
      </div>
    </div>
  );
};

