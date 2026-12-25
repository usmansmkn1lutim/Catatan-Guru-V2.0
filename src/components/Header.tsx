import React from "react";
import { useNavigate } from "react-router-dom";
import { DataSekolah, ProfilGuru, ActiveTab, AppConfig, VisualStyle } from "../types";
import {
  Moon,
  Sun,
  User,
  RefreshCw,
  School,
  CloudCheck,
  CloudOff,
  AlertCircle,
  Zap,
  Menu,
} from "lucide-react";

interface HeaderProps {
  sekolah?: DataSekolah;
  dataSekolah?: DataSekolah;
  guru?: ProfilGuru;
  profilGuru?: ProfilGuru;
  appConfig?: AppConfig;
  activeTab?: ActiveTab;
  setActiveTab?: (tab: ActiveTab) => void;
  isDarkMode?: boolean;
  darkMode?: boolean;
  setIsDarkMode?: (dark: boolean) => void;
  onToggleDarkMode?: () => void;
  onSyncData?: () => void;
  isSyncing?: boolean;
  autoSyncStatus?:
    "idle" | "syncing" | "synced" | "error" | "disabled" | "unconfigured";
  autoSyncEnabled?: boolean;
  lastSyncedTime?: string | null;
  onToggleAutoSync?: () => void;
  onFetchRemoteData?: () => void;
  isFetchingRemote?: boolean;
  onToggleMobileMenu?: () => void;
  visualStyle?: VisualStyle;
}

export const Header: React.FC<HeaderProps> = ({
  sekolah,
  dataSekolah,
  guru,
  profilGuru,
  appConfig,
  setActiveTab,
  isDarkMode,
  darkMode,
  setIsDarkMode,
  onToggleDarkMode,
  onSyncData,
  isSyncing,
  autoSyncStatus = "idle",
  autoSyncEnabled = true,
  lastSyncedTime,
  onToggleAutoSync,
  onFetchRemoteData,
  isFetchingRemote = false,
  onToggleMobileMenu,
  visualStyle = "solid",
}) => {
  const navigate = useNavigate();
  const currentSekolah = sekolah || dataSekolah;
  const currentGuru = guru || profilGuru;
  const activeDark = isDarkMode ?? darkMode ?? false;
  const isSolid = visualStyle === "solid";

  const handleProfileClick = () => {
    if (setActiveTab) {
      setActiveTab("profil");
      return;
    }
    navigate("/profil-guru");
  };

  const handleGoogleSheetsClick = () => {
    if (setActiveTab) {
      setActiveTab("google_sheets");
      return;
    }
    navigate("/setting/google-sheets");
  };

  const handleToggleDark = () => {
    if (onToggleDarkMode) onToggleDarkMode();
    if (setIsDarkMode) setIsDarkMode(!activeDark);
  };

  return (
    <>
      {/* Mobile Top Bar */}
      <div className="block lg:hidden bg-transparent px-4 sm:px-6 py-3.5 shrink-0 z-30 max-w-7xl mx-auto w-full">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {appConfig?.logoAplikasiUrl && (
              <div className="flex shrink-0 items-center justify-start bg-transparent w-1/3 max-w-[33.333%]">
                <img
                  src={appConfig.logoAplikasiUrl}
                  alt="Logo Aplikasi"
                  className="w-full max-h-[96px] sm:max-h-[96px] object-contain object-left scale-125 sm:scale-100 origin-left"
                />
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={handleToggleDark}
              className="p-2 text-slate-400 hover:text-violet-600 transition-colors rounded-full"
              title={activeDark ? "Beralih ke Light Glassmorphism" : "Beralih ke Dark Glassmorphism"}
              aria-label={activeDark ? "Beralih ke Light Glassmorphism" : "Beralih ke Dark Glassmorphism"}
            >
              {activeDark ? (
                <Sun className="w-5 h-5 text-amber-400" />
              ) : (
                <Moon className="w-5 h-5 text-slate-600" />
              )}
            </button>
            <div 
              onClick={handleProfileClick}
              className="w-9 h-9 sm:w-10 sm:h-10 bg-violet-100 rounded-full border-2 border-white dark:border-slate-800 shadow-sm overflow-hidden shrink-0 flex items-center justify-center cursor-pointer hover:ring-2 hover:ring-violet-400 transition-all"
            >
              {currentGuru?.fotoProfilUrl ? (
                <img
                  src={currentGuru.fotoProfilUrl}
                  alt={currentGuru.namaGuru || "Guru"}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-5 h-5 text-violet-600" />
              )}
            </div>
          </div>
        </div>
      </div>

      
      <header className="hidden lg:flex w-full mt-0">
        <div className={`flex h-20 px-8 items-center justify-between shrink-0 z-30 transition-colors w-full ${
          isSolid
            ? 'bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 shadow-sm'
            : 'bg-white/10 dark:bg-slate-900/10 backdrop-blur-lg rounded-2xl border border-white/60 dark:border-white/20 shadow-[0_12px_40px_rgba(0,0,0,0.12)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.25)]'
        }`}>
        {/* School Branding & Mobile Menu Hamburger Button */}
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <button
            onClick={onToggleMobileMenu}
            className="hidden p-2 text-slate-600 dark:text-slate-300 hover:text-violet-600 dark:hover:text-violet-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            title="Buka Menu Sidebar"
            aria-label="Buka Menu Sidebar"
          >
            <Menu className="w-6 h-6" />
          </button>

          {currentSekolah?.logoSekolahUrl ? (
            <div className="w-10 h-10 flex items-center justify-center shrink-0 overflow-hidden bg-transparent">
              <img
                src={currentSekolah.logoSekolahUrl}
                alt={currentSekolah.namaSekolah || "Logo"}
                className="w-full h-full object-contain"
              />
            </div>
          ) : (
            <div className="w-10 h-10 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
              <School className="w-5 h-5 text-slate-500" />
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight truncate">
              {currentSekolah?.namaSekolah || "SMA Negeri 1 Permata Bangsa"}
            </h2>
            <p className={`text-[11px] sm:text-xs font-medium truncate max-w-[140px] xs:max-w-[200px] sm:max-w-md ${
              isSolid ? 'text-slate-600 dark:text-slate-400' : 'text-black dark:text-white/70'
            }`}>
              {currentSekolah?.alamatLengkap ||
                "Jl. Merdeka No. 123, Kota Pendidikan"}
            </p>
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Auto Sync Badge & Trigger */}
          <div className={`hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs ${
            isSolid
              ? 'bg-[#F9FAFC] dark:bg-slate-800/80 border border-gray-200 dark:border-slate-700'
              : 'bg-slate-50 dark:bg-slate-800/80 border border-white/50 dark:border-slate-700/80'
          }`}>
            {autoSyncStatus === "syncing" && (
              <span className="flex items-center gap-1.5 text-violet-600 dark:text-violet-400 font-bold animate-pulse">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Otomatis Menyimpan ke Sheet...</span>
              </span>
            )}

            {autoSyncStatus === "synced" && (
              <span
                onClick={handleGoogleSheetsClick}
                className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-bold cursor-pointer hover:underline"
                title="Data otomatis disinkronkan ke Google Sheets setiap kali ada perubahan"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span>Live Auto-Sync Google Sheets</span>
                {lastSyncedTime && (
                  <span className="text-[10px] text-slate-400 font-normal">
                    ({lastSyncedTime})
                  </span>
                )}
              </span>
            )}

            {autoSyncStatus === "error" && (
              <span
                onClick={handleGoogleSheetsClick}
                className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-bold cursor-pointer hover:underline"
                title="Terjadi kendala saat auto-sync ke Google Sheets. Klik untuk periksa konfigurasi URL GAS."
              >
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Kendala Auto-Sync</span>
              </span>
            )}

            {autoSyncStatus === "unconfigured" && (
              <button
                onClick={handleGoogleSheetsClick}
                className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-bold hover:underline"
                title="Klik untuk menghubungkan URL Web App Google Apps Script"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Atur Sync Google Sheets</span>
              </button>
            )}

            {autoSyncStatus === "disabled" && (
              <span className="flex items-center gap-1 text-slate-400 font-semibold">
                <CloudOff className="w-3.5 h-3.5" />
                <span>Auto-Sync Off</span>
              </span>
            )}

            {/* Quick Auto-Sync Toggle */}
            {onToggleAutoSync && (
              <button
                onClick={onToggleAutoSync}
                className={`ml-1 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase transition-colors ${
                  autoSyncEnabled
                    ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
                    : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                }`}
                title={
                  autoSyncEnabled
                    ? "Matikan Auto-Sync"
                    : "Aktifkan Auto-Sync Google Sheets"
                }
              >
                {autoSyncEnabled ? "ON" : "OFF"}
              </button>
            )}
          </div>

          <button
            onClick={handleToggleDark}
            title={activeDark ? "Beralih ke Light Mode" : "Beralih ke Dark Mode"}
            aria-label={activeDark ? "Beralih ke Light Mode" : "Beralih ke Dark Mode"}
            className={`p-2 text-slate-500 hover:text-violet-600 dark:text-slate-300 dark:hover:text-amber-400 transition-colors rounded-xl flex items-center gap-1.5 ${
              isSolid ? 'hover:bg-slate-100 dark:hover:bg-slate-800' : 'hover:bg-white/40 dark:hover:bg-slate-800/60'
            }`}
          >
            {activeDark ? (
              <Sun className="w-5 h-5 text-amber-400 animate-spin-slow" />
            ) : (
              <Moon className="w-5 h-5 text-slate-700" />
            )}
          </button>

          <div className="h-8 w-[1px] bg-slate-200 dark:bg-slate-800 hidden sm:block"></div>

          <button
            onClick={handleProfileClick}
            className="flex items-center gap-3 text-right hover:opacity-90 transition-opacity"
          >
            <div className="hidden sm:block">
              <p className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                {currentGuru?.namaGuru || "Drs. Bambang Haryanto"}
              </p>
              <p className={`text-[10px] font-bold uppercase tracking-tight ${
                isSolid ? 'text-slate-600 dark:text-slate-400' : 'text-black dark:text-white/70'
              }`}>
                {currentGuru?.nip
                  ? `NIP. ${currentGuru.nip}`
                  : "Guru Mata Pelajaran"}
              </p>
            </div>
            <div className="w-10 h-10 bg-violet-100 rounded-full border-2 border-white dark:border-slate-800 shadow-sm overflow-hidden shrink-0 flex items-center justify-center">
              {currentGuru?.fotoProfilUrl ? (
                <img
                  src={currentGuru.fotoProfilUrl}
                  alt={currentGuru.namaGuru}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-5 h-5 text-violet-600" />
              )}
            </div>
          </button>
        </div>
      </div>
      </header>
    </>
  );
};
