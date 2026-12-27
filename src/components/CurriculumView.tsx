import { useMemo, useState } from 'react';
import { ExternalLink, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { AssessmentItem, CurriculumDoc, StaffMember, SupervisionItem } from '../types/school';
import { formatDateId, todayIso } from '../utils/schoolHelpers';

interface CurriculumViewProps {
  docs: CurriculumDoc[];
  assessments: AssessmentItem[];
  supervisions: SupervisionItem[];
  staff: StaffMember[];
  onCreateDoc: (payload: { teacherId: number; subject: string; gradeLevel: string; docType: 'Modul Ajar / RPP' | 'ATP' | 'Prota' | 'Promes'; semester: string; status: CurriculumDoc['status']; driveUrl: string | null }) => Promise<void>;
  onUpdateDoc: (id: number, patch: Partial<{ teacherId: number; subject: string; gradeLevel: string; docType: 'Modul Ajar / RPP' | 'ATP' | 'Prota' | 'Promes'; semester: string; status: CurriculumDoc['status']; driveUrl: string | null }>) => Promise<void>;
  onDeleteDoc: (id: number) => Promise<void>;
  onCreateAssessment: (payload: { title: string; assessmentType: 'Sumatif' | 'PTS' | 'PAS' | 'Ujian Sekolah'; subject: string; gradeLevel: string; examDate: string; venue: string; coordinatorId: number | null; gradingStatus: AssessmentItem['gradingStatus']; inputProgress: number }) => Promise<void>;
  onUpdateAssessment: (id: number, patch: Partial<{ title: string; assessmentType: 'Sumatif' | 'PTS' | 'PAS' | 'Ujian Sekolah'; subject: string; gradeLevel: string; examDate: string; venue: string; coordinatorId: number | null; gradingStatus: AssessmentItem['gradingStatus']; inputProgress: number }>) => Promise<void>;
  onDeleteAssessment: (id: number) => Promise<void>;
  onCreateSupervision: (payload: { teacherId: number; observerName: string; classRoom: string; subject: string; scheduledDate: string; timeSlot: string; feedback: string }) => Promise<void>;
  onUpdateSupervision: (id: number, patch: Partial<{ teacherId: number; observerName: string; classRoom: string; subject: string; scheduledDate: string; timeSlot: string; status: SupervisionItem['status']; score: number | null; feedback: string }>) => Promise<void>;
  onDeleteSupervision: (id: number) => Promise<void>;
}

const DOC_STATUS_LABEL: Record<CurriculumDoc['status'], string> = {
  belum: 'Belum Mulai',
  draf: 'Draf',
  review: 'Perlu Review',
  selesai: 'Terverifikasi',
};

export function CurriculumView({
  docs,
  assessments,
  supervisions,
  staff,
  onCreateDoc,
  onUpdateDoc,
  onDeleteDoc,
  onCreateAssessment,
  onUpdateAssessment,
  onDeleteAssessment,
  onCreateSupervision,
  onUpdateSupervision,
  onDeleteSupervision,
}: CurriculumViewProps) {
  const [tab, setTab] = useState<'perangkat' | 'asesmen' | 'supervisi'>('perangkat');
  const [docTypeFilter, setDocTypeFilter] = useState('semua');
  const [saving, setSaving] = useState(false);

  // Doc modal state
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<CurriculumDoc | null>(null);
  const [teacherId, setTeacherId] = useState(staff[0] ? String(staff[0].id) : '');
  const [subject, setSubject] = useState('');
  const [gradeLevel, setGradeLevel] = useState('Kelas XI');
  const [docType, setDocType] = useState<'Modul Ajar / RPP' | 'ATP' | 'Prota' | 'Promes'>('Modul Ajar / RPP');
  const [driveUrl, setDriveUrl] = useState('');
  const [docStatus, setDocStatus] = useState<CurriculumDoc['status']>('draf');

  // Assessment modal state
  const [asmModalOpen, setAsmModalOpen] = useState(false);
  const [editingAsm, setEditingAsm] = useState<AssessmentItem | null>(null);
  const [asmTitle, setAsmTitle] = useState('');
  const [asmType, setAsmType] = useState<'Sumatif' | 'PTS' | 'PAS' | 'Ujian Sekolah'>('Sumatif');
  const [asmSubject, setAsmSubject] = useState('');
  const [asmGrade, setAsmGrade] = useState('Kelas X–XII');
  const [asmDate, setAsmDate] = useState(todayIso());
  const [asmVenue, setAsmVenue] = useState('Gedung Utama');
  const [asmCoord, setAsmCoord] = useState('');

  // Supervision modal state
  const [supModalOpen, setSupModalOpen] = useState(false);
  const [editingSup, setEditingSup] = useState<SupervisionItem | null>(null);
  const [supTeacherId, setSupTeacherId] = useState(staff[0] ? String(staff[0].id) : '');
  const [supObserver, setSupObserver] = useState('Dr. Hendra Wijaya');
  const [supClass, setSupClass] = useState('XI MIPA 1');
  const [supSubject, setSupSubject] = useState('');
  const [supDate, setSupDate] = useState(todayIso());
  const [supTime, setSupTime] = useState('08:00 – 09:30');
  const [supScore, setSupScore] = useState('');
  const [supFeedback, setSupFeedback] = useState('');

  const filteredDocs = useMemo(
    () => (docTypeFilter === 'semua' ? docs : docs.filter((d) => d.docType === docTypeFilter)),
    [docs, docTypeFilter],
  );

  const docSummary = useMemo(() => {
    const done = docs.filter((d) => d.status === 'selesai').length;
    return { done, total: docs.length, pct: docs.length ? Math.round((done / docs.length) * 100) : 0 };
  }, [docs]);

  const avgAssessmentInput = useMemo(
    () => (assessments.length ? Math.round(assessments.reduce((s, a) => s + a.inputProgress, 0) / assessments.length) : 0),
    [assessments],
  );

  const openCreateDoc = () => {
    setEditingDoc(null);
    setTeacherId(staff[0] ? String(staff[0].id) : '');
    setSubject('');
    setGradeLevel('Kelas XI');
    setDocType('Modul Ajar / RPP');
    setDriveUrl('');
    setDocStatus('draf');
    setDocModalOpen(true);
  };

  const openEditDoc = (d: CurriculumDoc) => {
    setEditingDoc(d);
    setTeacherId(String(d.teacherId));
    setSubject(d.subject);
    setGradeLevel(d.gradeLevel);
    setDocType(d.docType as typeof docType);
    setDriveUrl(d.driveUrl ?? '');
    setDocStatus(d.status);
    setDocModalOpen(true);
  };

  const openCreateAsm = () => {
    setEditingAsm(null);
    setAsmTitle('');
    setAsmType('Sumatif');
    setAsmSubject('');
    setAsmGrade('Kelas X');
    setAsmDate(todayIso());
    setAsmVenue('Gedung Utama');
    setAsmCoord(staff[0] ? String(staff[0].id) : '');
    setAsmModalOpen(true);
  };

  const openEditAsm = (a: AssessmentItem) => {
    setEditingAsm(a);
    setAsmTitle(a.title);
    setAsmType(a.assessmentType as typeof asmType);
    setAsmSubject(a.subject);
    setAsmGrade(a.gradeLevel);
    setAsmDate(a.examDate);
    setAsmVenue(a.venue);
    setAsmCoord(a.coordinatorId ? String(a.coordinatorId) : '');
    setAsmModalOpen(true);
  };

  const openCreateSup = () => {
    setEditingSup(null);
    setSupTeacherId(staff[0] ? String(staff[0].id) : '');
    setSupObserver('Dr. Hendra Wijaya');
    setSupClass('XI MIPA 1');
    setSupSubject('');
    setSupDate(todayIso());
    setSupTime('08:00 – 09:30');
    setSupScore('');
    setSupFeedback('');
    setSupModalOpen(true);
  };

  const openEditSup = (s: SupervisionItem) => {
    setEditingSup(s);
    setSupTeacherId(String(s.teacherId));
    setSupObserver(s.observerName);
    setSupClass(s.classRoom);
    setSupSubject(s.subject);
    setSupDate(s.scheduledDate);
    setSupTime(s.timeSlot);
    setSupScore(s.score !== null ? String(s.score) : '');
    setSupFeedback(s.feedback);
    setSupModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Ketercapaian Perangkat Ajar</p>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{docSummary.pct}%</div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{docSummary.done} terverifikasi dari {docSummary.total} dokumen</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Rata-rata Input Nilai Asesmen</p>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{avgAssessmentInput}%</div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{assessments.length} agenda Sumatif, PTS, PAS & US</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Supervisi Akademik Kelas</p>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {supervisions.filter((s) => s.status === 'selesai').length}/{supervisions.length}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Sesi observasi telah selesai</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
            {[
              { id: 'perangkat', label: 'Perangkat Ajar' },
              { id: 'asesmen', label: 'Jadwal & Asesmen' },
              { id: 'supervisi', label: 'Supervisi Akademik' },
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

          {tab === 'perangkat' && (
            <div className="flex items-center gap-2">
              <select value={docTypeFilter} onChange={(e) => setDocTypeFilter(e.target.value)} className="px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200">
                <option value="semua">Semua Jenis</option>
                <option value="Modul Ajar / RPP">Modul Ajar / RPP</option>
                <option value="ATP">ATP</option>
                <option value="Prota">Prota</option>
                <option value="Promes">Promes</option>
              </select>
              <button type="button" onClick={openCreateDoc} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg whitespace-nowrap">
                <Plus className="w-3.5 h-3.5" /> Tambah Dokumen
              </button>
            </div>
          )}

          {tab === 'asesmen' && (
            <button type="button" onClick={openCreateAsm} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg whitespace-nowrap">
              <Plus className="w-3.5 h-3.5" /> Tambah Asesmen
            </button>
          )}

          {tab === 'supervisi' && (
            <button type="button" onClick={openCreateSup} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg whitespace-nowrap">
              <Plus className="w-3.5 h-3.5" /> Jadwalkan Supervisi
            </button>
          )}
        </div>

        {tab === 'perangkat' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[820px]">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <tr>
                  <th className="text-left px-5 py-3">Guru Mata Pelajaran</th>
                  <th className="text-left px-4 py-3">Mapel & Kelas</th>
                  <th className="text-left px-4 py-3">Jenis</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3">Tautan Drive</th>
                  <th className="text-right px-5 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredDocs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">{doc.teacherName}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{doc.subject} · {doc.gradeLevel}</td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{doc.docType}</td>
                    <td className="px-4 py-3">
                      <select
                        value={doc.status}
                        onChange={(e) => void onUpdateDoc(doc.id, { status: e.target.value as CurriculumDoc['status'] })}
                        className="text-xs font-medium bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 text-slate-800 dark:text-slate-200"
                      >
                        {(Object.keys(DOC_STATUS_LABEL) as CurriculumDoc['status'][]).map((st) => (
                          <option key={st} value={st}>{DOC_STATUS_LABEL[st]}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      {doc.driveUrl ? (
                        <a href={doc.driveUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-[#1e4b75] dark:text-sky-400 hover:underline">
                          Buka Drive <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : <span className="text-xs text-slate-400">—</span>}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => openEditDoc(doc)} className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded" aria-label={`Edit ${doc.subject}`}><Pencil className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => void onDeleteDoc(doc.id)} className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded" aria-label={`Hapus ${doc.subject}`}><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'asesmen' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[840px]">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <tr>
                  <th className="text-left px-5 py-3">Agenda Asesmen</th>
                  <th className="text-left px-4 py-3">Jenis</th>
                  <th className="text-left px-4 py-3">Tanggal & Lokasi</th>
                  <th className="text-left px-4 py-3">Input Nilai</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-5 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {assessments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{a.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{a.subject} · {a.gradeLevel}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">{a.assessmentType}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      <div className="font-mono tabular-nums">{formatDateId(a.examDate)}</div>
                      <div>{a.venue}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={a.inputProgress}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            void onUpdateAssessment(a.id, {
                              inputProgress: val,
                              gradingStatus: val === 100 ? 'terverifikasi' : val > 0 ? 'proses' : 'belum',
                            });
                          }}
                          className="w-20 accent-[#0f2942] dark:accent-sky-400"
                        />
                        <span className="font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">{a.inputProgress}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={a.gradingStatus}
                        onChange={(e) => {
                          const st = e.target.value as AssessmentItem['gradingStatus'];
                          void onUpdateAssessment(a.id, {
                            gradingStatus: st,
                            inputProgress: st === 'terverifikasi' ? 100 : st === 'belum' ? 0 : a.inputProgress,
                          });
                        }}
                        className="text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
                      >
                        <option value="belum">Belum Input</option>
                        <option value="proses">Proses</option>
                        <option value="terverifikasi">Terverifikasi</option>
                      </select>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => openEditAsm(a)} className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded" aria-label={`Edit ${a.title}`}><Pencil className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => void onDeleteAssessment(a.id)} className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded" aria-label={`Hapus ${a.title}`}><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'supervisi' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[820px]">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <tr>
                  <th className="text-left px-5 py-3">Guru & Mapel</th>
                  <th className="text-left px-4 py-3">Kelas</th>
                  <th className="text-left px-4 py-3">Supervisor</th>
                  <th className="text-left px-4 py-3">Jadwal</th>
                  <th className="text-right px-4 py-3">Skor</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-5 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {supervisions.map((sup) => (
                  <tr key={sup.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{sup.teacherName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{sup.subject}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">{sup.classRoom}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{sup.observerName}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      <div className="font-mono tabular-nums">{formatDateId(sup.scheduledDate)}</div>
                      <div>{sup.timeSlot}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                      {sup.score !== null ? sup.score : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={sup.status}
                        onChange={(e) => void onUpdateSupervision(sup.id, { status: e.target.value as SupervisionItem['status'] })}
                        className="text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
                      >
                        <option value="terjadwal">Terjadwal</option>
                        <option value="selesai">Selesai</option>
                        <option value="ditunda">Ditunda</option>
                      </select>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => openEditSup(sup)} className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded" aria-label={`Edit supervisi ${sup.classRoom}`}><Pencil className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => void onDeleteSupervision(sup.id)} className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded" aria-label={`Hapus supervisi ${sup.classRoom}`}><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Doc modal */}
      {docModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{editingDoc ? 'Edit Perangkat Ajar' : 'Tambah Perangkat Ajar'}</h3>
              <button type="button" onClick={() => setDocModalOpen(false)} className="p-2 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                  const payload = { teacherId: Number(teacherId || staff[0]?.id), subject: subject.trim(), gradeLevel: gradeLevel.trim(), docType, semester: 'Genap 2026/2027', status: docStatus, driveUrl: driveUrl.trim() || null };
                  if (editingDoc) await onUpdateDoc(editingDoc.id, payload);
                  else await onCreateDoc(payload);
                  setDocModalOpen(false);
                } finally {
                  setSaving(false);
                }
              }}
              className="px-6 py-5 space-y-3.5"
            >
              <select value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg">
                {staff.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Mata pelajaran" className="px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
                <input required value={gradeLevel} onChange={(e) => setGradeLevel(e.target.value)} placeholder="Kelas" className="px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select value={docType} onChange={(e) => setDocType(e.target.value as typeof docType)} className="px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg">
                  <option value="Modul Ajar / RPP">Modul Ajar / RPP</option>
                  <option value="ATP">ATP</option>
                  <option value="Prota">Prota</option>
                  <option value="Promes">Promes</option>
                </select>
                <select value={docStatus} onChange={(e) => setDocStatus(e.target.value as CurriculumDoc['status'])} className="px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg">
                  {(Object.keys(DOC_STATUS_LABEL) as CurriculumDoc['status'][]).map((st) => <option key={st} value={st}>{DOC_STATUS_LABEL[st]}</option>)}
                </select>
              </div>
              <input type="url" value={driveUrl} onChange={(e) => setDriveUrl(e.target.value)} placeholder="https://drive.google.com/..." className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setDocModalOpen(false)} className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300">Batal</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg">{saving ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assessment modal */}
      {asmModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{editingAsm ? 'Edit Agenda Asesmen' : 'Tambah Agenda Asesmen'}</h3>
              <button type="button" onClick={() => setAsmModalOpen(false)} className="p-2 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                  const payload = { title: asmTitle.trim(), assessmentType: asmType, subject: asmSubject.trim(), gradeLevel: asmGrade.trim(), examDate: asmDate, venue: asmVenue.trim(), coordinatorId: asmCoord ? Number(asmCoord) : null, gradingStatus: editingAsm?.gradingStatus ?? 'belum', inputProgress: editingAsm?.inputProgress ?? 0 };
                  if (editingAsm) await onUpdateAssessment(editingAsm.id, payload);
                  else await onCreateAssessment(payload);
                  setAsmModalOpen(false);
                } finally {
                  setSaving(false);
                }
              }}
              className="px-6 py-5 space-y-3.5"
            >
              <input required value={asmTitle} onChange={(e) => setAsmTitle(e.target.value)} placeholder="Judul asesmen" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <div className="grid grid-cols-2 gap-3">
                <select value={asmType} onChange={(e) => setAsmType(e.target.value as typeof asmType)} className="px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg">
                  <option value="Sumatif">Sumatif</option>
                  <option value="PTS">PTS</option>
                  <option value="PAS">PAS</option>
                  <option value="Ujian Sekolah">Ujian Sekolah</option>
                </select>
                <input required value={asmGrade} onChange={(e) => setAsmGrade(e.target.value)} placeholder="Jenjang" className="px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              </div>
              <input required value={asmSubject} onChange={(e) => setAsmSubject(e.target.value)} placeholder="Mata pelajaran" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <div className="grid grid-cols-2 gap-3">
                <input type="date" required value={asmDate} onChange={(e) => setAsmDate(e.target.value)} className="px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
                <input required value={asmVenue} onChange={(e) => setAsmVenue(e.target.value)} placeholder="Lokasi" className="px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              </div>
              <select value={asmCoord} onChange={(e) => setAsmCoord(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg">
                <option value="">Pilih Koordinator</option>
                {staff.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
              </select>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setAsmModalOpen(false)} className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300">Batal</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg">{saving ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supervision modal */}
      {supModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{editingSup ? 'Edit Jadwal Supervisi' : 'Jadwalkan Supervisi Akademik'}</h3>
              <button type="button" onClick={() => setSupModalOpen(false)} className="p-2 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                  if (editingSup) {
                    await onUpdateSupervision(editingSup.id, {
                      teacherId: Number(supTeacherId || staff[0]?.id),
                      observerName: supObserver.trim(),
                      classRoom: supClass.trim(),
                      subject: supSubject.trim(),
                      scheduledDate: supDate,
                      timeSlot: supTime.trim(),
                      score: supScore ? Number(supScore) : null,
                      feedback: supFeedback.trim(),
                    });
                  } else {
                    await onCreateSupervision({
                      teacherId: Number(supTeacherId || staff[0]?.id),
                      observerName: supObserver.trim(),
                      classRoom: supClass.trim(),
                      subject: supSubject.trim(),
                      scheduledDate: supDate,
                      timeSlot: supTime.trim(),
                      feedback: supFeedback.trim(),
                    });
                  }
                  setSupModalOpen(false);
                } finally {
                  setSaving(false);
                }
              }}
              className="px-6 py-5 space-y-3.5"
            >
              <select value={supTeacherId} onChange={(e) => setSupTeacherId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg">
                {staff.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
              </select>
              <input required value={supObserver} onChange={(e) => setSupObserver(e.target.value)} placeholder="Supervisor" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <div className="grid grid-cols-2 gap-3">
                <input required value={supClass} onChange={(e) => setSupClass(e.target.value)} placeholder="Kelas" className="px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
                <input required value={supSubject} onChange={(e) => setSupSubject(e.target.value)} placeholder="Mata pelajaran" className="px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input type="date" required value={supDate} onChange={(e) => setSupDate(e.target.value)} className="px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
                <input required value={supTime} onChange={(e) => setSupTime(e.target.value)} placeholder="Jam" className="px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
                <input type="number" min={0} max={100} value={supScore} onChange={(e) => setSupScore(e.target.value)} placeholder="Skor" className="px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              </div>
              <textarea rows={2} value={supFeedback} onChange={(e) => setSupFeedback(e.target.value)} placeholder="Catatan observasi..." className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setSupModalOpen(false)} className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300">Batal</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg">{saving ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
