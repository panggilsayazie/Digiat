import { useMemo, useState } from 'react';
import {
  FileCheck2,
  GanttChartSquare,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Division, Priority, StaffMember, TaskItem, TaskStatus } from '../types/school';
import {
  DIVISION_COLOR,
  DIVISION_LABEL,
  PRIORITY_LABEL,
  STATUS_LABEL,
  formatDateId,
  getTaskDeadlineState,
  todayIso,
} from '../utils/schoolHelpers';

interface TaskTrackerViewProps {
  tasks: TaskItem[];
  staff: StaffMember[];
  canEdit: boolean;
  onCreateTask: () => void;
  onOpenTask: (task: TaskItem, initialStatus?: TaskStatus) => void;
  onDeleteTask: (id: number) => Promise<void>;
  onQuickMove: (task: TaskItem, nextStatus: TaskStatus) => Promise<void>;
}

const COLUMNS: { id: TaskStatus; label: string; desc: string }[] = [
  { id: 'todo', label: 'To Do', desc: 'Terjadwal & siap dimulai' },
  { id: 'in_progress', label: 'In Progress', desc: 'Sedang dikerjakan' },
  { id: 'need_review', label: 'Need Review', desc: 'Menunggu ACC Wakasek/Kepsek' },
  { id: 'done', label: 'Done', desc: 'Disetujui & lengkap bukti' },
];

const selectCls =
  'px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#1e4b75]';

export function TaskTrackerView({
  tasks,
  staff,
  canEdit,
  onCreateTask,
  onOpenTask,
  onDeleteTask,
  onQuickMove,
}: TaskTrackerViewProps) {
  const [view, setView] = useState<'kanban' | 'table' | 'gantt'>('kanban');
  const [search, setSearch] = useState('');
  const [divisionFilter, setDivisionFilter] = useState<string>('semua');
  const [picFilter, setPicFilter] = useState<string>('semua');
  const [statusFilter, setStatusFilter] = useState<string>('semua');
  const [priorityFilter, setPriorityFilter] = useState<string>('semua');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [dragTaskId, setDragTaskId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.code.toLowerCase().includes(q) &&
        !(t.picName ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (divisionFilter !== 'semua' && t.division !== divisionFilter) return false;
      if (picFilter !== 'semua' && String(t.picId ?? '') !== picFilter) return false;
      if (statusFilter !== 'semua' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'semua' && t.priority !== priorityFilter) return false;
      if (dateFrom && t.dueDate < dateFrom) return false;
      if (dateTo && t.dueDate > dateTo) return false;
      return true;
    });
  }, [tasks, search, divisionFilter, picFilter, statusFilter, priorityFilter, dateFrom, dateTo]);

  const ganttBounds = useMemo(() => {
    const sorted = [...filtered].sort((a, b) => a.startDate.localeCompare(b.startDate));
    const minStr = sorted[0]?.startDate ?? todayIso();
    const maxStr = sorted.reduce((acc, t) => (t.dueDate > acc ? t.dueDate : acc), todayIso());
    const minDate = new Date(`${minStr}T00:00:00`);
    const maxDate = new Date(`${maxStr}T00:00:00`);
    minDate.setDate(minDate.getDate() - 3);
    maxDate.setDate(maxDate.getDate() + 5);
    const totalDays = Math.max(14, Math.round((maxDate.getTime() - minDate.getTime()) / 86400000));
    const todayDate = new Date(`${todayIso()}T00:00:00`);
    const todayOffsetPct = ((todayDate.getTime() - minDate.getTime()) / 86400000 / totalDays) * 100;

    const weeks: { label: string; leftPct: number }[] = [];
    const cur = new Date(minDate);
    while (cur <= maxDate) {
      const offsetDays = Math.round((cur.getTime() - minDate.getTime()) / 86400000);
      weeks.push({
        label: new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(cur),
        leftPct: (offsetDays / totalDays) * 100,
      });
      cur.setDate(cur.getDate() + 7);
    }

    return { sorted, minDate, totalDays, todayOffsetPct, weeks };
  }, [filtered]);

  const taskCodeMap = useMemo(() => new Map(tasks.map((t) => [t.id, t.code])), [tasks]);

  const handleDropOnColumn = async (targetStatus: TaskStatus) => {
    if (!canEdit || dragTaskId === null) return;
    const task = tasks.find((t) => t.id === dragTaskId);
    setDragTaskId(null);
    if (!task || task.status === targetStatus) return;
    if ((targetStatus === 'need_review' || targetStatus === 'done') && !task.evidenceUrl) {
      onOpenTask(task, targetStatus);
      return;
    }
    await onQuickMove(task, targetStatus);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar: View switcher + Filters */}
      <div className="bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
            {[
              { id: 'kanban', label: 'Kanban Board', Icon: LayoutGrid },
              { id: 'table', label: 'List / Table', Icon: List },
              { id: 'gantt', label: 'Gantt Timeline', Icon: GanttChartSquare },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id as typeof view)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  view === id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={onCreateTask}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-sky-600 rounded-lg hover:bg-[#163a5c] dark:hover:bg-sky-500 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Tugas</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, judul, atau PIC..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1e4b75]"
            />
          </div>

          <select value={divisionFilter} onChange={(e) => setDivisionFilter(e.target.value)} className={selectCls}>
            <option value="semua">Semua Divisi</option>
            <option value="kurikulum">Kurikulum</option>
            <option value="kesiswaan">Kesiswaan</option>
            <option value="umum">Guru & PIC Kegiatan</option>
          </select>

          <select
            value={picFilter}
            onChange={(e) => setPicFilter(e.target.value)}
            className={`${selectCls} max-w-[180px]`}
          >
            <option value="semua">Semua PIC</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName}
              </option>
            ))}
          </select>

          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectCls}>
            <option value="semua">Semua Status</option>
            {(['todo', 'in_progress', 'need_review', 'done'] as TaskStatus[]).map((st) => (
              <option key={st} value={st}>
                {STATUS_LABEL[st]}
              </option>
            ))}
          </select>

          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className={selectCls}>
            <option value="semua">Semua Prioritas</option>
            {(['tinggi', 'sedang', 'rendah'] as Priority[]).map((p) => (
              <option key={p} value={p}>
                Prioritas {PRIORITY_LABEL[p]}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Dari tanggal"
              className="px-2 py-1.5 font-mono text-[11px] border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
            />
            <span>–</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Sampai tanggal"
              className="px-2 py-1.5 font-mono text-[11px] border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
            />
          </div>
        </div>
      </div>

      {/* VIEW 1: KANBAN BOARD */}
      {view === 'kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {COLUMNS.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  if (canEdit) e.preventDefault();
                }}
                onDrop={() => handleDropOnColumn(col.id)}
                className="bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 min-h-[380px]"
              >
                <div className="px-1 pb-3 flex items-baseline justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{col.label}</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{col.desc}</p>
                  </div>
                  <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colTasks.map((t) => {
                    const deadlineState = getTaskDeadlineState(t);
                    return (
                      <div
                        key={t.id}
                        draggable={canEdit}
                        onDragStart={() => {
                          if (canEdit) setDragTaskId(t.id);
                        }}
                        onClick={() => onOpenTask(t)}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 hover:border-[#1e4b75]/50 dark:hover:border-sky-500/50 transition-colors cursor-pointer space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-mono font-medium text-slate-600 dark:text-slate-300">{t.code}</span>
                          <span className="truncate">
                            {DIVISION_LABEL[t.division]} · {PRIORITY_LABEL[t.priority]}
                          </span>
                        </div>
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">{t.title}</div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="truncate max-w-[140px]">{t.picName}</span>
                          <span
                            className={`font-mono tabular-nums ${
                              deadlineState === 'overdue'
                                ? 'text-red-700 dark:text-red-400 font-medium'
                                : deadlineState === 'approaching'
                                  ? 'text-amber-700 dark:text-amber-400 font-medium'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {formatDateId(t.dueDate)}
                          </span>
                        </div>
                        <div className="h-1 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${t.progress}%`,
                              backgroundColor: DIVISION_COLOR[t.division as Division],
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] pt-0.5">
                          <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">{t.progress}%</span>
                          <div className="flex items-center gap-2">
                            {t.evidenceUrl ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                                <FileCheck2 className="w-3 h-3" />
                                Bukti siap
                              </span>
                            ) : t.approvalStatus === 'revision' ? (
                              <span className="text-amber-700 dark:text-amber-400 font-medium">Perlu revisi</span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500">Tanpa bukti</span>
                            )}
                            {canEdit && (
                              <div
                                className="flex items-center gap-0.5 border-l border-slate-200 dark:border-slate-700 pl-1.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => onOpenTask(t)}
                                  className="p-1 text-slate-400 hover:text-[#1e4b75] dark:hover:text-sky-400 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                                  title="Edit tugas"
                                  aria-label="Edit tugas"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void onDeleteTask(t.id)}
                                  className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded hover:bg-red-50 dark:hover:bg-red-950/40"
                                  title="Hapus tugas"
                                  aria-label="Hapus tugas"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {colTasks.length === 0 && (
                    <div className="py-10 text-center text-xs text-slate-400 dark:text-slate-500 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg">
                      Tidak ada tugas
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 2: LIST / TABLE */}
      {view === 'table' && (
        <div className="bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[920px]">
              <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <tr>
                  <th className="text-left px-5 py-3">Kode</th>
                  <th className="text-left px-4 py-3">Program Kerja / Tugas</th>
                  <th className="text-left px-4 py-3">Divisi & Kategori</th>
                  <th className="text-left px-4 py-3">PIC</th>
                  <th className="text-left px-4 py-3">Prioritas</th>
                  <th className="text-left px-4 py-3">Tenggat</th>
                  <th className="text-right px-4 py-3">Progres</th>
                  <th className="text-left px-4 py-3">Status & ACC</th>
                  {canEdit && <th className="text-right px-5 py-3">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((t) => {
                  const dl = getTaskDeadlineState(t);
                  return (
                    <tr
                      key={t.id}
                      onClick={() => onOpenTask(t)}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      <td className="px-5 py-3 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">{t.code}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{t.title}</div>
                        {t.evidenceLabel && (
                          <div className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">{t.evidenceLabel}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {DIVISION_LABEL[t.division]} · {t.category}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">{t.picName}</td>
                      <td
                        className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${
                          t.priority === 'tinggi'
                            ? 'text-red-700 dark:text-red-400'
                            : t.priority === 'sedang'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {PRIORITY_LABEL[t.priority]}
                      </td>
                      <td
                        className={`px-4 py-3 font-mono text-xs tabular-nums whitespace-nowrap ${
                          dl === 'overdue'
                            ? 'text-red-700 dark:text-red-400 font-medium'
                            : dl === 'approaching'
                              ? 'text-amber-700 dark:text-amber-400 font-medium'
                              : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {formatDateId(t.dueDate)}
                        {dl === 'overdue' ? ' (Lewat)' : dl === 'approaching' ? ' (H-3)' : ''}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                        {t.progress}%
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {STATUS_LABEL[t.status]}
                        {t.approvalStatus === 'approved' && <span className="text-emerald-700 dark:text-emerald-400"> · Approved</span>}
                        {t.approvalStatus === 'pending' && <span className="text-[#1e4b75] dark:text-sky-400"> · Review</span>}
                        {t.approvalStatus === 'revision' && <span className="text-amber-700 dark:text-amber-400"> · Revisi</span>}
                      </td>
                      {canEdit && (
                        <td className="px-5 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenTask(t)}
                              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-[#1e4b75] dark:hover:text-sky-400 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Edit tugas"
                              aria-label="Edit tugas"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteTask(t.id)}
                              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-950/40"
                              title="Hapus tugas"
                              aria-label="Hapus tugas"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={canEdit ? 9 : 8} className="py-12 text-center text-sm text-slate-400 dark:text-slate-500">
                      Tidak ada tugas yang sesuai dengan filter saat ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: GANTT CHART / TIMELINE */}
      {view === 'gantt' && (
        <div className="bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-800 dark:text-slate-200">Timeline & Ketergantungan Program Kerja</span>
            <span>Garis vertikal menandai hari ini ({formatDateId(todayIso())})</span>
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[920px]">
              <div className="grid grid-cols-12 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-xs font-medium text-slate-500 dark:text-slate-400">
                <div className="col-span-4 px-5 py-2.5">Program Kerja & Ketergantungan</div>
                <div className="col-span-8 relative py-2.5 px-2">
                  {ganttBounds.weeks.map((w, idx) => (
                    <span
                      key={idx}
                      style={{ left: `${w.leftPct}%` }}
                      className="absolute top-2.5 font-mono text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap"
                    >
                      {w.label}
                    </span>
                  ))}
                  <div className="h-4" />
                </div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {ganttBounds.sorted.map((t) => {
                  const s = new Date(`${t.startDate}T00:00:00`);
                  const e = new Date(`${t.dueDate}T00:00:00`);
                  const startOffset = Math.max(
                    0,
                    ((s.getTime() - ganttBounds.minDate.getTime()) / 86400000 / ganttBounds.totalDays) * 100,
                  );
                  const durDays = Math.max(1, Math.round((e.getTime() - s.getTime()) / 86400000) + 1);
                  const widthPct = Math.min(100 - startOffset, Math.max(2.5, (durDays / ganttBounds.totalDays) * 100));
                  const depCode = t.dependsOnTaskId ? taskCodeMap.get(t.dependsOnTaskId) : null;
                  const dl = getTaskDeadlineState(t);

                  return (
                    <div
                      key={t.id}
                      onClick={() => onOpenTask(t)}
                      className="grid grid-cols-12 items-center hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      <div className="col-span-4 px-5 py-3 pr-3 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">{t.code}</span>
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{t.title}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {DIVISION_LABEL[t.division]} · {t.picName}
                          {depCode ? ` · Bergantung pada ${depCode}` : ''}
                        </div>
                      </div>
                      <div className="col-span-8 relative h-12 px-2 flex items-center">
                        {ganttBounds.todayOffsetPct >= 0 && ganttBounds.todayOffsetPct <= 100 && (
                          <div
                            className="absolute top-0 bottom-0 w-px bg-red-400/80 z-10 pointer-events-none"
                            style={{ left: `${ganttBounds.todayOffsetPct}%` }}
                          />
                        )}
                        <div
                          className="absolute h-6 rounded-md overflow-hidden bg-slate-200/80 dark:bg-slate-700/80 border border-slate-300/60 dark:border-slate-600/60 flex items-center"
                          style={{
                            left: `${startOffset}%`,
                            width: `${widthPct}%`,
                          }}
                          title={`${t.startDate} s.d. ${t.dueDate} (${t.progress}%)`}
                        >
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${t.progress}%`,
                              backgroundColor: dl === 'overdue' ? '#b91c1c' : DIVISION_COLOR[t.division],
                            }}
                          />
                          <span className="absolute inset-0 px-2 flex items-center justify-end font-mono text-[10px] font-medium text-slate-800 dark:text-slate-100 drop-shadow-sm">
                            {t.progress}%
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {ganttBounds.sorted.length === 0 && (
                  <div className="py-12 text-center text-sm text-slate-400 dark:text-slate-500">
                    Tidak ada jadwal tugas untuk ditampilkan pada timeline.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
