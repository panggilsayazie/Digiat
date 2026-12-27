import { useMemo, useState } from 'react';
import { Check, ExternalLink, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { DisciplineLog, EventChecklistItem, StaffMember, StudentProgram } from '../types/school';
import { formatDateId, todayIso } from '../utils/schoolHelpers';

interface StudentAffairsViewProps {
  programs: StudentProgram[];
  disciplineLogs: DisciplineLog[];
  checklists: EventChecklistItem[];
  staff: StaffMember[];
  onCreateProgram: (payload: { name: string; programGroup: 'osis_mpk' | 'ekskul'; picId: number | null; scheduleText: string; nextEventDate: string | null; achievementNote: string; evidenceUrl: string | null }) => Promise<void>;
  onUpdateProgram: (id: number, payload: Partial<{ name: string; programGroup: 'osis_mpk' | 'ekskul'; picId: number | null; scheduleText: string; achievementNote: string; evidenceUrl: string | null }>) => Promise<void>;
  onDeleteProgram: (id: number) => Promise<void>;
  onCreateDiscipline: (payload: { activityTitle: string; category: 'Upacara' | 'MPLS' | 'Pembinaan Karakter' | 'Ketertiban'; eventDate: string; picId: number | null; attendanceRate: number | null; notes: string; status: 'terjadwal' | 'berjalan' | 'selesai' }) => Promise<void>;
  onUpdateDiscipline: (id: number, payload: Partial<{ activityTitle: string; category: 'Upacara' | 'MPLS' | 'Pembinaan Karakter' | 'Ketertiban'; eventDate: string; attendanceRate: number | null; notes: string; status: 'terjadwal' | 'berjalan' | 'selesai' }>) => Promise<void>;
  onDeleteDiscipline: (id: number) => Promise<void>;
  onToggleChecklist: (id: number, isDone: boolean) => Promise<void>;
  onAddChecklistItem: (payload: { eventName: string; eventDate: string; itemText: string; picName: string; dueDate: string }) => Promise<void>;
  onUpdateChecklistItem: (id: number, payload: Partial<{ eventName: string; itemText: string; picName: string; dueDate: string }>) => Promise<void>;
  onDeleteChecklistItem: (id: number) => Promise<void>;
}

export function StudentAffairsView({
  programs,
  disciplineLogs,
  checklists,
  staff,
  onCreateProgram,
  onUpdateProgram,
  onDeleteProgram,
  onCreateDiscipline,
  onUpdateDiscipline,
  onDeleteDiscipline,
  onToggleChecklist,
  onAddChecklistItem,
  onUpdateChecklistItem,
  onDeleteChecklistItem,
}: StudentAffairsViewProps) {
  const [tab, setTab] = useState<'organisasi' | 'pembinaan' | 'checklist'>('organisasi');
  const [saving, setSaving] = useState(false);

  const [progModalOpen, setProgModalOpen] = useState(false);
  const [editingProg, setEditingProg] = useState<StudentProgram | null>(null);
  const [progName, setProgName] = useState('');
  const [progGroup, setProgGroup] = useState<'osis_mpk' | 'ekskul'>('ekskul');
  const [progPic, setProgPic] = useState('');
  const [progSchedule, setProgSchedule] = useState('');
  const [progAchievement, setProgAchievement] = useState('');
  const [progEvidence, setProgEvidence] = useState('');

  const [discModalOpen, setDiscModalOpen] = useState(false);
  const [editingDisc, setEditingDisc] = useState<DisciplineLog | null>(null);
  const [discTitle, setDiscTitle] = useState('');
  const [discCat, setDiscCat] = useState<'Upacara' | 'MPLS' | 'Pembinaan Karakter' | 'Ketertiban'>('Pembinaan Karakter');
  const [discDate, setDiscDate] = useState(todayIso());
  const [discRate, setDiscRate] = useState('96');
  const [discNotes, setDiscNotes] = useState('');

  const [chkModalOpen, setChkModalOpen] = useState(false);
  const [editingChk, setEditingChk] = useState<EventChecklistItem | null>(null);
  const [chkEvent, setChkEvent] = useState('Pentas Seni & Gelar Karya 2027');
  const [chkText, setChkText] = useState('');
  const [chkPic, setChkPic] = useState('');
  const [chkDue, setChkDue] = useState(todayIso());

  const groupedEvents = useMemo(() => {
    const map = new Map<string, EventChecklistItem[]>();
    for (const item of checklists) {
      const list = map.get(item.eventName) ?? [];
      list.push(item);
      map.set(item.eventName, list);
    }
    return Array.from(map.entries());
  }, [checklists]);

  const checklistDoneCount = checklists.filter((c) => c.isDone).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">OSIS, MPK & Ekskul</p>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{programs.length}</div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Unit aktif semester ini</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pembinaan & Ketertiban</p>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{disciplineLogs.length}</div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Upacara, MPLS & karakter</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Kesiapan Event Besar</p>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {checklists.length ? Math.round((checklistDoneCount / checklists.length) * 100) : 0}%
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{checklistDoneCount} dari {checklists.length} poin selesai</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
            {[
              { id: 'organisasi', label: 'OSIS, MPK & Ekskul' },
              { id: 'pembinaan', label: 'Pembinaan & Ketertiban' },
              { id: 'checklist', label: 'Checklist Event Besar' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === 'organisasi' && (
            <button
              type="button"
              onClick={() => {
                setEditingProg(null);
                setProgName('');
                setProgGroup('ekskul');
                setProgPic(staff[0] ? String(staff[0].id) : '');
                setProgSchedule('');
                setProgAchievement('');
                setProgEvidence('');
                setProgModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Program
            </button>
          )}
          {tab === 'pembinaan' && (
            <button
              type="button"
              onClick={() => {
                setEditingDisc(null);
                setDiscTitle('');
                setDiscCat('Pembinaan Karakter');
                setDiscDate(todayIso());
                setDiscRate('96');
                setDiscNotes('');
                setDiscModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Catat Kegiatan
            </button>
          )}
          {tab === 'checklist' && (
            <button
              type="button"
              onClick={() => {
                setEditingChk(null);
                setChkEvent(groupedEvents[0]?.[0] ?? 'Pentas Seni & Gelar Karya 2027');
                setChkText('');
                setChkPic(staff[0]?.fullName ?? '');
                setChkDue(todayIso());
                setChkModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Checklist
            </button>
          )}
        </div>

        {tab === 'organisasi' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[780px]">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <tr>
                  <th className="text-left px-5 py-3">Organisasi / Ekskul</th>
                  <th className="text-left px-4 py-3">Pembina</th>
                  <th className="text-left px-4 py-3">Jadwal</th>
                  <th className="text-left px-4 py-3">Capaian & Prestasi</th>
                  <th className="text-right px-5 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {programs.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{p.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {p.programGroup === 'osis_mpk' ? 'Organisasi Inti' : 'Ekstrakurikuler'}
                        {p.evidenceUrl && (
                          <>
                            {' · '}
                            <a href={p.evidenceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-[#1e4b75] dark:text-sky-400 hover:underline">
                              LPJ <ExternalLink className="w-3 h-3" />
                            </a>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">{p.picName}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{p.scheduleText}</td>
                    <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300 max-w-xs">{p.achievementNote || '—'}</td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProg(p);
                            setProgName(p.name);
                            setProgGroup(p.programGroup);
                            setProgPic(p.picId ? String(p.picId) : '');
                            setProgSchedule(p.scheduleText);
                            setProgAchievement(p.achievementNote);
                            setProgEvidence(p.evidenceUrl ?? '');
                            setProgModalOpen(true);
                          }}
                          className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                          aria-label={`Edit ${p.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => void onDeleteProgram(p.id)} className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded" aria-label={`Hapus ${p.name}`}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'pembinaan' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[780px]">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <tr>
                  <th className="text-left px-5 py-3">Kegiatan</th>
                  <th className="text-left px-4 py-3">Kategori</th>
                  <th className="text-left px-4 py-3">Tanggal</th>
                  <th className="text-right px-4 py-3">Kehadiran</th>
                  <th className="text-left px-4 py-3">Catatan</th>
                  <th className="text-right px-5 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {disciplineLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">{log.activityTitle}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{log.category}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">{formatDateId(log.eventDate)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-800 dark:text-slate-200 tabular-nums">{log.attendanceRate !== null ? `${log.attendanceRate}%` : '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-xs">{log.notes || '—'}</td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDisc(log);
                            setDiscTitle(log.activityTitle);
                            setDiscCat(log.category as typeof discCat);
                            setDiscDate(log.eventDate);
                            setDiscRate(log.attendanceRate !== null ? String(log.attendanceRate) : '');
                            setDiscNotes(log.notes);
                            setDiscModalOpen(true);
                          }}
                          className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                          aria-label={`Edit ${log.activityTitle}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => void onDeleteDiscipline(log.id)} className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded" aria-label={`Hapus ${log.activityTitle}`}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'checklist' && (
          <div className="p-5 space-y-6">
            {groupedEvents.map(([eventName, items]) => {
              const done = items.filter((i) => i.isDone).length;
              const pct = items.length ? Math.round((done / items.length) * 100) : 0;
              return (
                <div key={eventName} className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{eventName}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Pelaksanaan: {formatDateId(items[0]?.eventDate)} · {done}/{items.length} poin selesai
                      </p>
                    </div>
                    <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-[#0f766e] rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-4 py-2.5 px-2 -mx-2 rounded hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => void onToggleChecklist(item.id, !item.isDone)}
                            className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                              item.isDone
                                ? 'bg-[#0f766e] border-[#0f766e] text-white'
                                : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {item.isDone && <Check className="w-3 h-3" />}
                          </button>
                          <div className="min-w-0">
                            <div className={`text-sm ${item.isDone ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}>{item.itemText}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.picName} · {formatDateId(item.dueDate)}</div>
                          </div>
                        </div>
                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingChk(item);
                              setChkEvent(item.eventName);
                              setChkText(item.itemText);
                              setChkPic(item.picName);
                              setChkDue(item.dueDate);
                              setChkModalOpen(true);
                            }}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                            aria-label={`Edit ${item.itemText}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => void onDeleteChecklistItem(item.id)} className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded" aria-label={`Hapus ${item.itemText}`}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Program modal */}
      {progModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{editingProg ? 'Edit Program' : 'Tambah Program OSIS / Ekskul'}</h3>
              <button type="button" onClick={() => setProgModalOpen(false)} className="p-2 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                  const payload = { name: progName.trim(), programGroup: progGroup, picId: progPic ? Number(progPic) : null, scheduleText: progSchedule.trim(), nextEventDate: null, achievementNote: progAchievement.trim(), evidenceUrl: progEvidence.trim() || null };
                  if (editingProg) await onUpdateProgram(editingProg.id, payload);
                  else await onCreateProgram(payload);
                  setProgModalOpen(false);
                } finally { setSaving(false); }
              }}
              className="px-6 py-5 space-y-3.5"
            >
              <input required value={progName} onChange={(e) => setProgName(e.target.value)} placeholder="Nama unit" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <select value={progGroup} onChange={(e) => setProgGroup(e.target.value as 'osis_mpk' | 'ekskul')} className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg">
                <option value="ekskul">Ekstrakurikuler</option>
                <option value="osis_mpk">OSIS / MPK</option>
              </select>
              <select value={progPic} onChange={(e) => setProgPic(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg">
                <option value="">Pilih Pembina</option>
                {staff.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
              </select>
              <input required value={progSchedule} onChange={(e) => setProgSchedule(e.target.value)} placeholder="Jadwal latihan" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <input type="url" value={progEvidence} onChange={(e) => setProgEvidence(e.target.value)} placeholder="Tautan Drive / LPJ (opsional)" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <textarea rows={2} value={progAchievement} onChange={(e) => setProgAchievement(e.target.value)} placeholder="Catatan prestasi..." className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setProgModalOpen(false)} className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300">Batal</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg">{saving ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Discipline modal */}
      {discModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{editingDisc ? 'Edit Kegiatan Pembinaan' : 'Catat Kegiatan Pembinaan'}</h3>
              <button type="button" onClick={() => setDiscModalOpen(false)} className="p-2 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                  const payload = { activityTitle: discTitle.trim(), category: discCat, eventDate: discDate, picId: staff[0]?.id ?? null, attendanceRate: discRate ? Number(discRate) : null, notes: discNotes.trim(), status: 'berjalan' as const };
                  if (editingDisc) await onUpdateDiscipline(editingDisc.id, payload);
                  else await onCreateDiscipline(payload);
                  setDiscModalOpen(false);
                } finally { setSaving(false); }
              }}
              className="px-6 py-5 space-y-3.5"
            >
              <input required value={discTitle} onChange={(e) => setDiscTitle(e.target.value)} placeholder="Judul kegiatan" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <select value={discCat} onChange={(e) => setDiscCat(e.target.value as typeof discCat)} className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg">
                <option value="Upacara">Upacara</option>
                <option value="MPLS">MPLS</option>
                <option value="Pembinaan Karakter">Pembinaan Karakter</option>
                <option value="Ketertiban">Ketertiban</option>
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input type="date" required value={discDate} onChange={(e) => setDiscDate(e.target.value)} className="px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
                <input type="number" min={0} max={100} value={discRate} onChange={(e) => setDiscRate(e.target.value)} placeholder="Kehadiran %" className="px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              </div>
              <textarea rows={2} value={discNotes} onChange={(e) => setDiscNotes(e.target.value)} placeholder="Catatan..." className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setDiscModalOpen(false)} className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300">Batal</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg">{saving ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Checklist modal */}
      {chkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{editingChk ? 'Edit Item Checklist' : 'Tambah Item Checklist'}</h3>
              <button type="button" onClick={() => setChkModalOpen(false)} className="p-2 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                  if (editingChk) {
                    await onUpdateChecklistItem(editingChk.id, { eventName: chkEvent.trim(), itemText: chkText.trim(), picName: chkPic.trim(), dueDate: chkDue });
                  } else {
                    const matched = checklists.find((c) => c.eventName === chkEvent);
                    await onAddChecklistItem({ eventName: chkEvent.trim(), eventDate: matched?.eventDate ?? todayIso(), itemText: chkText.trim(), picName: chkPic.trim(), dueDate: chkDue });
                  }
                  setChkModalOpen(false);
                } finally { setSaving(false); }
              }}
              className="px-6 py-5 space-y-3.5"
            >
              <input required value={chkEvent} onChange={(e) => setChkEvent(e.target.value)} placeholder="Nama event besar" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <input required value={chkText} onChange={(e) => setChkText(e.target.value)} placeholder="Poin persiapan..." className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <input required value={chkPic} onChange={(e) => setChkPic(e.target.value)} placeholder="PIC" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <input type="date" required value={chkDue} onChange={(e) => setChkDue(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setChkModalOpen(false)} className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300">Batal</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg">{saving ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
