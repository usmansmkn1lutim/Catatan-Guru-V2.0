/**
 * WALI KELAS LAYOUT — TEACHERS
 * Layout pembungkus modul Wali Kelas co-involving sub-navigation internal.
 */

import React from 'react';
import { useLocation, useNavigate, Outlet } from 'react-router-dom';
import { Users, ClipboardCheck, BookOpen, LayoutDashboard, Award } from 'lucide-react';

interface WaliKelasLayoutProps {
  children?: React.ReactNode;
  onNavigatePath?: (targetPath: string) => void;
}

export const WaliKelasLayout: React.FC<WaliKelasLayoutProps> = ({
  children,
  onNavigatePath,
}) => {
  const location = useLocation();
  const navigate = useNavigate();

  const currentPath = location.pathname;

  const subNavItems = [
    { label: 'Dashboard', path: '/wali-kelas', icon: LayoutDashboard },
    { label: 'Data Anak Wali', path: '/wali-kelas/siswa', icon: Users },
    { label: 'Presensi Harian', path: '/wali-kelas/presensi', icon: ClipboardCheck },
    { label: 'Catatan Wali Kelas', path: '/wali-kelas/catatan', icon: BookOpen },
  ];

  const handleTabClick = (targetPath: string) => {
    if (targetPath === currentPath) return;
    if (onNavigatePath) {
      onNavigatePath(targetPath);
      return;
    }
    navigate(targetPath);
  };

  return (
    <div className="flex flex-col h-full space-y-6">
      {/* Modul Header */}
      <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-violet-600 dark:text-violet-400 font-semibold text-xs tracking-wider uppercase mb-1">
              <Award className="w-4 h-4" />
              <span>Administrasi Guru — Modul Wali Kelas</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
              Pengelolaan Kelas Binaan
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Kelola penugasan kelas binaan, pemantauan presensi harian, dan catatan perkembangan peserta didik.
            </p>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="flex items-center space-x-2 border-b border-slate-200 dark:border-slate-700/60 mt-6 overflow-x-auto no-scrollbar">
          {subNavItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              currentPath === item.path || (item.path !== '/wali-kelas' && currentPath.startsWith(item.path));
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleTabClick(item.path)}
                className={`flex items-center space-x-2 px-4 py-3 text-sm font-medium border-b-2 transition-all shrink-0 ${
                  isActive
                    ? 'border-violet-600 text-violet-600 dark:text-violet-400 dark:border-violet-400 font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area / Sub-Route Outlet */}
      <div className="flex-1 flex flex-col min-h-0">
        {children ?? <Outlet />}
      </div>
    </div>
  );
};
