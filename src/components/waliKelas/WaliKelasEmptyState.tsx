/**
 * WALI KELAS EMPTY STATE — TEACHERS
 * Ditampilkan saat guru belum menetapkan kelas binaan aktif.
 */

import React from 'react';
import { GraduationCap, PlusCircle } from 'lucide-react';

interface WaliKelasEmptyStateProps {
  onOpenAssignModal: () => void;
}

export const WaliKelasEmptyState: React.FC<WaliKelasEmptyStateProps> = ({ onOpenAssignModal }) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-2xl shadow-sm text-center my-auto">
      <div className="w-20 h-20 bg-violet-50 dark:bg-violet-900/40 rounded-full flex items-center justify-center text-violet-600 dark:text-violet-400 mb-6 shadow-inner">
        <GraduationCap className="w-10 h-10" />
      </div>
      <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-2">
        Belum Ada Kelas Binaan Aktif
      </h3>
      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mb-8 leading-relaxed">
        Anda belum menetapkan kelas perwalian atau kelas binaan untuk tahun ajaran ini. Tetapkan kelas binaan Anda untuk mulai mengelola presensi harian dan catatan peserta didik.
      </p>
      <button
        onClick={onOpenAssignModal}
        className="flex items-center space-x-2 px-6 py-3 bg-violet-600 hover:bg-violet-700 text-white font-semibold text-sm rounded-xl shadow-md shadow-violet-600/20 transition-all transform active:scale-95"
      >
        <PlusCircle className="w-5 h-5" />
        <span>Tetapkan Kelas Binaan</span>
      </button>
    </div>
  );
};
