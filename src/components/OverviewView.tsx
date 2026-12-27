import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { CalendarEvent, Division, StaffMember, TaskItem } from '../types/school';
import {
  DIVISION_COLOR,
  DIVISION_LABEL,
  computeDivisionBreakdown,
  computeKpis,
  detectCalendarConflicts,
  formatDateId,
  todayIso,
} from '../utils/schoolHelpers';

interface OverviewViewProps {
  tasks: TaskItem[];
  events: CalendarEvent[];
  staff: StaffMember[];
  canEdit: boolean;
  onOpenTask: (task: TaskItem) => void;
  onNavigateTracker: () => void;
  onCreateEvent: (payload: {
    title: string;
    division: Division;
    eventType: 'ujian' | 'kegiatan' | 'rapat' | 'pemeliharaan' | 'supervisi';
    startDate: string;
    endDate: string;
    startTime: string;
    endTime: string;
    venue: string;
    picId: number | null;
    notes: string;
  }) => Promise<void>;
  onUpdateEvent: (
    id: number,
    payload: {
      title: string;
      division: Division;
      eventType: 'ujian' | 'kegiatan' | 'rapat' | 'pemeliharaan' | 'supervisi';
      startDate: string;
      endDate: string;
      startTime: string;
      endTime: string;
      venue: string;
      picId: number | null;
      notes: string;
    },
  ) => Promise<void>;
  onDeleteEvent: (id: number) => Promise<void>;
}

const DAY_NAMES = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function getIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function OverviewView({
  tasks,
  events,
  staff,
  canEdit,
  onOpenTask,
  onNavigateTracker,
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
}: OverviewViewProps) {
  const [calMode, setCalMode] = useState<'month' | 'week'>('month');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [showEventModal, setShowEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [eventError, setEventError] = useState<string | null>(null);
  const [savingEvent, setSavingEvent] = useState(false);

  const [evTitle, setEvTitle] = useState('');
  const [evDivision, setEvDivision] = useState<Division>('kurikulum');
  const [evType, setEvType] = useState<'ujian' | 'kegiatan' | 'rapat' | 'pemeliharaan' | 'supervisi'>('rapat');
  const [evStart, setEvStart] = useState(todayIso());
  const [evEnd, setEvEnd] = useState(todayIso());
  const [evStartTime, setEvStartTime] = useState('08:00');
  const [evEndTime, setEvEndTime] = useState('10:00');
  const [evVenue, setEvVenue] = useState('Aula Utama');
  const [evPicId, setEvPicId] = useState<string>('');
  const [evNotes, setEvNotes] = useState('');

  const kpis = useMemo(() => computeKpis(tasks), [tasks]);
  const divisions = useMemo(() => computeDivisionBreakdown(tasks), [tasks]);
  const conflicts = useMemo(() => detectCalendarConflicts(events), [events]);

  const conflictDates = useMemo(() => {
    const s = new Set<string>();
    for (const c of conflicts) s.add(c.date);
    return s;
  }, [conflicts]);

  const pendingReviewTasks = useMemo(
    () => tasks.filter((t) => t.status === 'need_review').slice(0, 4),
    [tasks],
  );

  const calendarCells = useMemo(() => {
    if (calMode === 'month') {
      const year = cursorDate.getFullYear();
      const month = cursorDate.getMonth();
      const first = new Date(year, month, 1);
      const startOffset = (first.getDay() + 6) % 7;
      const startCell = new Date(year, month, 1 - startOffset);
      return Array.from({ length: 35 }, (_, idx) => {
        const d = new Date(startCell);
        d.setDate(startCell.getDate() + idx);
        return { date: d, iso: getIso(d), inMonth: d.getMonth() === month };
      });
    }
    const startOffset = (cursorDate.getDay() + 6) % 7;
    const monday = new Date(cursorDate);
    monday.setDate(cursorDate.getDate() - startOffset);
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      return { date: d, iso: getIso(d), inMonth: true };
    });
  }, [calMode, cursorDate]);

  const monthLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(cursorDate);

  const shiftCalendar = (delta: number) => {
    const next = new Date(cursorDate);
    if (calMode === 'month') next.setMonth(next.getMonth() + delta);
    else next.setDate(next.getDate() + delta * 7);
    setCursorDate(next);
  };

  const openCreateEvent = () => {
    setEditingEvent(null);
    setEvTitle('');
    setEvDivision('kurikulum');
    setEvType('rapat');
    setEvStart(todayIso());
    setEvEnd(todayIso());
    setEvStartTime('08:00');
    setEvEndTime('10:00');
    setEvVenue('Aula Utama');
    setEvPicId('');
    setEvNotes('');
    setEventError(null);
    setShowEventModal(true);
  };

  const openEditEvent = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setEvTitle(ev.title);
    setEvDivision(ev.division);
    setEvType(ev.eventType as typeof evType);
    setEvStart(ev.startDate);
    setEvEnd(ev.endDate);
    setEvStartTime(ev.startTime);
    setEvEndTime(ev.endTime);
    setEvVenue(ev.venue);
    setEvPicId(ev.picId ? String(ev.picId) : '');
    setEvNotes(ev.notes);
    setEventError(null);
    setShowEventModal(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setEventError(null);
    if (evTitle.trim().length < 3) {
      setEventError('Nama agenda minimal 3 karakter.');
      return;
    }
    if (evEnd < evStart) {
      setEventError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }
    setSavingEvent(true);
    try {
      const payload = {
        title: evTitle.trim(),
        division: evDivision,
        eventType: evType,
        startDate: evStart,
        endDate: evEnd,
        startTime: evStartTime,
        endTime: evEndTime,
        venue: evVenue.trim(),
        picId: evPicId ? Number(evPicId) : null,
        notes: evNotes.trim(),
      };
      if (editingEvent) await onUpdateEvent(editingEvent.id, payload);
      else await onCreateEvent(payload);
      setShowEventModal(false);
    } catch (err) {
      setEventError(err instanceof Error ? err.message : 'Gagal menyimpan agenda.');
    } finally {
      setSavingEvent(false);
    }
  };

  const handleDeleteCurrentEvent = async () => {
    if (!editingEvent) return;
    setSavingEvent(true);
    try {
      await onDeleteEvent(editingEvent.id);
      setShowEventModal(false);
    } finally {
      setSavingEvent(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Ketercapaian Program Kerja</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {kpis.completionPct}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">rata-rata {kpis.total} tugas</span>
          </div>
          <div className="mt-3 h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-[#0f2942] dark:bg-sky-500 rounded-full transition-all" style={{ width: `${kpis.completionPct}%` }} />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Tugas Berjalan (On Progress)</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {kpis.inProgressCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">termasuk {kpis.needReviewCount} tunggu ACC</span>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{kpis.doneCount} program sudah selesai</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Mendekati Deadline (H-3)</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
              {kpis.approachingCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">tugas aktif</span>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Perlu pemantauan minggu ini</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-red-700 dark:text-red-400">Tugas Terlambat (Overdue)</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold text-red-700 dark:text-red-400 tabular-nums">
              {kpis.overdueCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">melewati tenggat</span>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Prioritas tindak lanjut rapat</p>
        </div>
      </div>

      {/* Charts + Approval queue */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Perbandingan Progres Bidang</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Kurikulum, Kesiswaan & Guru / PIC Kegiatan</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={divisions} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} unit="%" />
                <Tooltip formatter={(value: unknown) => [`${String(value)}%`, 'Progres Rata-rata']} contentStyle={{ borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', color: '#0f172a' }} />
                <Bar dataKey="progress" radius={[6, 6, 0, 0]} maxBarSize={48}>
                  {divisions.map((entry) => (
                    <Cell key={entry.division} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Distribusi Program</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Jumlah tugas per bidang</p>
          <div className="h-44 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={divisions} dataKey="total" nameKey="name" innerRadius={44} outerRadius={68} paddingAngle={3}>
                  {divisions.map((entry) => (
                    <Cell key={entry.division} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: unknown) => [`${String(value)} tugas`, 'Total']} contentStyle={{ borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', color: '#0f172a' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-auto space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {divisions.map((d) => (
              <div key={d.division} className="flex items-center justify-between text-xs gap-2">
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 truncate">
                  <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: d.color }} />
                  <span className="truncate">{d.name}</span>
                </div>
                <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums shrink-0">{d.total} · {d.progress}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Menunggu ACC Pimpinan</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Bukti fisik siap diperiksa</p>
            </div>
            <button type="button" onClick={onNavigateTracker} className="text-xs font-medium text-[#1e4b75] dark:text-sky-400 hover:underline whitespace-nowrap">
              Buka Tracker
            </button>
          </div>
          {pendingReviewTasks.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 py-8">
              Tidak ada pengajuan menunggu ACC.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {pendingReviewTasks.map((t) => (
                <button key={t.id} type="button" onClick={() => onOpenTask(t)} className="w-full text-left py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors rounded px-1 -mx-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{t.title}</span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">{t.code}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <span>{DIVISION_LABEL[t.division]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{t.picName}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Conflict alert */}
      {conflicts.length > 0 && (
        <div className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-xl p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                Terdeteksi {conflicts.length} potensi bentrok jadwal lintas bidang
              </h3>
              <div className="mt-2 space-y-1.5">
                {conflicts.map((c, idx) => (
                  <p key={idx} className="text-xs text-amber-900 dark:text-amber-300">
                    <span className="font-mono font-medium">{formatDateId(c.date)}</span> · {c.venue}:{' '}
                    {c.events.map((ev) => `${ev.title} (${DIVISION_LABEL[ev.division]}, ${ev.time})`).join(' berbenturan dengan ')}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Calendar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CalendarIcon className="w-4 h-4 text-[#1e4b75] dark:text-sky-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Kalender Akademik & Event Terpadu</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Klik agenda untuk edit / hapus (khusus Admin)</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
              <button type="button" onClick={() => setCalMode('month')} className={`px-3 py-1.5 text-xs font-medium rounded-md ${calMode === 'month' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>Bulanan</button>
              <button type="button" onClick={() => setCalMode('week')} className={`px-3 py-1.5 text-xs font-medium rounded-md ${calMode === 'week' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>Mingguan</button>
            </div>
            <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
              <button type="button" onClick={() => shiftCalendar(-1)} className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800" aria-label="Sebelumnya"><ChevronLeft className="w-4 h-4" /></button>
              <span className="px-3 text-xs font-medium text-slate-800 dark:text-slate-200 min-w-[120px] text-center capitalize whitespace-nowrap">{monthLabel}</span>
              <button type="button" onClick={() => shiftCalendar(1)} className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800" aria-label="Berikutnya"><ChevronRight className="w-4 h-4" /></button>
            </div>
            {canEdit && (
              <button type="button" onClick={openCreateEvent} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg hover:bg-[#163a5c] whitespace-nowrap">
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Agenda</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[780px]">
            <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
              {DAY_NAMES.map((day) => (
                <div key={day} className="px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 text-center">{day}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
              {calendarCells.map((cell) => {
                const dayEvents = events.filter((ev) => cell.iso >= ev.startDate && cell.iso <= ev.endDate);
                const isToday = cell.iso === todayIso();
                const hasConflict = conflictDates.has(cell.iso);
                return (
                  <div
                    key={cell.iso}
                    className={`p-2 ${calMode === 'month' ? 'min-h-[104px]' : 'min-h-[180px]'} ${
                      hasConflict
                        ? 'bg-amber-50/45 dark:bg-amber-950/20'
                        : cell.inMonth
                          ? 'bg-white dark:bg-slate-900'
                          : 'bg-slate-50/60 dark:bg-slate-950/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          isToday
                            ? 'w-6 h-6 rounded-full bg-[#0f2942] dark:bg-sky-600 text-white flex items-center justify-center font-medium'
                            : cell.inMonth
                              ? 'text-slate-700 dark:text-slate-300'
                              : 'text-slate-400 dark:text-slate-600'
                        }`}
                      >
                        {cell.date.getDate()}
                      </span>
                      {hasConflict && <span className="text-[10px] font-medium text-amber-800 dark:text-amber-400">Bentrok</span>}
                    </div>
                    <div className="space-y-1">
                      {dayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => canEdit && openEditEvent(ev)}
                          title={`${ev.title} · ${ev.venue} (${ev.startTime}–${ev.endTime})`}
                          className="w-full text-left text-[11px] leading-snug px-1.5 py-1 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-200 truncate hover:border-[#1e4b75]"
                        >
                          <span className="font-semibold mr-1" style={{ color: DIVISION_COLOR[ev.division] }}>
                            {ev.division === 'kurikulum' ? 'K' : ev.division === 'kesiswaan' ? 'S' : 'P'}
                          </span>
                          <span>{ev.title}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Agenda list with explicit Edit / Delete actions */}
        <div className="border-t border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-sm min-w-[700px]">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
              <tr>
                <th className="text-left px-5 py-2.5">Agenda Mendatang</th>
                <th className="text-left px-4 py-2.5">Bidang</th>
                <th className="text-left px-4 py-2.5">Tanggal & Jam</th>
                <th className="text-left px-4 py-2.5">Lokasi</th>
                {canEdit && <th className="text-right px-5 py-2.5">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {events.slice(0, 8).map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-slate-100">{ev.title}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">{DIVISION_LABEL[ev.division]}</td>
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                    {formatDateId(ev.startDate)} · {ev.startTime}–{ev.endTime}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">{ev.venue}</td>
                  {canEdit && (
                    <td className="px-5 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => openEditEvent(ev)} className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded" aria-label={`Edit ${ev.title}`}><Pencil className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => void onDeleteEvent(ev.id)} className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded" aria-label={`Hapus ${ev.title}`}><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Event Modal */}
      {showEventModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingEvent ? 'Edit Agenda Kalender' : 'Tambah Agenda Kalender'}
              </h3>
              <button type="button" onClick={() => setShowEventModal(false)} className="p-2 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveEvent} className="px-6 py-5 space-y-3.5">
              {eventError && <div className="px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 rounded-lg">{eventError}</div>}
              <input required value={evTitle} onChange={(e) => setEvTitle(e.target.value)} placeholder="Nama agenda" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <div className="grid grid-cols-2 gap-3">
                <select value={evDivision} onChange={(e) => setEvDivision(e.target.value as Division)} className="px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg">
                  <option value="kurikulum">Kurikulum</option>
                  <option value="kesiswaan">Kesiswaan</option>
                  <option value="umum">Guru & PIC Kegiatan</option>
                </select>
                <select value={evType} onChange={(e) => setEvType(e.target.value as typeof evType)} className="px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg">
                  <option value="ujian">Ujian / Asesmen</option>
                  <option value="kegiatan">Kegiatan Siswa</option>
                  <option value="supervisi">Supervisi Kelas</option>
                  <option value="rapat">Rapat Koordinasi</option>
                  <option value="pemeliharaan">Logistik / Pemeliharaan</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input type="date" required value={evStart} onChange={(e) => { setEvStart(e.target.value); if (evEnd < e.target.value) setEvEnd(e.target.value); }} className="px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
                <input type="date" required value={evEnd} onChange={(e) => setEvEnd(e.target.value)} className="px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input type="time" value={evStartTime} onChange={(e) => setEvStartTime(e.target.value)} className="px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
                <input type="time" value={evEndTime} onChange={(e) => setEvEndTime(e.target.value)} className="px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
                <input required value={evVenue} onChange={(e) => setEvVenue(e.target.value)} placeholder="Lokasi" className="px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              </div>
              <select value={evPicId} onChange={(e) => setEvPicId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg">
                <option value="">Pilih PIC</option>
                {staff.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
              </select>
              <textarea rows={2} value={evNotes} onChange={(e) => setEvNotes(e.target.value)} placeholder="Catatan..." className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                {editingEvent ? (
                  <button type="button" disabled={savingEvent} onClick={() => void handleDeleteCurrentEvent()} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg">
                    <Trash2 className="w-3.5 h-3.5" /> Hapus
                  </button>
                ) : <div />}
                <div className="flex gap-2">
                  <button type="button" onClick={() => setShowEventModal(false)} className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">Batal</button>
                  <button type="submit" disabled={savingEvent} className="px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg">{savingEvent ? 'Menyimpan...' : 'Simpan'}</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
