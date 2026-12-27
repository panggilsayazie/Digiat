import { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, FileCheck2, RotateCcw, Trash2, X } from 'lucide-react';
import type { Division, Priority, StaffMember, TaskItem, TaskStatus, UserRole } from '../types/school';
import {
  DIVISION_LABEL,
  STATUS_LABEL,
  formatDateTimeId,
  isApproverRole,
  todayIso,
} from '../utils/schoolHelpers';

interface TaskModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  task: TaskItem | null;
  initialStatus?: TaskStatus;
  staff: StaffMember[];
  allTasks: TaskItem[];
  userRole: UserRole;
  canEdit: boolean;
  onClose: () => void;
  onCreate: (payload: {
    title: string;
    description: string;
    division: Division;
    category: string;
    priority: Priority;
    picId: number | null;
    startDate: string;
    dueDate: string;
    dependsOnTaskId: number | null;
  }) => Promise<void>;
  onUpdate: (
    id: number,
    payload: {
      title?: string;
      description?: string;
      division?: Division;
      category?: string;
      status?: TaskStatus;
      priority?: Priority;
      picId?: number | null;
      startDate?: string;
      dueDate?: string;
      progress?: number;
      dependsOnTaskId?: number | null;
      evidenceUrl?: string | null;
      evidenceLabel?: string | null;
      evidenceType?: 'gdrive' | 'pdf' | 'foto' | 'tautan' | null;
    },
  ) => Promise<void>;
  onApproval: (id: number, decision: 'approve' | 'revision', note: string) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

const CATEGORIES_BY_DIV: Record<Division, string[]> = {
  kurikulum: ['Perangkat Ajar', 'Asesmen', 'Supervisi'],
  kesiswaan: ['OSIS & Ekskul', 'Pembinaan', 'Event Besar'],
  umum: ['Koordinasi PIC', 'Pengadaan', 'Operasional'],
};

const inputCls =
  'w-full px-3.5 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1e4b75]/25 focus:border-[#1e4b75] disabled:bg-slate-50 dark:disabled:bg-slate-800/60 disabled:text-slate-500';

export function TaskModal({
  open,
  mode,
  task,
  initialStatus,
  staff,
  allTasks,
  userRole,
  canEdit,
  onClose,
  onCreate,
  onUpdate,
  onApproval,
  onDelete,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [division, setDivision] = useState<Division>('kurikulum');
  const [category, setCategory] = useState('Perangkat Ajar');
  const [priority, setPriority] = useState<Priority>('sedang');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [picId, setPicId] = useState<string>('');
  const [startDate, setStartDate] = useState(todayIso());
  const [dueDate, setDueDate] = useState(todayIso());
  const [progress, setProgress] = useState(0);
  const [dependsOnTaskId, setDependsOnTaskId] = useState<string>('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [evidenceLabel, setEvidenceLabel] = useState('');
  const [evidenceType, setEvidenceType] = useState<'gdrive' | 'pdf' | 'foto' | 'tautan'>('gdrive');
  const [approvalNote, setApprovalNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setApprovalNote('');
    if (mode === 'edit' && task) {
      setTitle(task.title);
      setDescription(task.description);
      setDivision(task.division);
      setCategory(task.category);
      setPriority(task.priority);
      setStatus(initialStatus ?? task.status);
      setPicId(task.picId ? String(task.picId) : '');
      setStartDate(task.startDate);
      setDueDate(task.dueDate);
      setProgress(task.progress);
      setDependsOnTaskId(task.dependsOnTaskId ? String(task.dependsOnTaskId) : '');
      setEvidenceUrl(task.evidenceUrl ?? '');
      setEvidenceLabel(task.evidenceLabel ?? '');
      setEvidenceType((task.evidenceType as 'gdrive' | 'pdf' | 'foto' | 'tautan') || 'gdrive');
    } else {
      const today = new Date();
      const plus7 = new Date(today);
      plus7.setDate(plus7.getDate() + 7);
      setTitle('');
      setDescription('');
      setDivision('kurikulum');
      setCategory('Perangkat Ajar');
      setPriority('sedang');
      setStatus('todo');
      setPicId(staff[0] ? String(staff[0].id) : '');
      setStartDate(today.toISOString().slice(0, 10));
      setDueDate(plus7.toISOString().slice(0, 10));
      setProgress(0);
      setDependsOnTaskId('');
      setEvidenceUrl('');
      setEvidenceLabel('');
      setEvidenceType('gdrive');
    }
  }, [open, mode, task, initialStatus, staff]);

  if (!open) return null;

  const canApprove = canEdit && isApproverRole(userRole);
  const readOnly = !canEdit;

  const categoryOptions = CATEGORIES_BY_DIV[division].includes(category)
    ? CATEGORIES_BY_DIV[division]
    : [category, ...CATEGORIES_BY_DIV[division]];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setError(null);
    if (title.trim().length < 3) {
      setError('Judul tugas minimal 3 karakter.');
      return;
    }
    if (dueDate < startDate) {
      setError('Tanggal tenggat tidak boleh lebih awal dari tanggal mulai.');
      return;
    }
    if (mode === 'edit' && (status === 'need_review' || status === 'done') && !evidenceUrl.trim()) {
      setError('Lampirkan tautan bukti fisik (Google Drive / PDF LPJ / foto kegiatan) sebelum mengajukan Review atau Done.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'create') {
        await onCreate({
          title: title.trim(),
          description: description.trim(),
          division,
          category,
          priority,
          picId: picId ? Number(picId) : null,
          startDate,
          dueDate,
          dependsOnTaskId: dependsOnTaskId ? Number(dependsOnTaskId) : null,
        });
      } else if (task) {
        await onUpdate(task.id, {
          title: title.trim(),
          description: description.trim(),
          division,
          category,
          status,
          priority,
          picId: picId ? Number(picId) : null,
          startDate,
          dueDate,
          progress: status === 'need_review' || status === 'done' ? 100 : progress,
          dependsOnTaskId: dependsOnTaskId ? Number(dependsOnTaskId) : null,
          evidenceUrl: evidenceUrl.trim() || null,
          evidenceLabel: evidenceLabel.trim() || null,
          evidenceType,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan tugas.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (decision: 'approve' | 'revision') => {
    if (!task || !canApprove) return;
    setError(null);
    setSubmitting(true);
    try {
      await onApproval(task.id, decision, approvalNote.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses persetujuan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!task || readOnly) return;
    setError(null);
    setSubmitting(true);
    try {
      await onDelete(task.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus tugas.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {mode === 'create'
                ? 'Tambah Program Kerja / Tugas'
                : readOnly
                  ? `Detail Tugas · ${task?.code}`
                  : `Kelola Tugas · ${task?.code}`}
            </h3>
            {mode === 'edit' && task && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {DIVISION_LABEL[task.division]} · Persetujuan: {task.approvalStatus}
                {task.approvedBy ? ` oleh ${task.approvedBy}` : ''}
                {readOnly ? ' · Mode Baca Saja' : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Tutup modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="px-4 py-3 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-lg">
              {error}
            </div>
          )}

          {task?.revisionNote && (
            <div className="px-4 py-3 text-sm text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-lg">
              <div className="font-medium">Catatan Revisi Pimpinan</div>
              <p className="mt-0.5 text-amber-800 dark:text-amber-300">{task.revisionNote}</p>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Judul Tugas</label>
            <input
              type="text"
              required
              disabled={readOnly}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Finalisasi Soal Ujian Sekolah Matematika"
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Deskripsi Singkat</label>
            <textarea
              rows={2}
              disabled={readOnly}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ruang lingkup pekerjaan atau target keluaran..."
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Divisi</label>
              <select
                disabled={readOnly}
                value={division}
                onChange={(e) => {
                  const next = e.target.value as Division;
                  setDivision(next);
                  setCategory(CATEGORIES_BY_DIV[next][0]);
                }}
                className={inputCls}
              >
                <option value="kurikulum">Kurikulum</option>
                <option value="kesiswaan">Kesiswaan</option>
                <option value="umum">Guru & PIC Kegiatan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Kategori</label>
              <select
                disabled={readOnly}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputCls}
              >
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Prioritas</label>
              <select
                disabled={readOnly}
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className={inputCls}
              >
                <option value="tinggi">Tinggi</option>
                <option value="sedang">Sedang</option>
                <option value="rendah">Rendah</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Penanggung Jawab (PIC)</label>
              <select
                disabled={readOnly}
                value={picId}
                onChange={(e) => setPicId(e.target.value)}
                className={inputCls}
              >
                <option value="">Belum Ditugaskan</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.roleTitle})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Ketergantungan (Gantt)</label>
              <select
                disabled={readOnly}
                value={dependsOnTaskId}
                onChange={(e) => setDependsOnTaskId(e.target.value)}
                className={inputCls}
              >
                <option value="">Tidak bergantung pada tugas lain</option>
                {allTasks
                  .filter((t) => t.id !== task?.id)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} · {t.title}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Tanggal Mulai</label>
              <input
                type="date"
                required
                disabled={readOnly}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Tenggat Waktu</label>
              <input
                type="date"
                required
                disabled={readOnly}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            {mode === 'edit' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Status Alur Kerja</label>
                <select
                  disabled={readOnly}
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  className={inputCls}
                >
                  {(['todo', 'in_progress', 'need_review', 'done'] as TaskStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {STATUS_LABEL[st]}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {mode === 'edit' && (
            <>
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Progres Pelaksanaan</span>
                  <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">{progress}%</span>
                </div>
                <input
                  type="range"
                  disabled={readOnly}
                  min={0}
                  max={100}
                  step={5}
                  value={progress}
                  onChange={(e) => setProgress(Number(e.target.value))}
                  className="w-full accent-[#0f2942] dark:accent-sky-400"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <FileCheck2 className="w-4 h-4 text-[#1e4b75] dark:text-sky-400" />
                  <span>Bukti Fisik / Lampiran (Wajib untuk Need Review & Done)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    disabled={readOnly}
                    value={evidenceType}
                    onChange={(e) => setEvidenceType(e.target.value as 'gdrive' | 'pdf' | 'foto' | 'tautan')}
                    className={inputCls}
                  >
                    <option value="gdrive">Tautan Google Drive</option>
                    <option value="pdf">Dokumen PDF / LPJ</option>
                    <option value="foto">Album Foto Kegiatan</option>
                    <option value="tautan">Tautan Cloud Lainnya</option>
                  </select>
                  <input
                    type="text"
                    disabled={readOnly}
                    value={evidenceLabel}
                    onChange={(e) => setEvidenceLabel(e.target.value)}
                    placeholder="Nama dokumen (mis. LPJ PAS.pdf)"
                    className={`sm:col-span-2 ${inputCls}`}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    disabled={readOnly}
                    value={evidenceUrl}
                    onChange={(e) => setEvidenceUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className={`flex-1 ${inputCls}`}
                  />
                  {evidenceUrl && (
                    <a
                      href={evidenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 text-xs font-medium text-[#1e4b75] dark:text-sky-400 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span>Buka</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
                {task?.approvedAt && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400">
                    Disetujui oleh {task.approvedBy} pada {formatDateTimeId(task.approvedAt)}.
                  </p>
                )}
              </div>

              {task?.status === 'need_review' && canApprove && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50 dark:bg-slate-800/50 -mx-6 px-6 py-4">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Keputusan Persetujuan Pimpinan</div>
                  <input
                    type="text"
                    value={approvalNote}
                    onChange={(e) => setApprovalNote(e.target.value)}
                    placeholder="Catatan persetujuan atau alasan revisi (opsional untuk ACC)..."
                    className={inputCls}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDecision('approve')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors disabled:opacity-60 whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Setujui & Tandai Done</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDecision('revision')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-amber-800 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-lg hover:bg-amber-200 dark:hover:bg-amber-900/60 transition-colors disabled:opacity-60 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Minta Revisi</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            {mode === 'edit' && task && canEdit ? (
              <button
                type="button"
                disabled={submitting}
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Tugas</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
              >
                {readOnly ? 'Tutup' : 'Batal'}
              </button>
              {canEdit && (
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-sky-600 hover:bg-[#163a5c] dark:hover:bg-sky-500 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {submitting ? 'Menyimpan...' : mode === 'create' ? 'Simpan Tugas' : 'Simpan Perubahan'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
