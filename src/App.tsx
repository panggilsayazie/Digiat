import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  Bell,
  BookOpen,
  CheckCheck,
  Copy,
  DatabaseBackup,
  History,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut } from './lib/firebase';
import type {
  BootstrapPayload,
  NavPage,
  TaskItem,
  TaskStatus,
} from './types/school';
import { ROLE_LABEL, formatDateTimeId, isAdminRole } from './utils/schoolHelpers';
import { DigiatLogo } from './components/DigiatLogo';
import { LoginScreen } from './components/LoginScreen';
import { OverviewView } from './components/OverviewView';
import { CurriculumView } from './components/CurriculumView';
import { StudentAffairsView } from './components/StudentAffairsView';
import { GuruPicView } from './components/GuruPicView';
import { TaskTrackerView } from './components/TaskTrackerView';
import { AnalyticsView } from './components/AnalyticsView';
import { TemplatesView } from './components/TemplatesView';
import { AuditNotificationsView } from './components/AuditNotificationsView';
import { BackupRestoreView } from './components/BackupRestoreView';
import { SchoolSettingsView } from './components/SchoolSettingsView';
import { UserManagementView } from './components/UserManagementView';
import { TaskModal } from './components/TaskModal';

interface NavItemDef {
  id: NavPage;
  label: string;
  Icon: typeof LayoutDashboard;
  adminOnly?: boolean;
}

const NAV_GROUPS: { label: string; items: NavItemDef[] }[] = [
  {
    label: 'Ringkasan',
    items: [{ id: 'overview', label: 'Dashboard Eksekutif', Icon: LayoutDashboard }],
  },
  {
    label: 'Workspace Divisi',
    items: [
      { id: 'kurikulum', label: 'Kurikulum', Icon: BookOpen, adminOnly: true },
      { id: 'kesiswaan', label: 'Kesiswaan', Icon: Users, adminOnly: true },
      { id: 'guru_pic', label: 'Guru & PIC Kegiatan', Icon: UserCog, adminOnly: true },
    ],
  },
  {
    label: 'Operasional & Laporan',
    items: [
      { id: 'tracker', label: 'Task & Project Tracker', Icon: KanbanSquare },
      { id: 'analytics', label: 'Laporan & Analitik', Icon: BarChart3 },
      { id: 'templates', label: 'Template Program', Icon: Copy, adminOnly: true },
      { id: 'audit', label: 'Audit & Pengingat', Icon: History, adminOnly: true },
    ],
  },
  {
    label: 'Pengaturan & Sistem',
    items: [
      { id: 'settings', label: 'Identitas Sekolah', Icon: Settings, adminOnly: true },
      { id: 'backup', label: 'Backup & Restore', Icon: DatabaseBackup, adminOnly: true },
      { id: 'users', label: 'Manajemen Akun', Icon: ShieldCheck, adminOnly: true },
    ],
  },
];

const VIEWER_ALLOWED_PAGES: NavPage[] = ['overview', 'tracker', 'analytics'];

const PAGE_TITLES: Record<NavPage, { section: string; title: string }> = {
  overview: { section: 'Ringkasan', title: 'Dashboard Eksekutif' },
  kurikulum: { section: 'Workspace Divisi', title: 'Kurikulum' },
  kesiswaan: { section: 'Workspace Divisi', title: 'Kesiswaan' },
  guru_pic: { section: 'Workspace Divisi', title: 'Guru & PIC Kegiatan' },
  tracker: { section: 'Operasional', title: 'Task & Project Tracker' },
  analytics: { section: 'Laporan', title: 'Laporan & Analitik' },
  templates: { section: 'Pendukung', title: 'Template Program Kerja' },
  audit: { section: 'Pendukung', title: 'Audit Trail & Pengingat' },
  settings: { section: 'Pengaturan', title: 'Identitas Sekolah' },
  backup: { section: 'Sistem', title: 'Backup & Restore Data' },
  users: { section: 'Sistem', title: 'Manajemen Akun Admin' },
};

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('digiat-theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [page, setPage] = useState<NavPage>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskModalMode, setTaskModalMode] = useState<'create' | 'edit'>('create');
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [editingInitialStatus, setEditingInitialStatus] = useState<TaskStatus | undefined>(undefined);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem('digiat-theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  const toggleTheme = useCallback(() => setIsDark((prev) => !prev), []);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3500);
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/bootstrap');
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'Gagal memuat data workspace DIGIAT.');
      }
      const payload = (await res.json()) as BootstrapPayload;
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data sekolah.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        void loadWorkspace();
      } else {
        setData(null);
        setPage('overview');
      }
    });
    return unsub;
  }, [loadWorkspace]);

  const canEdit = isAdminRole(data?.user.role);

  useEffect(() => {
    if (data && !canEdit && !VIEWER_ALLOWED_PAGES.includes(page)) {
      setPage('overview');
    }
  }, [data, canEdit, page]);

  const visibleNavGroups = useMemo(() => {
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => (canEdit ? true : !item.adminOnly)),
    })).filter((group) => group.items.length > 0);
  }, [canEdit]);

  const apiMutate = useCallback(
    async (url: string, init: RequestInit, successMsg?: string) => {
      const res = await authFetch(url, init);
      const body = (await res.json().catch(() => ({}))) as { error?: string; conflictCount?: number };
      if (!res.ok) {
        throw new Error(body.error ?? 'Terjadi kesalahan saat menyimpan data.');
      }
      await loadWorkspace();
      if (successMsg) notify(successMsg);
      return body;
    },
    [loadWorkspace, notify],
  );

  const handleExportJson = useCallback(async () => {
    const res = await authFetch('/api/backup/export');
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(body.error ?? 'Gagal mengekspor cadangan database.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `digiat-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify('Berkas cadangan JSON berhasil diunduh.');
  }, [notify]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f8fa] dark:bg-[#0b1120] text-sm text-slate-500 dark:text-slate-400">
        Memuat sesi DIGIAT...
      </div>
    );
  }

  if (!authUser) {
    return <LoginScreen isDark={isDark} onToggleTheme={toggleTheme} />;
  }

  const unreadCount = data?.notifications.filter((n) => !n.isRead).length ?? 0;
  const pageInfo = PAGE_TITLES[page];
  const schoolName = data?.schoolSettings.schoolName ?? 'DIGIAT';
  const schoolLogo = data?.schoolSettings.logoDataUrl ?? null;
  const dashboardBg = data?.schoolSettings.dashboardBgDataUrl ?? null;

  const openCreateTask = () => {
    if (!canEdit) return;
    setTaskModalMode('create');
    setEditingTask(null);
    setEditingInitialStatus(undefined);
    setTaskModalOpen(true);
  };

  const openEditTask = (task: TaskItem, initialStatus?: TaskStatus) => {
    setTaskModalMode('edit');
    setEditingTask(task);
    setEditingInitialStatus(initialStatus);
    setTaskModalOpen(true);
  };

  const handleDeleteTask = async (id: number) => {
    if (!canEdit) return;
    try {
      await apiMutate(`/api/tasks/${id}`, { method: 'DELETE' }, 'Tugas dihapus.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus tugas.');
    }
  };

  return (
    <div className="min-h-screen flex bg-[#f6f8fa] dark:bg-[#0b1120] text-slate-900 dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Navigation Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transform transition-transform lg:translate-x-0 lg:static lg:shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {schoolLogo ? (
              <img
                src={schoolLogo}
                alt={schoolName}
                className="w-8 h-8 rounded-lg object-contain border border-slate-200 dark:border-slate-700 bg-white p-0.5 shrink-0"
              />
            ) : (
              <DigiatLogo size={32} showWordmark={false} />
            )}
            <div className="leading-tight min-w-0">
              <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                DIGIAT
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[150px]">
                {schoolName}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            aria-label="Tutup menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {visibleNavGroups.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map(({ id, label, Icon }) => {
                  const active = page === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setPage(id);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-lg transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#0f2942] dark:bg-sky-600 text-white font-medium'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active ? 'text-white' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {data?.user.photoUrl ? (
              <img
                src={data.user.photoUrl}
                alt={data.user.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center shrink-0">
                {(data?.user.displayName ?? authUser.email ?? 'U').slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {data?.user.displayName ?? authUser.displayName ?? authUser.email}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {ROLE_LABEL[data?.user.role ?? 'viewer']}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logOut()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Optional uploaded main menu background with translucent contrast scrim */}
        {dashboardBg && (
          <div className="fixed inset-0 lg:left-64 pointer-events-none z-0 overflow-hidden">
            <img
              src={dashboardBg}
              alt=""
              aria-hidden="true"
              className="w-full h-full object-cover opacity-20 dark:opacity-15"
            />
            <div className="absolute inset-0 bg-[#f6f8fa]/75 dark:bg-[#0b1120]/82" />
          </div>
        )}

        {/* Top Header */}
        <header className="h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500 whitespace-nowrap">
                {pageInfo.section}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <h1 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {pageInfo.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={isDark ? 'Mode Terang' : 'Mode Gelap'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              aria-label="Notifikasi"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white font-mono text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && data && (
              <div className="absolute right-0 top-12 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Notifikasi & Pengingat ({unreadCount})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void apiMutate(
                        '/api/notifications/read-all',
                        { method: 'POST' },
                        'Semua notifikasi ditandai dibaca.',
                      );
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1e4b75] dark:text-sky-400 hover:underline"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Tandai dibaca
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {data.notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        if (!n.isRead) {
                          void apiMutate(`/api/notifications/${n.id}/read`, { method: 'PATCH' });
                        }
                        if (n.relatedTaskId) {
                          const target = data.tasks.find((t) => t.id === n.relatedTaskId);
                          if (target) openEditTask(target);
                        }
                        setNotifOpen(false);
                      }}
                      className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                        n.isRead ? 'opacity-70' : 'bg-slate-50/50 dark:bg-slate-800/30'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{n.title}</div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                        {n.message}
                      </p>
                      <div className="text-[10px] font-mono text-slate-400 dark:text-slate-500 mt-1">
                        {formatDateTimeId(n.createdAt)}
                      </div>
                    </button>
                  ))}
                  {data.notifications.length === 0 && (
                    <div className="p-6 text-center text-xs text-slate-400 dark:text-slate-500">
                      Belum ada notifikasi.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="relative z-10 flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {error && (
            <div className="mb-5 px-4 py-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200 rounded-xl flex items-center justify-between gap-3">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void loadWorkspace()}
                className="text-xs font-semibold text-red-700 dark:text-red-300 underline whitespace-nowrap"
              >
                Coba lagi
              </button>
            </div>
          )}

          {loading && !data ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((k) => (
                  <div
                    key={k}
                    className="h-28 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
            </div>
          ) : data ? (
            <>
              {page === 'overview' && (
                <OverviewView
                  tasks={data.tasks}
                  events={data.calendarEvents}
                  staff={data.staff}
                  canEdit={canEdit}
                  onOpenTask={(t) => openEditTask(t)}
                  onNavigateTracker={() => setPage('tracker')}
                  onCreateEvent={async (payload) => {
                    const body = await apiMutate('/api/events', {
                      method: 'POST',
                      body: JSON.stringify(payload),
                    });
                    if (body.conflictCount && body.conflictCount > 0) {
                      notify('Agenda disimpan — peringatan bentrok jadwal terdeteksi di lokasi yang sama.');
                    } else {
                      notify('Agenda kalender berhasil ditambahkan.');
                    }
                  }}
                  onUpdateEvent={async (id, payload) => {
                    await apiMutate(
                      `/api/events/${id}`,
                      { method: 'PATCH', body: JSON.stringify(payload) },
                      'Agenda kalender diperbarui.',
                    );
                  }}
                  onDeleteEvent={async (id) => {
                    await apiMutate(
                      `/api/events/${id}`,
                      { method: 'DELETE' },
                      'Agenda kalender dihapus.',
                    );
                  }}
                />
              )}

              {page === 'kurikulum' && canEdit && (
                <CurriculumView
                  docs={data.curriculumDocs}
                  assessments={data.assessments}
                  supervisions={data.supervisions}
                  staff={data.staff}
                  onCreateDoc={async (payload) => {
                    await apiMutate(
                      '/api/curriculum-docs',
                      { method: 'POST', body: JSON.stringify(payload) },
                      'Dokumen perangkat ajar ditambahkan.',
                    );
                  }}
                  onUpdateDoc={async (id, patch) => {
                    await apiMutate(
                      `/api/curriculum-docs/${id}`,
                      { method: 'PATCH', body: JSON.stringify(patch) },
                      'Perangkat ajar diperbarui.',
                    );
                  }}
                  onDeleteDoc={async (id) => {
                    await apiMutate(
                      `/api/curriculum-docs/${id}`,
                      { method: 'DELETE' },
                      'Perangkat ajar dihapus.',
                    );
                  }}
                  onCreateAssessment={async (payload) => {
                    await apiMutate(
                      '/api/assessments',
                      { method: 'POST', body: JSON.stringify(payload) },
                      'Jadwal asesmen berhasil ditambahkan.',
                    );
                  }}
                  onUpdateAssessment={async (id, patch) => {
                    await apiMutate(
                      `/api/assessments/${id}`,
                      { method: 'PATCH', body: JSON.stringify(patch) },
                      'Data asesmen diperbarui.',
                    );
                  }}
                  onDeleteAssessment={async (id) => {
                    await apiMutate(
                      `/api/assessments/${id}`,
                      { method: 'DELETE' },
                      'Jadwal asesmen dihapus.',
                    );
                  }}
                  onCreateSupervision={async (payload) => {
                    await apiMutate(
                      '/api/supervisions',
                      { method: 'POST', body: JSON.stringify(payload) },
                      'Jadwal supervisi akademik ditambahkan.',
                    );
                  }}
                  onUpdateSupervision={async (id, patch) => {
                    await apiMutate(
                      `/api/supervisions/${id}`,
                      { method: 'PATCH', body: JSON.stringify(patch) },
                      'Jadwal supervisi diperbarui.',
                    );
                  }}
                  onDeleteSupervision={async (id) => {
                    await apiMutate(
                      `/api/supervisions/${id}`,
                      { method: 'DELETE' },
                      'Jadwal supervisi dihapus.',
                    );
                  }}
                />
              )}

              {page === 'kesiswaan' && canEdit && (
                <StudentAffairsView
                  programs={data.studentPrograms}
                  disciplineLogs={data.disciplineLogs}
                  checklists={data.eventChecklists}
                  staff={data.staff}
                  onCreateProgram={async (payload) => {
                    await apiMutate(
                      '/api/student-programs',
                      { method: 'POST', body: JSON.stringify(payload) },
                      'Program kesiswaan ditambahkan.',
                    );
                  }}
                  onUpdateProgram={async (id, payload) => {
                    await apiMutate(
                      `/api/student-programs/${id}`,
                      { method: 'PATCH', body: JSON.stringify(payload) },
                      'Program kesiswaan diperbarui.',
                    );
                  }}
                  onDeleteProgram={async (id) => {
                    await apiMutate(
                      `/api/student-programs/${id}`,
                      { method: 'DELETE' },
                      'Program kesiswaan dihapus.',
                    );
                  }}
                  onCreateDiscipline={async (payload) => {
                    await apiMutate(
                      '/api/discipline-logs',
                      { method: 'POST', body: JSON.stringify(payload) },
                      'Kegiatan pembinaan dicatat.',
                    );
                  }}
                  onUpdateDiscipline={async (id, payload) => {
                    await apiMutate(
                      `/api/discipline-logs/${id}`,
                      { method: 'PATCH', body: JSON.stringify(payload) },
                      'Catatan pembinaan diperbarui.',
                    );
                  }}
                  onDeleteDiscipline={async (id) => {
                    await apiMutate(
                      `/api/discipline-logs/${id}`,
                      { method: 'DELETE' },
                      'Catatan pembinaan dihapus.',
                    );
                  }}
                  onToggleChecklist={async (id, isDone) => {
                    await apiMutate(`/api/event-checklists/${id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ isDone }),
                    });
                  }}
                  onAddChecklistItem={async (payload) => {
                    await apiMutate(
                      '/api/event-checklists',
                      { method: 'POST', body: JSON.stringify({ ...payload, division: 'kesiswaan' }) },
                      'Item checklist ditambahkan.',
                    );
                  }}
                  onUpdateChecklistItem={async (id, payload) => {
                    await apiMutate(
                      `/api/event-checklists/${id}`,
                      { method: 'PATCH', body: JSON.stringify(payload) },
                      'Item checklist diperbarui.',
                    );
                  }}
                  onDeleteChecklistItem={async (id) => {
                    await apiMutate(
                      `/api/event-checklists/${id}`,
                      { method: 'DELETE' },
                      'Item checklist dihapus.',
                    );
                  }}
                />
              )}

              {page === 'guru_pic' && canEdit && (
                <GuruPicView
                  staff={data.staff}
                  tasks={data.tasks}
                  facilities={data.facilityItems}
                  onCreateStaff={async (payload) => {
                    await apiMutate(
                      '/api/staff',
                      { method: 'POST', body: JSON.stringify(payload) },
                      'Data Guru / PIC Kegiatan ditambahkan.',
                    );
                  }}
                  onUpdateStaff={async (id, payload) => {
                    await apiMutate(
                      `/api/staff/${id}`,
                      { method: 'PATCH', body: JSON.stringify(payload) },
                      'Data Guru / PIC Kegiatan diperbarui.',
                    );
                  }}
                  onDeleteStaff={async (id) => {
                    await apiMutate(
                      `/api/staff/${id}`,
                      { method: 'DELETE' },
                      'Data Guru / PIC Kegiatan dihapus.',
                    );
                  }}
                  onCreateFacility={async (payload) => {
                    await apiMutate(
                      '/api/facilities',
                      { method: 'POST', body: JSON.stringify(payload) },
                      'Agenda dukungan kegiatan ditambahkan.',
                    );
                  }}
                  onUpdateFacility={async (id, patch) => {
                    await apiMutate(
                      `/api/facilities/${id}`,
                      { method: 'PATCH', body: JSON.stringify(patch) },
                      'Agenda dukungan kegiatan diperbarui.',
                    );
                  }}
                  onDeleteFacility={async (id) => {
                    await apiMutate(
                      `/api/facilities/${id}`,
                      { method: 'DELETE' },
                      'Agenda dukungan kegiatan dihapus.',
                    );
                  }}
                />
              )}

              {page === 'tracker' && (
                <TaskTrackerView
                  tasks={data.tasks}
                  staff={data.staff}
                  canEdit={canEdit}
                  onCreateTask={openCreateTask}
                  onOpenTask={(t, st) => openEditTask(t, st)}
                  onDeleteTask={handleDeleteTask}
                  onQuickMove={async (task, nextStatus) => {
                    try {
                      await apiMutate(
                        `/api/tasks/${task.id}`,
                        { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) },
                        `${task.code} dipindahkan ke ${nextStatus}.`,
                      );
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Gagal memindahkan tugas.');
                    }
                  }}
                />
              )}

              {page === 'analytics' && (
                <AnalyticsView data={data} isDark={isDark} onNotify={notify} />
              )}

              {page === 'templates' && canEdit && (
                <TemplatesView
                  templates={data.programTemplates}
                  staff={data.staff}
                  onCloneTemplate={async (id, payload) => {
                    await apiMutate(
                      `/api/templates/${id}/clone`,
                      { method: 'POST', body: JSON.stringify(payload) },
                      `Template berhasil dikloning ke TA ${payload.targetYear}.`,
                    );
                    setPage('tracker');
                  }}
                  onCreateTemplate={async (payload) => {
                    await apiMutate(
                      '/api/templates',
                      { method: 'POST', body: JSON.stringify(payload) },
                      'Template program kerja ditambahkan.',
                    );
                  }}
                  onUpdateTemplate={async (id, payload) => {
                    await apiMutate(
                      `/api/templates/${id}`,
                      { method: 'PATCH', body: JSON.stringify(payload) },
                      'Template program kerja diperbarui.',
                    );
                  }}
                  onDeleteTemplate={async (id) => {
                    await apiMutate(
                      `/api/templates/${id}`,
                      { method: 'DELETE' },
                      'Template program kerja dihapus.',
                    );
                  }}
                />
              )}

              {page === 'audit' && canEdit && (
                <AuditNotificationsView
                  logs={data.auditLogs}
                  settings={data.notificationSettings}
                  onSaveSettings={async (patch) => {
                    await apiMutate(
                      '/api/notification-settings',
                      { method: 'PATCH', body: JSON.stringify(patch) },
                      'Pengaturan pengingat otomatis disimpan.',
                    );
                  }}
                  onDeleteLog={async (id) => {
                    await apiMutate(
                      `/api/audit-logs/${id}`,
                      { method: 'DELETE' },
                      'Catatan audit log dihapus.',
                    );
                  }}
                />
              )}

              {page === 'settings' && canEdit && (
                <SchoolSettingsView
                  settings={data.schoolSettings}
                  onSave={async (payload) => {
                    await apiMutate(
                      '/api/school-settings',
                      { method: 'PUT', body: JSON.stringify(payload) },
                      'Identitas sekolah dan tampilan berhasil disimpan.',
                    );
                  }}
                />
              )}

              {page === 'backup' && canEdit && (
                <BackupRestoreView
                  snapshots={data.backupSnapshots}
                  userRole={data.user.role}
                  onExportJson={handleExportJson}
                  onCreateSnapshot={async (label) => {
                    await apiMutate(
                      '/api/backup/snapshot',
                      { method: 'POST', body: JSON.stringify({ label }) },
                      'Snapshot backup berhasil disimpan di database.',
                    );
                  }}
                  onRestoreJson={async (payload) => {
                    await apiMutate(
                      '/api/backup/restore',
                      { method: 'POST', body: JSON.stringify(payload) },
                      'Data berhasil dipulihkan dari berkas JSON.',
                    );
                  }}
                  onRestoreSnapshot={async (id, label) => {
                    await apiMutate(
                      `/api/backup/snapshots/${id}/restore`,
                      { method: 'POST' },
                      `Data berhasil dipulihkan ke snapshot "${label}".`,
                    );
                  }}
                  onDeleteSnapshot={async (id) => {
                    await apiMutate(
                      `/api/backup/snapshots/${id}`,
                      { method: 'DELETE' },
                      'Snapshot backup dihapus.',
                    );
                  }}
                />
              )}

              {page === 'users' && canEdit && (
                <UserManagementView
                  currentUser={data.user}
                  usersList={data.usersList}
                  onCreateUser={async (payload) => {
                    await apiMutate(
                      '/api/admin/users',
                      { method: 'POST', body: JSON.stringify(payload) },
                      'Akun admin baru berhasil ditambahkan.',
                    );
                  }}
                  onUpdateUser={async (id, payload) => {
                    await apiMutate(
                      `/api/admin/users/${id}`,
                      { method: 'PATCH', body: JSON.stringify(payload) },
                      'Peran akun berhasil diperbarui.',
                    );
                  }}
                  onDeleteUser={async (id) => {
                    await apiMutate(
                      `/api/admin/users/${id}`,
                      { method: 'DELETE' },
                      'Akun pengguna berhasil dihapus.',
                    );
                  }}
                />
              )}
            </>
          ) : null}
        </main>
      </div>

      {/* Shared Task Create / Edit / Evidence / Approval Modal */}
      {data && (
        <TaskModal
          open={taskModalOpen}
          mode={taskModalMode}
          task={editingTask}
          initialStatus={editingInitialStatus}
          staff={data.staff}
          allTasks={data.tasks}
          userRole={data.user.role}
          canEdit={canEdit}
          onClose={() => setTaskModalOpen(false)}
          onCreate={async (payload) => {
            await apiMutate(
              '/api/tasks',
              { method: 'POST', body: JSON.stringify(payload) },
              'Tugas baru berhasil ditambahkan.',
            );
          }}
          onUpdate={async (id, payload) => {
            await apiMutate(
              `/api/tasks/${id}`,
              { method: 'PATCH', body: JSON.stringify(payload) },
              'Perubahan tugas berhasil disimpan.',
            );
          }}
          onApproval={async (id, decision, note) => {
            await apiMutate(
              `/api/tasks/${id}/approval`,
              { method: 'POST', body: JSON.stringify({ decision, note }) },
              decision === 'approve'
                ? 'Bukti disetujui dan tugas ditandai selesai.'
                : 'Permintaan revisi terkirim ke notifikasi & Audit Trail.',
            );
          }}
          onDelete={async (id) => {
            await apiMutate(`/api/tasks/${id}`, { method: 'DELETE' }, 'Tugas dihapus.');
          }}
        />
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#0f2942] dark:bg-sky-600 text-white text-xs font-medium px-4 py-3 rounded-lg shadow-lg border border-white/10">
          {toast}
        </div>
      )}
    </div>
  );
}
