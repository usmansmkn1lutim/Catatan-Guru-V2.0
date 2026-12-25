import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AppConfig,
  DataSekolah,
  ProfilGuru,
  Mapel,
  Kelas,
  Siswa,
  PresensiRecord,
  NilaiRecord,
  JurnalRecord,
  JadwalRecord,
  ScheduleConfig,
  VisualStyle,
} from './types';
import {
  initialAppConfig,
  initialDataSekolah,
  initialProfilGuru,
  initialMapelList,
  initialKelasList,
  initialSiswaList,
  initialPresensiList,
  initialNilaiList,
  initialJurnalList,
  initialScheduleList,
  initialScheduleConfig,
  sanitizeScheduleConfig,
  DEFAULT_APP_LOGO,
} from './data/initialData';
import {
  loadFromStorage,
  saveToStorage,
  saveAllAppDataToGas,
} from './lib/storage';
import {
  getStoredGasUrl,
  saveAppDataToGasUrl,
  loadAppDataFromGasUrl,
  getJadwalMengajarFromGasUrl,
  saveJadwalMengajarToGasUrl,
} from './lib/gasApi';
import { getAccessToken, exportToGoogleSheets, importFromGoogleSheets } from './lib/googleSheets';
import { sanitizePresensiList, sanitizeScheduleList, formatDateString } from './lib/dateUtils';
import { CODE_GS_TEMPLATE, INDEX_HTML_TEMPLATE } from './lib/gasCode';
import { ensureStandardFavicons } from './lib/faviconUtils';

import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { DataSekolahView } from './components/DataSekolah';
import { ProfilGuruView } from './components/ProfilGuru';
import { DataMapelView } from './components/DataMapel';
import { DataKelasView } from './components/DataKelas';
import { DataSiswaView } from './components/DataSiswa';
import { PresensiSiswaView } from './components/PresensiSiswa';
import { JadwalMengajarView } from './components/JadwalMengajar';
import { NilaiSiswaView } from './components/NilaiSiswa';
import { JurnalGuruView } from './components/JurnalGuru';
import { GoogleSheetsView } from './components/GoogleSheetsView';
import { BottomTabBar } from './components/BottomTabBar';
import { AdministrasiMenu } from './components/AdministrasiMenu';
import { AkademikMenu } from './components/AkademikMenu';
import { SettingMenu } from './components/SettingMenu';
import { AppearanceLayout, BgStyleType } from './components/AppearanceLayout';
import { WaliKelasLayout } from './components/waliKelas/WaliKelasLayout';
import { WaliKelasDashboard } from './components/waliKelas/WaliKelasDashboard';
import { WaliKelasEmptyState } from './components/waliKelas/WaliKelasEmptyState';
import { WaliKelasAssignmentModal } from './components/waliKelas/WaliKelasAssignmentModal';
import { WaliKelasStudentListView } from './components/waliKelas/WaliKelasStudentListView';
import { WaliKelasAttendanceView } from './components/waliKelas/WaliKelasAttendanceView';
import {
  getActiveWaliKelasAssignment,
  getAllWaliKelasAssignments,
} from './lib/waliKelasStorage';
import { WaliKelasAssignment } from './types/waliKelas';

import {
  Code,
  Copy,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  X,
  ExternalLink,
  Database,
  CloudUpload,
} from 'lucide-react';

interface GasDeployViewProps {
  copiedGs: boolean;
  copiedHtml: boolean;
  copyToClipboard: (text: string, type: 'gs' | 'html') => void;
}

const GasDeployView: React.FC<GasDeployViewProps> = ({
  copiedGs,
  copiedHtml,
  copyToClipboard,
}) => (
  <div className="space-y-6 pb-12">
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm flex items-center space-x-3">
      <div className="w-10 h-10 rounded-xl bg-violet-600 text-white flex items-center justify-center">
        <CloudUpload className="w-5 h-5" />
      </div>
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Panduan Deployment ke Google Apps Script (GAS)
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Instruksi lengkap menyambungkan aplikasi ini secara gratis dengan Google Spreadsheet
        </p>
      </div>
    </div>

    {/* Step-by-Step Guide */}
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-4 text-xs">
      <h3 className="text-sm font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wider">
        Langkah-Langkah Pemasangan (Deployment)
      </h3>

      <ol className="list-decimal list-inside space-y-3 text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
        <li>
          Buka <strong>Google Drive</strong>, buat satu file <strong>Google Spreadsheet Baru</strong>, dan beri nama misalnya:{' '}
          <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-violet-600">
            Database Catatan Guru
          </code>
          .
        </li>
        <li>
          Di dalam Google Spreadsheet tersebut, klik menu <strong>Ekstensi (Extensions)</strong> &gt;{' '}
          <strong>Apps Script</strong>.
        </li>
        <li>
          Di dalam editor Google Apps Script, ganti seluruh isi file{' '}
          <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-violet-600">
            Code.gs
          </code>{' '}
          dengan kode backend di bawah ini.
        </li>
        <li>
          Klik tombol <strong>+ (Tambah File)</strong> &gt; pilih <strong>HTML</strong>, beri nama file{' '}
          <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-violet-600">
            Index
          </code>{' '}
          (sehingga menjadi{' '}
          <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-violet-600">
            Index.html
          </code>
          ), lalu tempelkan kode wrapper HTML di bawah ini.
        </li>
        <li>
          Klik tombol <strong>Deploy (Terapkan)</strong> di sudut kanan atas &gt; pilih{' '}
          <strong>Deployment Baru (New Deployment)</strong>.
        </li>
        <li>
          Pilih jenis <strong>Aplikasi Web (Web App)</strong>. Atur:
          <ul className="list-disc list-inside ml-6 mt-1 text-slate-600 dark:text-slate-400">
            <li>
              <strong>Jalankan sebagai:</strong> Saya (Alamat email Anda)
            </li>
            <li>
              <strong>Siapa yang memiliki akses:</strong> Siapa saja (Anyone)
            </li>
          </ul>
        </li>
        <li>
          Klik <strong>Terapkan (Deploy)</strong>, berikan izin akses ke Spreadsheet Anda, dan salin{' '}
          <strong>URL Aplikasi Web</strong> yang dihasilkan. Aplikasi siap digunakan permanen!
        </li>
      </ol>
    </div>

    {/* Code.gs Viewer & Copy */}
    <div className="bg-slate-900 text-slate-100 rounded-2xl overflow-hidden shadow-xl border border-slate-800">
      <div className="px-6 py-3 bg-slate-800 flex items-center justify-between border-b border-slate-700">
        <span className="font-mono text-xs font-bold text-violet-400 flex items-center space-x-2">
          <Code className="w-4 h-4" />
          <span>Code.gs</span>
        </span>
        <button
          onClick={() => copyToClipboard(CODE_GS_TEMPLATE, 'gs')}
          className="flex items-center space-x-1.5 px-3 py-1 bg-violet-600 text-white rounded-lg text-xs font-semibold hover:bg-violet-700 transition-colors"
        >
          {copiedGs ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedGs ? 'Tersalin!' : 'Salin Code.gs'}</span>
        </button>
      </div>
      <pre className="p-6 text-[11px] font-mono overflow-x-auto max-h-80 custom-scrollbar text-slate-300">
        {CODE_GS_TEMPLATE}
      </pre>
    </div>

    {/* Index.html Viewer & Copy */}
    <div className="bg-slate-900 text-slate-100 rounded-2xl overflow-hidden shadow-xl border border-slate-800">
      <div className="px-6 py-3 bg-slate-800 flex items-center justify-between border-b border-slate-700">
        <span className="font-mono text-xs font-bold text-violet-400 flex items-center space-x-2">
          <Code className="w-4 h-4" />
          <span>Index.html</span>
        </span>
        <button
          onClick={() => copyToClipboard(INDEX_HTML_TEMPLATE, 'html')}
          className="flex items-center space-x-1.5 px-3 py-1 bg-violet-600 text-white rounded-lg text-xs font-semibold hover:bg-violet-700 transition-colors"
        >
          {copiedHtml ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedHtml ? 'Tersalin!' : 'Salin Index.html'}</span>
        </button>
      </div>
      <pre className="p-6 text-[11px] font-mono overflow-x-auto max-h-80 custom-scrollbar text-slate-300">
        {INDEX_HTML_TEMPLATE}
      </pre>
    </div>
  </div>
);

function NotFoundView() {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col items-center justify-center min-h-[420px] py-12 px-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400 flex items-center justify-center mb-4 shadow-sm">
        <AlertCircle className="w-8 h-8" />
      </div>
      <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
        Halaman Tidak Ditemukan (404)
      </h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mb-6 leading-relaxed">
        Halaman atau rute yang Anda tuju tidak ditemukan atau telah dipindahkan.
      </p>
      <button
        onClick={() => navigate('/dashboard')}
        className="px-5 py-2.5 bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold rounded-xl shadow-md transition-colors"
      >
        Kembali ke Dashboard
      </button>
    </div>
  );
}

function WaliKelasRootView({
  kelasList,
  siswaList,
  profilGuru,
  defaultSemester,
  showToast,
  onUnsavedChangesChange,
  onRequestGuardedNavigation,
}: {
  kelasList: Kelas[];
  siswaList: Siswa[];
  profilGuru: ProfilGuru | null;
  defaultSemester: ScheduleConfig['semester'];
  showToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
  onUnsavedChangesChange: (hasUnsaved: boolean) => void;
  onRequestGuardedNavigation: (action: () => void) => boolean;
}) {
  const [activeAssignment, setActiveAssignment] = useState<WaliKelasAssignment | null>(null);
  const [allAssignments, setAllAssignments] = useState<WaliKelasAssignment[]>([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const location = useLocation();
  const navigate = useNavigate();

  const loadWaliKelasAssignments = useCallback(
    async (options?: { silent?: boolean; selectActive?: boolean }) => {
      const silent = options?.silent ?? false;
      const selectActive = options?.selectActive ?? false;

      if (!silent) {
        setIsLoading(true);
      }
      try {
        const [active, all] = await Promise.all([
          getActiveWaliKelasAssignment(),
          getAllWaliKelasAssignments(),
        ]);
        const validAssignments = all.filter((a) => a.deletedAt === null);

        setActiveAssignment(active);
        setAllAssignments(validAssignments);
        setSelectedAssignmentId((prevId) => {
          if (selectActive) {
            return active?.id ?? null;
          }
          if (prevId && validAssignments.some((a) => a.id === prevId)) {
            return prevId;
          }
          return active?.id ?? null;
        });
      } catch (err) {
        console.error('Failed to load wali kelas assignments:', err);
      } finally {
        if (!silent) {
          setIsLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    loadWaliKelasAssignments();
  }, [loadWaliKelasAssignments]);

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <p className="text-sm text-slate-500 animate-pulse">Memuat data Modul Wali Kelas...</p>
      </div>
    );
  }

  const selectedAssignment =
    allAssignments.find((a) => a.id === selectedAssignmentId) ?? activeAssignment;
  const subPath = location.pathname;

  const handleReturnToActiveAssignment = () => {
    if (activeAssignment) {
      setSelectedAssignmentId(activeAssignment.id);
    }
  };

  return (
    <>
      <WaliKelasLayout
        onNavigatePath={(targetPath) => {
          onRequestGuardedNavigation(() => navigate(targetPath));
        }}
      >
        {!selectedAssignment ? (
          <WaliKelasEmptyState onOpenAssignModal={() => setIsModalOpen(true)} />
        ) : (
          <>
            {subPath === '/wali-kelas' || subPath === '/wali-kelas/' ? (
              <WaliKelasDashboard
                assignment={selectedAssignment}
                activeAssignment={activeAssignment}
                allAssignments={allAssignments}
                onOpenAssignModal={() => setIsModalOpen(true)}
                onSwitchAssignment={(assignmentId) => setSelectedAssignmentId(assignmentId)}
                onReturnToActiveAssignment={handleReturnToActiveAssignment}
                onNavigateToStudents={() => navigate('/wali-kelas/siswa')}
              />
            ) : subPath.includes('/wali-kelas/siswa') ? (
              <div className="space-y-4">
                {selectedAssignment.status !== 'aktif' && activeAssignment && (
                  <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
                    <span>
                      Meninjau kelas arsip <strong>{selectedAssignment.namaKelasSnapshot}</strong> ({selectedAssignment.tahunAjaran}).
                    </span>
                    <button
                      type="button"
                      onClick={handleReturnToActiveAssignment}
                      className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 self-start sm:self-auto transition-colors"
                    >
                      Kembali ke Kelas Aktif ({activeAssignment.namaKelasSnapshot})
                    </button>
                  </div>
                )}
                <WaliKelasStudentListView
                  assignment={selectedAssignment}
                  siswaList={siswaList}
                  showToast={showToast}
                  onDataChanged={() => loadWaliKelasAssignments({ silent: true })}
                />
              </div>
            ) : subPath.startsWith('/wali-kelas/presensi') ? (
              <div className="space-y-4">
                {selectedAssignment.status !== 'aktif' && activeAssignment && (
                  <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
                    <span>
                      Meninjau kelas arsip <strong>{selectedAssignment.namaKelasSnapshot}</strong> ({selectedAssignment.tahunAjaran}).
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onRequestGuardedNavigation(handleReturnToActiveAssignment)
                      }
                      className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 self-start sm:self-auto transition-colors"
                    >
                      Kembali ke Kelas Aktif ({activeAssignment.namaKelasSnapshot})
                    </button>
                  </div>
                )}
                <WaliKelasAttendanceView
                  assignment={selectedAssignment}
                  defaultSemester={defaultSemester}
                  showToast={showToast}
                  onDataChanged={() => loadWaliKelasAssignments({ silent: true })}
                  onUnsavedChangesChange={onUnsavedChangesChange}
                />
              </div>
            ) : subPath.includes('/wali-kelas/catatan') ? (
              <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-8 text-center space-y-3">
                <h3 className="text-lg font-bold">Catatan Wali Kelas</h3>
                <p className="text-sm text-slate-500">Fitur 4 kategori catatan perkembangan siswa akan tersedia pada Paket 3.</p>
              </div>
            ) : (
              <WaliKelasDashboard
                assignment={selectedAssignment}
                activeAssignment={activeAssignment}
                allAssignments={allAssignments}
                onOpenAssignModal={() => setIsModalOpen(true)}
                onSwitchAssignment={(assignmentId) => setSelectedAssignmentId(assignmentId)}
                onReturnToActiveAssignment={handleReturnToActiveAssignment}
                onNavigateToStudents={() => navigate('/wali-kelas/siswa')}
              />
            )}
          </>
        )}
      </WaliKelasLayout>

      <WaliKelasAssignmentModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          loadWaliKelasAssignments({ silent: true, selectActive: true });
          showToast('Kelas binaan berhasil ditetapkan!', 'success');
        }}
        kelasList={kelasList}
        siswaList={siswaList}
        profilGuru={profilGuru}
      />
    </>
  );
}

export function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [isOpenMobile, setIsOpenMobile] = useState<boolean>(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('theme_mode') === 'dark';
  });

  // Sync activeTab with URL location
  useEffect(() => {
    const pathToTab: Record<string, string> = {
      '/dashboard': 'dashboard',
      '/data-sekolah': 'sekolah',
      '/profil-guru': 'profil',
      '/data-mapel': 'mapel',
      '/data-kelas': 'kelas',
      '/data-siswa': 'siswa',
      '/jadwal': 'jadwal',
      '/presensi': 'presensi',
      '/nilai': 'nilai',
      '/jurnal': 'jurnal',
      '/setting': 'setting_menu',
      '/setting/tampilan': 'tampilan',
      '/setting/google-sheets': 'google_sheets',
      '/setting/deployment': 'gas_deploy',
      '/administrasi': 'administrasi_menu',
      '/akademik': 'akademik_menu',
      '/wali-kelas': 'wali_kelas',
      '/wali-kelas/siswa': 'wali_kelas',
      '/wali-kelas/presensi': 'wali_kelas',
      '/wali-kelas/catatan': 'wali_kelas',
    };
    if (pathToTab[location.pathname]) {
      setActiveTab(pathToTab[location.pathname]);
    } else if (location.pathname.startsWith('/wali-kelas')) {
      setActiveTab('wali_kelas');
    }
  }, [location.pathname]);

  // Guard navigasi untuk mencegah kehilangan perubahan presensi Wali Kelas yang belum disimpan
  const hasUnsavedWaliKelasRef = useRef<boolean>(false);
  const [pendingNavAction, setPendingNavAction] = useState<(() => void) | null>(null);
  const unsavedNavDialogRef = useRef<HTMLDialogElement>(null);

  const handleUnsavedWaliKelasChange = useCallback((hasUnsaved: boolean) => {
    hasUnsavedWaliKelasRef.current = hasUnsaved;
  }, []);

  const requestGuardedNavigation = useCallback((action: () => void): boolean => {
    if (hasUnsavedWaliKelasRef.current) {
      setPendingNavAction(() => action);
      return false;
    }
    action();
    return true;
  }, []);

  useEffect(() => {
    const dialog = unsavedNavDialogRef.current;
    if (!dialog) return;
    if (pendingNavAction) {
      if (!dialog.open) dialog.showModal?.();
    } else if (dialog.open) {
      dialog.close?.();
    }
  }, [pendingNavAction]);

  const confirmDiscardAndNavigate = () => {
    const action = pendingNavAction;
    hasUnsavedWaliKelasRef.current = false;
    setPendingNavAction(null);
    action?.();
  };

  const handleNavigateTab = (tab: string) => {
    const tabToPath: Record<string, string> = {
      dashboard: '/dashboard',
      sekolah: '/data-sekolah',
      profil: '/profil-guru',
      mapel: '/data-mapel',
      kelas: '/data-kelas',
      siswa: '/data-siswa',
      jadwal: '/jadwal',
      presensi: '/presensi',
      nilai: '/nilai',
      jurnal: '/jurnal',
      setting_menu: '/setting',
      tampilan: '/setting/tampilan',
      google_sheets: '/setting/google-sheets',
      gas_deploy: '/setting/deployment',
      administrasi: '/administrasi',
      administrasi_menu: '/administrasi',
      akademik: '/akademik',
      akademik_menu: '/akademik',
      wali_kelas: '/wali-kelas',
    };
    const targetPath = tabToPath[tab];
    if (targetPath && targetPath !== location.pathname) {
      requestGuardedNavigation(() => {
        setActiveTab(tab);
        navigate(targetPath);
      });
      return;
    }
    setActiveTab(tab);
  };

  // Custom Appearance & Background State
  const [visualStyle, setVisualStyle] = useState<VisualStyle>(() => {
    return (localStorage.getItem('app_visual_style') as VisualStyle) || 'solid';
  });
  const [customBgImage, setCustomBgImage] = useState<string>(() => {
    return localStorage.getItem('app_custom_bg_image') || '';
  });
  const [customBgStyle, setCustomBgStyle] = useState<BgStyleType>(() => {
    return (localStorage.getItem('app_custom_bg_style') as BgStyleType) || 'cover';
  });
  const [customBgOpacity, setCustomBgOpacity] = useState<number>(() => {
    const saved = localStorage.getItem('app_custom_bg_opacity');
    return saved !== null ? parseFloat(saved) : 0.85;
  });

  // Sync Root CSS Variables & Appearance Event Listener
  useEffect(() => {
    const fontSize = localStorage.getItem('app_font_size') || '14';
    const glassBlur = localStorage.getItem('glass_blur') || '16';
    const glassOpacity = localStorage.getItem('glass_opacity') || '0.65';
    const bgOpacity = localStorage.getItem('app_custom_bg_opacity') || '0.85';
    const currentVisualStyle = (localStorage.getItem('app_visual_style') as VisualStyle) || 'solid';

    document.documentElement.style.setProperty('--app-font-size', `${fontSize}px`);
    document.documentElement.style.setProperty('--glass-blur', `${glassBlur}px`);
    document.documentElement.style.setProperty('--glass-opacity', glassOpacity);
    document.documentElement.style.setProperty('--bg-opacity', bgOpacity);
    document.documentElement.setAttribute('data-visual-style', currentVisualStyle);

    const handleAppearanceChange = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail) {
        if (customEvent.detail.bgImage !== undefined) {
          setCustomBgImage(customEvent.detail.bgImage);
          if (customEvent.detail.bgImage) {
            localStorage.setItem('app_custom_bg_image', customEvent.detail.bgImage);
          } else {
            localStorage.removeItem('app_custom_bg_image');
          }
        }
        if (customEvent.detail.bgStyle !== undefined) {
          setCustomBgStyle(customEvent.detail.bgStyle);
          localStorage.setItem('app_custom_bg_style', customEvent.detail.bgStyle);
        }
        if (customEvent.detail.bgOpacity !== undefined) {
          setCustomBgOpacity(customEvent.detail.bgOpacity);
          localStorage.setItem('app_custom_bg_opacity', customEvent.detail.bgOpacity.toString());
          document.documentElement.style.setProperty('--bg-opacity', customEvent.detail.bgOpacity.toString());
        }
        if (customEvent.detail.visualStyle !== undefined) {
          setVisualStyle(customEvent.detail.visualStyle);
          localStorage.setItem('app_visual_style', customEvent.detail.visualStyle);
          document.documentElement.setAttribute('data-visual-style', customEvent.detail.visualStyle);
        }
      }
    };

    window.addEventListener('app_appearance_changed', handleAppearanceChange);
    return () => window.removeEventListener('app_appearance_changed', handleAppearanceChange);
  }, []);

  // Main State
  const [appConfig, setAppConfig] = useState<AppConfig>(() => {
    const saved = loadFromStorage('appConfig', initialAppConfig);
    let storedAppLogo = localStorage.getItem('APP_LOGO_URL');
    
    // Force cache bust for the default logo
    if (storedAppLogo && storedAppLogo.startsWith('/logo.')) {
      storedAppLogo = DEFAULT_APP_LOGO;
    }

    const effectiveLogo = storedAppLogo || saved?.logoAplikasiUrl || initialAppConfig.logoAplikasiUrl || DEFAULT_APP_LOGO;
    if (!storedAppLogo) {
      try {
        localStorage.setItem('APP_LOGO_URL', effectiveLogo);
      } catch (e) {
        console.warn('Could not store APP_LOGO_URL:', e);
      }
    }
    return {
      namaAplikasi: saved?.namaAplikasi && saved.namaAplikasi !== 'Catatan Guru' ? saved.namaAplikasi : initialAppConfig.namaAplikasi,
      deskripsiAplikasi: saved?.deskripsiAplikasi && saved.deskripsiAplikasi !== 'Administrasi & Catatan Seorang Guru' ? saved.deskripsiAplikasi : initialAppConfig.deskripsiAplikasi,
      logoAplikasiUrl: effectiveLogo,
    };
  });
  const [dataSekolah, setDataSekolah] = useState<DataSekolah>(() => {
    const saved = loadFromStorage('dataSekolah', initialDataSekolah);
    let storedSchoolLogo = localStorage.getItem('SCHOOL_LOGO_URL');
    let savedLogo = saved?.logoSekolahUrl;
    
    // Clear old unsplash default if it exists
    if (storedSchoolLogo && storedSchoolLogo.includes('unsplash.com/photo-1546410531')) {
      storedSchoolLogo = '';
      localStorage.removeItem('SCHOOL_LOGO_URL');
    }
    if (savedLogo && savedLogo.includes('unsplash.com/photo-1546410531')) {
      savedLogo = '';
    }

    if (saved?.namaSekolah === 'SMA NEGERI 1 MANDIRI') {
      return {
        ...initialDataSekolah,
        logoSekolahUrl: storedSchoolLogo || initialDataSekolah.logoSekolahUrl,
      };
    }

    return {
      ...saved,
      logoSekolahUrl: storedSchoolLogo || savedLogo || initialDataSekolah.logoSekolahUrl,
    };
  });
  const [profilGuru, setProfilGuru] = useState<ProfilGuru>(() => {
    const saved = loadFromStorage('profilGuru', initialProfilGuru);
    let savedFoto = saved?.fotoProfilUrl;
    
    // Clear old unsplash default if it exists
    if (savedFoto && savedFoto.includes('unsplash.com/photo-1534528741775')) {
      savedFoto = '';
    }

    if (saved?.namaGuru === 'Budi Raharjo, S.Pd., M.T.') {
      return {
        ...initialProfilGuru,
        fotoProfilUrl: savedFoto || initialProfilGuru.fotoProfilUrl,
      };
    }

    return {
      ...saved,
      fotoProfilUrl: savedFoto || initialProfilGuru.fotoProfilUrl,
    };
  });
  const [mapelList, setMapelList] = useState<Mapel[]>(() =>
    loadFromStorage('mapelList', initialMapelList)
  );
  const [kelasList, setKelasList] = useState<Kelas[]>(() =>
    loadFromStorage('kelasList', initialKelasList)
  );
  const [siswaList, setSiswaList] = useState<Siswa[]>(() =>
    loadFromStorage('siswaList', initialSiswaList)
  );
  const [presensiList, setPresensiList] = useState<PresensiRecord[]>(() =>
    sanitizePresensiList(loadFromStorage('presensiList', initialPresensiList))
  );
  const [scheduleList, setScheduleList] = useState<JadwalRecord[]>(() => {
    const stored = loadFromStorage('scheduleList', []);
    if (Array.isArray(stored) && stored.length > 0) {
      return sanitizeScheduleList(stored);
    }
    try {
      const backupStr = localStorage.getItem('catatan_guru_schedule_backup');
      if (backupStr) {
        const backupData = JSON.parse(backupStr);
        if (Array.isArray(backupData) && backupData.length > 0) {
          return sanitizeScheduleList(backupData);
        }
      }
    } catch (e) {}
    return sanitizeScheduleList(initialScheduleList);
  });
  const [scheduleConfig, setScheduleConfig] = useState<ScheduleConfig>(() =>
    sanitizeScheduleConfig(loadFromStorage('scheduleConfig', initialScheduleConfig))
  );
  const [nilaiList, setNilaiList] = useState<NilaiRecord[]>(() =>
    loadFromStorage('nilaiList', initialNilaiList).map((n: NilaiRecord) => ({ ...n, tanggal: formatDateString(n.tanggal) }))
  );
  const [jurnalList, setJurnalList] = useState<JurnalRecord[]>(() =>
    loadFromStorage('jurnalList', initialJurnalList).map((j: JurnalRecord) => ({ ...j, tanggal: formatDateString(j.tanggal) }))
  );

  // Auto-Sync to Google Sheets State
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(() => {
    const stored = localStorage.getItem('catatan_guru_auto_sync');
    return stored !== 'false';
  });
  const [autoSyncStatus, setAutoSyncStatus] = useState<
    'idle' | 'syncing' | 'synced' | 'error' | 'disabled' | 'unconfigured'
  >('idle');
  const [lastSyncedTime, setLastSyncedTime] = useState<string | null>(() => {
    return localStorage.getItem('catatan_guru_last_synced_time') || null;
  });
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const [isFetchingRemote, setIsFetchingRemote] = useState<boolean>(false);

  const isInitialMount = useRef(true);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Copy code feedback state
  const [copiedGs, setCopiedGs] = useState(false);
  const [copiedHtml, setCopiedHtml] = useState(false);

  // Sync dark mode class with <html> element
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme_mode', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme_mode', 'light');
    }
  }, [darkMode]);

  // Pastikan favicon browser tetap menggunakan aset favicon resmi (bukan banner logo aplikasi)
  useEffect(() => {
    ensureStandardFavicons();
  }, []);

  // Persist to local storage on changes
  useEffect(() => {
    saveToStorage('appConfig', appConfig);
    if (appConfig?.logoAplikasiUrl) {
      localStorage.setItem('APP_LOGO_URL', appConfig.logoAplikasiUrl);
    }
  }, [appConfig]);

  useEffect(() => {
    saveToStorage('dataSekolah', dataSekolah);
    if (dataSekolah?.logoSekolahUrl) {
      localStorage.setItem('SCHOOL_LOGO_URL', dataSekolah.logoSekolahUrl);
    }
  }, [dataSekolah]);

  useEffect(() => {
    saveToStorage('profilGuru', profilGuru);
  }, [profilGuru]);

  useEffect(() => {
    saveToStorage('mapelList', mapelList);
  }, [mapelList]);

  useEffect(() => {
    saveToStorage('kelasList', kelasList);
  }, [kelasList]);

  useEffect(() => {
    saveToStorage('siswaList', siswaList);
  }, [siswaList]);

  useEffect(() => {
    saveToStorage('presensiList', presensiList);
  }, [presensiList]);

  useEffect(() => {
    saveToStorage('scheduleList', scheduleList);
  }, [scheduleList]);

  useEffect(() => {
    saveToStorage('scheduleConfig', scheduleConfig);
  }, [scheduleConfig]);

  useEffect(() => {
    saveToStorage('nilaiList', nilaiList);
  }, [nilaiList]);

  useEffect(() => {
    saveToStorage('jurnalList', jurnalList);
  }, [jurnalList]);

  // Toast helper
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  // Toggle Auto-Sync
  const handleToggleAutoSync = () => {
    const next = !autoSyncEnabled;
    setAutoSyncEnabled(next);
    localStorage.setItem('catatan_guru_auto_sync', String(next));
    showToast(
      next
        ? 'Auto-Sync Google Sheets Diaktifkan. Perubahan data akan otomatis tersimpan.'
        : 'Auto-Sync Google Sheets Dinonaktifkan.',
      'success'
    );
  };

  // Fetch Remote Data (Pull latest from Google Sheets for multi-device sync)
  const handleFetchRemoteData = async (silent = false) => {
    const gasUrl = getStoredGasUrl();
    const activeSheetId = localStorage.getItem('catatan_guru_active_sheet_id');
    const token = getAccessToken();

    if (!gasUrl && (!activeSheetId || !token)) {
      if (!silent) showToast('Silakan atur URL Web App GAS atau Google OAuth terlebih dahulu.', 'error');
      setAutoSyncStatus('unconfigured');
      return;
    }

    if (!silent) setIsFetchingRemote(true);

    try {
      let remoteData: any = null;

      if (gasUrl) {
        remoteData = await loadAppDataFromGasUrl(gasUrl);
      } else if (activeSheetId && token) {
        remoteData = await importFromGoogleSheets(activeSheetId, token);
      }

      if (remoteData) {
        if (remoteData.dataSekolah) {
          setDataSekolah((prev) => ({
            ...remoteData.dataSekolah,
            logoSekolahUrl: remoteData.dataSekolah.logoSekolahUrl || prev.logoSekolahUrl || '',
          }));
        }
        if (remoteData.profilGuru) {
          setProfilGuru((prev) => ({
            ...remoteData.profilGuru,
            fotoProfilUrl: remoteData.profilGuru.fotoProfilUrl || prev.fotoProfilUrl || '',
          }));
        }
        if (remoteData.mapelList && Array.isArray(remoteData.mapelList)) {
          if (remoteData.mapelList.length > 0 || !silent) setMapelList(remoteData.mapelList);
        }
        if (remoteData.kelasList && Array.isArray(remoteData.kelasList)) {
          if (remoteData.kelasList.length > 0 || !silent) setKelasList(remoteData.kelasList);
        }
        if (remoteData.siswaList && Array.isArray(remoteData.siswaList)) {
          if (remoteData.siswaList.length > 0 || !silent) setSiswaList(remoteData.siswaList);
        }
        if (remoteData.presensiList && Array.isArray(remoteData.presensiList)) {
          if (remoteData.presensiList.length > 0 || !silent) setPresensiList(sanitizePresensiList(remoteData.presensiList));
        }
        if (remoteData.scheduleList && Array.isArray(remoteData.scheduleList)) {
          if (remoteData.scheduleList.length > 0) {
            const sanitized = sanitizeScheduleList(remoteData.scheduleList);
            setScheduleList(sanitized);
            saveToStorage('scheduleList', sanitized);
            localStorage.setItem('catatan_guru_schedule_backup', JSON.stringify(sanitized));
          } else if (!silent) {
            // Only clear if explicitly requested by non-silent sync
            setScheduleList([]);
            saveToStorage('scheduleList', []);
          }
        }
        if (remoteData.scheduleConfig) {
          setScheduleConfig(sanitizeScheduleConfig(remoteData.scheduleConfig));
        }
        if (remoteData.nilaiList && Array.isArray(remoteData.nilaiList)) {
          if (remoteData.nilaiList.length > 0 || !silent) setNilaiList(remoteData.nilaiList.map((n: NilaiRecord) => ({ ...n, tanggal: formatDateString(n.tanggal) })));
        }
        if (remoteData.jurnalList && Array.isArray(remoteData.jurnalList)) {
          if (remoteData.jurnalList.length > 0 || !silent) setJurnalList(remoteData.jurnalList.map((j: JurnalRecord) => ({ ...j, tanggal: formatDateString(j.tanggal) })));
        }
        if (remoteData.appConfig) {
          setAppConfig((prev) => ({
            ...remoteData.appConfig,
            logoAplikasiUrl: remoteData.appConfig.logoAplikasiUrl || prev.logoAplikasiUrl || DEFAULT_APP_LOGO,
          }));
          
          if (remoteData.appConfig.customBgImage !== undefined) {
            setCustomBgImage(remoteData.appConfig.customBgImage);
            if (remoteData.appConfig.customBgImage) {
              localStorage.setItem('app_custom_bg_image', remoteData.appConfig.customBgImage);
            } else {
              localStorage.removeItem('app_custom_bg_image');
            }
          }
          if (remoteData.appConfig.customBgStyle) {
            setCustomBgStyle(remoteData.appConfig.customBgStyle as any);
            localStorage.setItem('app_custom_bg_style', remoteData.appConfig.customBgStyle);
          }
          if (remoteData.appConfig.customBgOpacity !== undefined && !isNaN(remoteData.appConfig.customBgOpacity)) {
            setCustomBgOpacity(remoteData.appConfig.customBgOpacity);
            localStorage.setItem('app_custom_bg_opacity', remoteData.appConfig.customBgOpacity.toString());
            document.documentElement.style.setProperty('--bg-opacity', remoteData.appConfig.customBgOpacity.toString());
          }
        }

        const timeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        setLastSyncedTime(timeStr);
        localStorage.setItem('catatan_guru_last_synced_time', timeStr);
        setAutoSyncStatus('synced');
        setLastSyncError(null);
        if (!silent) showToast('Berhasil menarik data terkini dari Google Sheets', 'success');
      } else if (!silent) {
        showToast('Belum ada data tersimpan di Google Sheets.', 'error');
      }
    } catch (err: any) {
      console.error('Fetch remote data error:', err);
      if (!silent) showToast(`Gagal menarik data dari Google Sheets: ${err?.message || 'Error'}`, 'error');
      setAutoSyncStatus('error');
      setLastSyncError(err?.message || 'Gagal memuat data remote');
    } finally {
      if (!silent) setIsFetchingRemote(false);
    }
  };

  // Synchronize Jadwal Mengajar specifically via GAS Web App
  const fetchJadwalMengajarFromGas = async (silent = true) => {
    const gasUrl = getStoredGasUrl();
    if (!gasUrl) return;

    try {
      const fetchedData = await getJadwalMengajarFromGasUrl(gasUrl);
      if (fetchedData && Array.isArray(fetchedData)) {
        if (fetchedData.length > 0) {
          const sanitized = sanitizeScheduleList(fetchedData);
          setScheduleList(sanitized);
          saveToStorage('scheduleList', sanitized);
          localStorage.setItem('catatan_guru_schedule_backup', JSON.stringify(sanitized));
          if (!silent) {
            showToast(`Data Jadwal Mengajar (${sanitized.length} sesi) berhasil diambil dari Google Sheets!`, 'success');
          }
        } else {
          // If remote is empty, NEVER overwrite local schedules in silent mode!
          const currentLocal = loadFromStorage('scheduleList', []);
          if (currentLocal && currentLocal.length > 0) {
            console.warn('Remote Jadwal is empty, keeping local schedule count:', currentLocal.length);
            // Push local schedules to remote to repair empty spreadsheet
            saveJadwalMengajarToGasUrl(gasUrl, currentLocal).catch((e) => console.warn('Repair remote sync failed:', e));
          } else if (!silent) {
            showToast('Belum ada data jadwal tersimpan di Google Sheets.', 'info');
          }
        }
      }
    } catch (err) {
      console.error('Failed to fetch Jadwal Mengajar from GAS:', err);
      if (!silent) {
        showToast('Gagal mengambil data Jadwal Mengajar dari Google Sheets.', 'error');
      }
    }
  };

  const handleSaveScheduleList = async (newList: JadwalRecord[]) => {
    // 1. Optimistic UI update
    setScheduleList(newList);

    // 2. Save state to localStorage & persistent safety backup
    saveToStorage('scheduleList', newList);
    if (newList.length > 0) {
      localStorage.setItem('catatan_guru_schedule_backup', JSON.stringify(newList));
    }

    // 3. Send POST request to GAS Web App URL
    const gasUrl = getStoredGasUrl();
    if (gasUrl) {
      try {
        const res = await saveJadwalMengajarToGasUrl(gasUrl, newList, true);
        if (res && res.status === 'success') {
          const timeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          setAutoSyncStatus('synced');
          setLastSyncedTime(timeStr);
          localStorage.setItem('catatan_guru_last_synced_time', timeStr);
        }
      } catch (err: any) {
        console.error('Error auto-syncing Jadwal Mengajar to GAS:', err);
        showToast('Gagal menyinkronkan Jadwal Mengajar ke Google Sheets: ' + (err?.message || 'Error'), 'error');
      }
    }
  };

  // Initial Boot & Window Focus Remote Sync
  useEffect(() => {
    handleFetchRemoteData(true);

    const onFocus = () => {
      const gasUrl = getStoredGasUrl();
      const activeSheetId = localStorage.getItem('catatan_guru_active_sheet_id');
      if (gasUrl || activeSheetId) {
        handleFetchRemoteData(true);
      }
    };

    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  // Debounced Auto-Sync on state changes
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    if (!autoSyncEnabled) {
      setAutoSyncStatus('disabled');
      return;
    }

    const gasUrl = getStoredGasUrl();
    const activeSheetId = localStorage.getItem('catatan_guru_active_sheet_id');
    const token = getAccessToken();

    if (!gasUrl && (!activeSheetId || !token)) {
      setAutoSyncStatus('unconfigured');
      return;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(async () => {
      setAutoSyncStatus('syncing');

      const payload = {
        dataSekolah,
        profilGuru,
        mapelList,
        kelasList,
        siswaList,
        presensiList,
        scheduleList,
        scheduleConfig,
        nilaiList,
        jurnalList,
        appConfig: {
          ...appConfig,
          customBgImage,
          customBgStyle,
          customBgOpacity
        },
      };

      try {
        let success = false;
        let msg = '';

        if (activeSheetId && token) {
          await exportToGoogleSheets(activeSheetId, token, payload);
          success = true;
          msg = 'Berhasil disinkronkan ke Google Sheets';
        } else if (gasUrl) {
          const result = await saveAppDataToGasUrl(gasUrl, payload);
          success = result.status === 'success';
          msg = result.message;
        }

        if (success) {
          const timeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          setAutoSyncStatus('synced');
          setLastSyncedTime(timeStr);
          localStorage.setItem('catatan_guru_last_synced_time', timeStr);
          setLastSyncError(null);
        } else {
          setAutoSyncStatus('error');
          setLastSyncError(msg || 'Gagal mengirim data ke Google Sheets');
        }
      } catch (err: any) {
        console.error('Auto sync error:', err);
        setAutoSyncStatus('error');
        setLastSyncError(err?.message || 'Kesalahan jaringan saat auto-sync');
      }
    }, 1500);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [
    dataSekolah,
    profilGuru,
    mapelList,
    kelasList,
    siswaList,
    presensiList,
    scheduleList,
    scheduleConfig,
    nilaiList,
    jurnalList,
    appConfig,
    customBgImage,
    customBgStyle,
    customBgOpacity,
    autoSyncEnabled,
  ]);

  // Google Spreadsheet Manual Sync
  const handleSyncData = async () => {
    setIsSyncing(true);
    const allPayload = {
      dataSekolah,
      profilGuru,
      mapelList,
      kelasList,
      siswaList,
      presensiList,
      scheduleList,
      scheduleConfig,
      nilaiList,
      jurnalList,
      appConfig: {
        ...appConfig,
        customBgImage,
        customBgStyle,
        customBgOpacity
      },
    };

    try {
      const gasUrl = getStoredGasUrl();
      const activeSheetId = localStorage.getItem('catatan_guru_active_sheet_id');
      const token = getAccessToken();

      let success = false;
      let msg = '';

      if (activeSheetId && token) {
        await exportToGoogleSheets(activeSheetId, token, allPayload);
        success = true;
        msg = 'Berhasil disinkronkan ke Google Sheets';
      } else if (gasUrl) {
        const result = await saveAppDataToGasUrl(gasUrl, allPayload);
        success = result.status === 'success';
        msg = result.message || 'Berhasil disinkronkan ke Google Sheets via Apps Script';
      } else {
        const res = await saveAllAppDataToGas(allPayload);
        success = res.success;
        msg = res.message;
      }

      if (success) {
        const timeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        setAutoSyncStatus('synced');
        setLastSyncedTime(timeStr);
        localStorage.setItem('catatan_guru_last_synced_time', timeStr);
        showToast(msg, 'success');
      } else {
        showToast(`Sinkronisasi disimpan di penyimpanan lokal browser`, 'success');
      }
    } catch (err: any) {
      console.error('Manual sync error:', err);
      showToast(err.message || 'Terjadi kesalahan saat sinkronisasi', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const copyToClipboard = (text: string, type: 'gs' | 'html') => {
    navigator.clipboard.writeText(text);
    if (type === 'gs') {
      setCopiedGs(true);
      setTimeout(() => setCopiedGs(false), 2000);
    } else {
      setCopiedHtml(true);
      setTimeout(() => setCopiedHtml(false), 2000);
    }
    showToast('Kode berhasil disalin ke clipboard!', 'success');
  };

  const getCustomBgInlineStyle = (): React.CSSProperties => {
    if (!customBgImage) return {};
    const base: React.CSSProperties = {
      backgroundImage: `url(${customBgImage})`,
      opacity: customBgOpacity,
    };

    switch (customBgStyle) {
      case 'cover':
        return { ...base, backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' };
      case 'fill':
        return { ...base, backgroundSize: '100% 100%', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' };
      case 'stretch':
        return { ...base, backgroundSize: '100% 100%', backgroundPosition: '0 0', backgroundRepeat: 'no-repeat' };
      case 'center':
        return { ...base, backgroundSize: 'auto', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' };
      case 'contain':
        return { ...base, backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' };
      case 'repeat':
        return { ...base, backgroundSize: 'auto', backgroundPosition: '0 0', backgroundRepeat: 'repeat' };
      default:
        return { ...base, backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' };
    }
  };

  return (
    <div className={`h-screen w-screen text-slate-900 dark:text-slate-100 flex flex-col font-sans antialiased overflow-hidden relative z-0 ${
      visualStyle === 'solid' ? 'bg-[#F9FAFC] dark:bg-slate-950' : 'bg-slate-50 dark:bg-slate-950'
    }`}>
      {/* Custom Background Image Layer */}
      {customBgImage && (
        <div
          className="fixed inset-0 pointer-events-none -z-20 transition-all duration-300"
          style={getCustomBgInlineStyle()}
        />
      )}

      {/* Glassmorphism Abstract Background */}
      {visualStyle !== 'solid' && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none -z-10">
          <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-400/20 dark:bg-blue-600/20 rounded-full blur-[100px]" />
          <div className="absolute top-[20%] right-[-10%] w-[40%] h-[40%] bg-cyan-400/20 dark:bg-cyan-500/20 rounded-full blur-[100px]" />
          <div className="absolute bottom-[-10%] left-[20%] w-[60%] h-[60%] bg-violet-400/20 dark:bg-violet-600/20 rounded-full blur-[120px]" />
        </div>
      )}
      {/* Toast Notification (Fixed Position) */}
      {toast && (
        <div className="fixed bottom-12 right-8 z-50 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xl rounded-2xl p-4 flex items-center gap-4 border-l-4 border-l-violet-600 transition-all animate-in fade-in slide-in-from-bottom-5 duration-300">
          <div className="w-10 h-10 bg-violet-100 dark:bg-violet-900/50 rounded-full flex items-center justify-center text-violet-600 dark:text-violet-400 shrink-0">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-violet-600 dark:text-violet-400" />
            ) : toast.type === 'info' ? (
              <AlertCircle className="w-5 h-5 text-blue-500" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-500" />
            )}
          </div>
          <div>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
              {toast.type === 'success' ? 'Sukses' : toast.type === 'info' ? 'Informasi' : 'Perhatian'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{toast.message}</p>
          </div>
          <button
            onClick={() => setToast(null)}
            className="ml-4 text-slate-300 hover:text-slate-600 dark:hover:text-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Centered App Wrapper */}
      <div className="w-full max-w-[1440px] mx-auto flex gap-0 lg:gap-6 lg:p-6 h-full relative">
        {/* Navigation Sidebar */}
        <Sidebar
          appConfig={appConfig}
          sekolah={dataSekolah}
          activeTab={activeTab}
          onSelectTab={handleNavigateTab}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          isOpenMobile={isOpenMobile}
          setIsOpenMobile={setIsOpenMobile}
          visualStyle={visualStyle}
        />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full lg:overflow-visible overflow-hidden relative">
        {/* Header Bar */}
        <div className="shrink-0 z-40" style={{ scrollbarGutter: 'stable' }}>
        <Header
          appConfig={appConfig}
          dataSekolah={dataSekolah}
          profilGuru={profilGuru}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode(!darkMode)}
          setActiveTab={handleNavigateTab}
          onSyncData={handleSyncData}
          isSyncing={isSyncing}
          autoSyncStatus={autoSyncStatus}
          autoSyncEnabled={autoSyncEnabled}
          lastSyncedTime={lastSyncedTime}
          onToggleAutoSync={handleToggleAutoSync}
          onFetchRemoteData={() => handleFetchRemoteData(false)}
          isFetchingRemote={isFetchingRemote}
          onToggleMobileMenu={() => setIsOpenMobile((prev) => !prev)}
          visualStyle={visualStyle}
        />
        </div>

        {/* Page Views Routing */}
        <div className="flex-1 w-full h-full overflow-y-auto no-scrollbar lg:overflow-visible lg:flex lg:flex-col lg:min-h-0 lg:h-auto">
          <main className="w-full h-full p-4 pb-32 lg:p-0 lg:mt-6 lg:flex-1 lg:min-h-0 lg:flex lg:flex-col lg:h-full lg:overflow-visible">
            {/* Main Content Container */}
            <div className={`w-full p-0 lg:p-8 transition-all lg:min-h-0 lg:h-full lg:flex-1 flex flex-col overflow-x-hidden overflow-y-visible lg:overflow-hidden relative z-10 ${
              visualStyle === 'solid'
                ? 'lg:bg-white lg:dark:bg-slate-900 lg:rounded-2xl lg:border lg:border-gray-200 lg:dark:border-slate-800 lg:shadow-sm'
                : 'lg:bg-white/10 lg:dark:bg-slate-900/10 lg:backdrop-blur-xl lg:rounded-2xl lg:border lg:border-white/20 lg:shadow-lg'
            }`}>
              <div className="w-full min-h-0 flex-1 flex flex-col justify-between lg:overflow-y-auto no-scrollbar lg:pr-1">
                <div className="w-full">
                  <Routes>
                    {/* Root Redirect */}
                    <Route path="/" element={<Navigate to="/dashboard" replace />} />

                    {/* 1. Dashboard */}
                    <Route
                      path="/dashboard"
                      element={
                        <Dashboard
                          dataSekolah={dataSekolah}
                          profilGuru={profilGuru}
                          siswaList={siswaList}
                          kelasList={kelasList}
                          mapelList={mapelList}
                          presensiList={presensiList}
                          scheduleList={scheduleList}
                          scheduleConfig={scheduleConfig}
                          nilaiList={nilaiList}
                          jurnalList={jurnalList}
                          onNavigate={handleNavigateTab}
                          autoSyncStatus={autoSyncStatus}
                          lastSyncedTime={lastSyncedTime}
                          autoSyncEnabled={autoSyncEnabled}
                          onFetchRemoteData={() => handleFetchRemoteData(false)}
                          darkMode={darkMode}
                          isDarkMode={darkMode}
                          visualStyle={visualStyle}
                        />
                      }
                    />

                    {/* 2. Data Sekolah */}
                    <Route
                      path="/data-sekolah"
                      element={
                        <DataSekolahView
                          dataSekolah={dataSekolah}
                          onSaveDataSekolah={setDataSekolah}
                          showToast={showToast}
                        />
                      }
                    />

                    {/* 3. Profil Guru */}
                    <Route
                      path="/profil-guru"
                      element={
                        <ProfilGuruView
                          profilGuru={profilGuru}
                          onSaveProfilGuru={setProfilGuru}
                          showToast={showToast}
                        />
                      }
                    />

                    {/* 4. Data Mapel */}
                    <Route
                      path="/data-mapel"
                      element={
                        <DataMapelView
                          mapelList={mapelList}
                          onSaveMapelList={setMapelList}
                          showToast={showToast}
                        />
                      }
                    />

                    {/* 5. Data Kelas */}
                    <Route
                      path="/data-kelas"
                      element={
                        <DataKelasView
                          kelasList={kelasList}
                          siswaList={siswaList}
                          onSaveKelasList={setKelasList}
                          onSaveSiswaList={setSiswaList}
                          showToast={showToast}
                        />
                      }
                    />

                    {/* 6. Data Siswa */}
                    <Route
                      path="/data-siswa"
                      element={
                        <DataSiswaView
                          siswaList={siswaList}
                          kelasList={kelasList}
                          presensiList={presensiList}
                          nilaiList={nilaiList}
                          onSaveSiswaList={setSiswaList}
                          showToast={showToast}
                        />
                      }
                    />

                    {/* 7. Jadwal */}
                    <Route
                      path="/jadwal"
                      element={
                        <JadwalMengajarView
                          scheduleList={scheduleList}
                          scheduleConfig={scheduleConfig}
                          siswaList={siswaList}
                          kelasList={kelasList}
                          mapelList={mapelList}
                          presensiList={presensiList}
                          jurnalList={jurnalList}
                          onSaveScheduleList={handleSaveScheduleList}
                          onSaveScheduleConfig={setScheduleConfig}
                          onSavePresensiList={setPresensiList}
                          onSaveJurnalList={setJurnalList}
                          showToast={showToast}
                          visualStyle={visualStyle}
                          namaGuru={profilGuru.namaGuru}
                          nipGuru={profilGuru.nip}
                          namaSekolah={dataSekolah.namaSekolah}
                        />
                      }
                    />

                    {/* 8. Presensi */}
                    <Route
                      path="/presensi"
                      element={
                        <PresensiSiswaView
                          presensiList={presensiList}
                          siswaList={siswaList}
                          kelasList={kelasList}
                          mapelList={mapelList}
                          onSavePresensiList={setPresensiList}
                          showToast={showToast}
                        />
                      }
                    />

                    {/* 9. Nilai */}
                    <Route
                      path="/nilai"
                      element={
                        <NilaiSiswaView
                          nilaiList={nilaiList}
                          siswaList={siswaList}
                          kelasList={kelasList}
                          mapelList={mapelList}
                          onSaveNilaiList={setNilaiList}
                          showToast={showToast}
                        />
                      }
                    />

                    {/* 10. Jurnal */}
                    <Route
                      path="/jurnal"
                      element={
                        <JurnalGuruView
                          jurnalList={jurnalList}
                          mapelList={mapelList}
                          kelasList={kelasList}
                          onSaveJurnalList={setJurnalList}
                          showToast={showToast}
                        />
                      }
                    />

                    {/* Modul Wali Kelas */}
                    <Route
                      path="/wali-kelas/*"
                      element={
                        <WaliKelasRootView
                          kelasList={kelasList}
                          siswaList={siswaList}
                          profilGuru={profilGuru}
                          defaultSemester={scheduleConfig.semester}
                          showToast={showToast}
                          onUnsavedChangesChange={handleUnsavedWaliKelasChange}
                          onRequestGuardedNavigation={requestGuardedNavigation}
                        />
                      }
                    />

                    {/* 11. Setting Hub */}
                    <Route
                      path="/setting"
                      element={<SettingMenu onNavigate={handleNavigateTab} />}
                    />

                    {/* 12. Appearance & Layout */}
                    <Route
                      path="/setting/tampilan"
                      element={
                        <AppearanceLayout
                          darkMode={darkMode}
                          setDarkMode={setDarkMode}
                          onToggleDarkMode={() => setDarkMode(!darkMode)}
                          onShowToast={showToast}
                        />
                      }
                    />

                    {/* 13. Google Sheets API */}
                    <Route
                      path="/setting/google-sheets"
                      element={
                        <GoogleSheetsView
                          dataSekolah={dataSekolah}
                          profilGuru={profilGuru}
                          mapelList={mapelList}
                          kelasList={kelasList}
                          siswaList={siswaList}
                          presensiList={presensiList}
                          nilaiList={nilaiList}
                          jurnalList={jurnalList}
                          onImportData={(data) => {
                            if (data.dataSekolah) setDataSekolah(data.dataSekolah);
                            if (data.profilGuru) setProfilGuru(data.profilGuru);
                            if (data.mapelList && data.mapelList.length > 0) setMapelList(data.mapelList);
                            if (data.kelasList && data.kelasList.length > 0) setKelasList(data.kelasList);
                            if (data.siswaList && data.siswaList.length > 0) setSiswaList(data.siswaList);
                            if (data.scheduleList && data.scheduleList.length > 0)
                              setScheduleList(sanitizeScheduleList(data.scheduleList));
                            if (data.scheduleConfig)
                              setScheduleConfig(sanitizeScheduleConfig(data.scheduleConfig));
                          }}
                          showToast={showToast}
                          autoSyncEnabled={autoSyncEnabled}
                          onToggleAutoSync={handleToggleAutoSync}
                          autoSyncStatus={autoSyncStatus}
                          lastSyncedTime={lastSyncedTime}
                        />
                      }
                    />

                    {/* 14. Panduan Deployment */}
                    <Route
                      path="/setting/deployment"
                      element={
                        <GasDeployView
                          copiedGs={copiedGs}
                          copiedHtml={copiedHtml}
                          copyToClipboard={copyToClipboard}
                        />
                      }
                    />

                    {/* 15. Menu Administrasi */}
                    <Route
                      path="/administrasi"
                      element={<AdministrasiMenu onNavigate={handleNavigateTab} />}
                    />

                    {/* 16. Menu Akademik */}
                    <Route
                      path="/akademik"
                      element={<AkademikMenu onNavigate={handleNavigateTab} />}
                    />

                    {/* Aliases for backwards compatibility */}
                    <Route path="/profil" element={<Navigate to="/profil-guru" replace />} />
                    <Route path="/data-guru" element={<Navigate to="/profil-guru" replace />} />
                    <Route path="/tampilan" element={<Navigate to="/setting/tampilan" replace />} />
                    <Route path="/google-sheets" element={<Navigate to="/setting/google-sheets" replace />} />
                    <Route path="/panduan-gas" element={<Navigate to="/setting/deployment" replace />} />

                    {/* 404 Catch-All Route */}
                    <Route path="*" element={<NotFoundView />} />
                  </Routes>
                </div>

              {/* Footer Text */}
              <div className="mt-12 pt-6 border-t border-white/20 dark:border-white/10 flex flex-col items-center justify-center text-center space-y-1 shrink-0">
                <p className="text-xs font-semibold text-black dark:text-white">
                  © 2026 Teacheers. Dari guru untuk guru
                </p>
                <p className="text-[11px] font-medium text-black/70 dark:text-white/70">
                  Developed by Usman Abdullah
                </p>
              </div>
            </div>
            </div>
          </main>

        <BottomTabBar activeTab={activeTab} onSelectTab={handleNavigateTab} />
        </div>
      </div>
      </div>

      {/* Modal Konfirmasi Navigasi: Perubahan Presensi Wali Kelas Belum Disimpan */}
      <dialog
        ref={unsavedNavDialogRef}
        onClose={() => setPendingNavAction(null)}
        onCancel={(e) => {
          e.preventDefault();
          setPendingNavAction(null);
        }}
        onClick={(e) => {
          if (e.target === unsavedNavDialogRef.current) {
            setPendingNavAction(null);
          }
        }}
        className="backdrop:bg-[rgba(15,23,42,0.3)] backdrop:backdrop-blur-[3px] bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md max-h-[90vh] overflow-hidden shadow-2xl p-0 m-auto outline-none"
      >
        <div className="flex flex-col max-h-[90vh]">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 className="text-sm sm:text-base font-bold">
                Perubahan Belum Disimpan
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setPendingNavAction(null)}
              aria-label="Tutup konfirmasi navigasi"
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 space-y-2">
            <p>
              Anda memiliki perubahan presensi harian yang belum disimpan.
            </p>
            <p>
              Jika berpindah halaman sekarang, perubahan tersebut akan dibuang.
            </p>
          </div>
          <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingNavAction(null)}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Tetap di Halaman Ini
            </button>
            <button
              type="button"
              onClick={confirmDiscardAndNavigate}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
            >
              Buang &amp; Pindah Halaman
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

export default App;
