import { useState } from 'react';
import { Copy, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { Division, Priority, ProgramTemplate, StaffMember, TemplateTaskSpec } from '../types/school';
import { DIVISION_LABEL, PRIORITY_LABEL, todayIso } from '../utils/schoolHelpers';

interface TemplatesViewProps {
  templates: ProgramTemplate[];
  staff: StaffMember[];
  onCloneTemplate: (
    templateId: number,
    payload: { targetYear: string; startDate: string; picId: number | null },
  ) => Promise<void>;
  onCreateTemplate: (payload: {
    name: string;
    category: string;
    division: Division;
    description: string;
    baseYear: string;
    itemsJson: string;
  }) => Promise<void>;
  onUpdateTemplate: (
    id: number,
    payload: {
      name: string;
      category: string;
      division: Division;
      description: string;
      baseYear: string;
      itemsJson: string;
    },
  ) => Promise<void>;
  onDeleteTemplate: (id: number) => Promise<void>;
}

const inputCls =
  'w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1e4b75]';

function parseSpecs(itemsJson: string): TemplateTaskSpec[] {
  try {
    const parsed = JSON.parse(itemsJson);
    return Array.isArray(parsed) ? (parsed as TemplateTaskSpec[]) : [];
  } catch {
    return [];
  }
}

export function TemplatesView({
  templates,
  staff,
  onCloneTemplate,
  onCreateTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
}: TemplatesViewProps) {
  const [selected, setSelected] = useState<ProgramTemplate | null>(null);
  const [targetYear, setTargetYear] = useState('2027/2028');
  const [startDate, setStartDate] = useState(todayIso());
  const [picId, setPicId] = useState<string>(staff[1] ? String(staff[1].id) : '');
  const [submitting, setSubmitting] = useState(false);

  // Create / Edit template state
  const [formOpen, setFormOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<ProgramTemplate | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState('Event Besar');
  const [tplDivision, setTplDivision] = useState<Division>('kesiswaan');
  const [tplDesc, setTplDesc] = useState('');
  const [tplYear, setTplYear] = useState('2026/2027');
  const [tplItemsText, setTplItemsText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const openCreateForm = () => {
    setEditingTpl(null);
    setTplName('');
    setTplCategory('Event Besar');
    setTplDivision('kesiswaan');
    setTplDesc('');
    setTplYear('2026/2027');
    setTplItemsText('Pembentukan panitia|7|tinggi\nPelaksanaan kegiatan|3|tinggi\nPenyusunan LPJ|5|sedang');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (tpl: ProgramTemplate) => {
    setEditingTpl(tpl);
    setTplName(tpl.name);
    setTplCategory(tpl.category);
    setTplDivision(tpl.division);
    setTplDesc(tpl.description);
    setTplYear(tpl.baseYear);
    const specs = parseSpecs(tpl.itemsJson);
    setTplItemsText(
      specs.map((s) => `${s.title}|${s.durationDays}|${s.priority}`).join('\n'),
    );
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const lines = tplItemsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setFormError('Tambahkan minimal satu tahapan tugas.');
      return;
    }

    let runningOffset = 0;
    const specs: TemplateTaskSpec[] = lines.map((line) => {
      const [rawTitle, rawDur, rawPrio] = line.split('|').map((p) => p.trim());
      const durationDays = Math.max(1, Number(rawDur) || 5);
      const priority: Priority =
        rawPrio === 'tinggi' || rawPrio === 'rendah' ? rawPrio : 'sedang';
      const item: TemplateTaskSpec = {
        title: rawTitle || 'Tahapan Kegiatan',
        category: tplCategory.trim() || 'Operasional',
        offsetDays: runningOffset,
        durationDays,
        priority,
      };
      runningOffset += durationDays;
      return item;
    });

    setSubmitting(true);
    try {
      const payload = {
        name: tplName.trim(),
        category: tplCategory.trim(),
        division: tplDivision,
        description: tplDesc.trim(),
        baseYear: tplYear.trim(),
        itemsJson: JSON.stringify(specs),
      };
      if (editingTpl) {
        await onUpdateTemplate(editingTpl.id, payload);
      } else {
        await onCreateTemplate(payload);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan template.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    try {
      await onCloneTemplate(selected.id, {
        targetYear: targetYear.trim(),
        startDate,
        picId: picId ? Number(picId) : null,
      });
      setSelected(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Template Program Kerja Tahunan</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Duplikasi checklist kegiatan tahunan (PPDB, MPLS, PAS) ke tahun ajaran baru dengan penyesuaian tanggal otomatis. Semua tugas hasil kloning langsung masuk ke Task Tracker dan tercatat di Audit Trail.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-sky-600 rounded-lg hover:bg-[#163a5c] dark:hover:bg-sky-500 transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Tambah Template</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {templates.map((tpl) => {
          const specs = parseSpecs(tpl.itemsJson);
          return (
            <div
              key={tpl.id}
              className="bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {DIVISION_LABEL[tpl.division]} · {tpl.category} · Basis {tpl.baseYear}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditForm(tpl)}
                      className="p-1.5 text-slate-400 hover:text-[#1e4b75] dark:hover:text-sky-400 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Edit template"
                      aria-label="Edit template"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteTemplate(tpl.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-950/40"
                      title="Hapus template"
                      aria-label="Hapus template"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <h3 className="mt-1.5 text-base font-semibold text-slate-900 dark:text-slate-100">{tpl.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{tpl.description}</p>

                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Cakupan {specs.length} tahapan tugas:
                  </div>
                  <ol className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                    {specs.map((item, idx) => (
                      <li key={idx} className="flex items-start justify-between gap-2">
                        <span>
                          <span className="font-mono text-slate-400 dark:text-slate-500 mr-1.5">{idx + 1}.</span>
                          {item.title}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">
                          {item.durationDays}h
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelected(tpl)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#0f2942] dark:bg-sky-600 rounded-lg hover:bg-[#163a5c] dark:hover:bg-sky-500 transition-colors whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Clone ke Tahun Ajaran Baru</span>
              </button>
            </div>
          );
        })}
        {templates.length === 0 && (
          <div className="lg:col-span-3 py-12 text-center text-sm text-slate-400 dark:text-slate-500 bg-white/95 dark:bg-slate-900/90 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
            Belum ada template program kerja. Klik Tambah Template untuk membuat baru.
          </div>
        )}
      </div>

      {/* Clone Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Clone Template Program</h3>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleClone} className="px-6 py-5 space-y-4">
              <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                <div className="font-semibold text-slate-900 dark:text-slate-100">{selected.name}</div>
                <p className="mt-0.5">
                  Prioritas utama:{' '}
                  {parseSpecs(selected.itemsJson).filter((i) => i.priority === 'tinggi').length}{' '}
                  tahapan berprioritas {PRIORITY_LABEL.tinggi}.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tahun Ajaran Tujuan</label>
                <input
                  required
                  value={targetYear}
                  onChange={(e) => setTargetYear(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tanggal Mulai Pelaksanaan</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">PIC Penanggung Jawab Awal</label>
                <select value={picId} onChange={(e) => setPicId(e.target.value)} className={inputCls}>
                  <option value="">Biarkan belum ditugaskan</option>
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-sky-600 rounded-lg hover:bg-[#163a5c] dark:hover:bg-sky-500 disabled:opacity-60"
                >
                  {submitting ? 'Mengkloning...' : 'Buat Daftar Tugas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Template Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingTpl ? 'Edit Template Program' : 'Tambah Template Program'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTemplate} className="overflow-y-auto px-6 py-5 space-y-4">
              {formError && (
                <div className="px-3 py-2 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
                  {formError}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Nama Template</label>
                <input
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Contoh: Persiapan Class Meeting Semester"
                  className={inputCls}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Bidang</label>
                  <select
                    value={tplDivision}
                    onChange={(e) => setTplDivision(e.target.value as Division)}
                    className={inputCls}
                  >
                    <option value="kurikulum">Kurikulum</option>
                    <option value="kesiswaan">Kesiswaan</option>
                    <option value="umum">Guru & PIC Kegiatan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Kategori</label>
                  <input
                    required
                    value={tplCategory}
                    onChange={(e) => setTplCategory(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tahun Basis</label>
                  <input
                    required
                    value={tplYear}
                    onChange={(e) => setTplYear(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Deskripsi Singkat</label>
                <textarea
                  rows={2}
                  value={tplDesc}
                  onChange={(e) => setTplDesc(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tahapan Tugas (1 baris: Judul|DurasiHari|Prioritas)
                </label>
                <textarea
                  rows={5}
                  required
                  value={tplItemsText}
                  onChange={(e) => setTplItemsText(e.target.value)}
                  placeholder="Rapat persiapan|5|tinggi"
                  className={`${inputCls} font-mono text-xs`}
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Prioritas yang didukung: tinggi, sedang, rendah.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-sky-600 rounded-lg hover:bg-[#163a5c] dark:hover:bg-sky-500 disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : editingTpl ? 'Simpan Perubahan' : 'Simpan Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
