import { useState } from 'react';
import { ExternalLink, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { Division, FacilityItem, StaffMember, TaskItem } from '../types/school';
import { DIVISION_LABEL, formatDateId, todayIso } from '../utils/schoolHelpers';

interface GuruPicViewProps {
  staff: StaffMember[];
  tasks: TaskItem[];
  facilities: FacilityItem[];
  onCreateStaff: (payload: {
    fullName: string;
    roleTitle: string;
    subjectOrUnit: string;
    division: Division;
    email: string;
    phone: string;
    isPicKegiatan: boolean;
  }) => Promise<void>;
  onUpdateStaff: (
    id: number,
    payload: {
      fullName: string;
      roleTitle: string;
      subjectOrUnit: string;
      division: Division;
      email: string;
      phone: string;
      isPicKegiatan: boolean;
    },
  ) => Promise<void>;
  onDeleteStaff: (id: number) => Promise<void>;
  onCreateFacility: (payload: {
    title: string;
    area: string;
    category: 'Renovasi' | 'Pemeliharaan' | 'Pengadaan' | 'Ruang Bersama';
    startDate: string;
    endDate: string;
    picId: number | null;
    budgetText: string;
    status: 'rencana' | 'berjalan' | 'selesai';
    notes: string;
  }) => Promise<void>;
  onUpdateFacility: (
    id: number,
    patch: {
      title?: string;
      area?: string;
      category?: 'Renovasi' | 'Pemeliharaan' | 'Pengadaan' | 'Ruang Bersama';
      startDate?: string;
      endDate?: string;
      picId?: number | null;
      budgetText?: string;
      status?: FacilityItem['status'];
      notes?: string;
    },
  ) => Promise<void>;
  onDeleteFacility: (id: number) => Promise<void>;
}

export function GuruPicView({
  staff,
  tasks,
  facilities,
  onCreateStaff,
  onUpdateStaff,
  onDeleteStaff,
  onCreateFacility,
  onUpdateFacility,
  onDeleteFacility,
}: GuruPicViewProps) {
  const [tab, setTab] = useState<'guru' | 'penugasan'>('guru');
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [facModalOpen, setFacModalOpen] = useState(false);
  const [editingFac, setEditingFac] = useState<FacilityItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [subjectOrUnit, setSubjectOrUnit] = useState('');
  const [division, setDivision] = useState<Division>('kurikulum');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [isPicKegiatan, setIsPicKegiatan] = useState(true);

  const [facTitle, setFacTitle] = useState('');
  const [facArea, setFacArea] = useState('');
  const [facCategory, setFacCategory] = useState<'Renovasi' | 'Pemeliharaan' | 'Pengadaan' | 'Ruang Bersama'>('Pemeliharaan');
  const [facStart, setFacStart] = useState(todayIso());
  const [facEnd, setFacEnd] = useState(todayIso());
  const [facBudget, setFacBudget] = useState('');
  const [facPicId, setFacPicId] = useState('');
  const [facStatus, setFacStatus] = useState<FacilityItem['status']>('rencana');
  const [facNotes, setFacNotes] = useState('');

  const openCreateStaff = () => {
    setEditingStaff(null);
    setFullName('');
    setRoleTitle('Guru Mata Pelajaran');
    setSubjectOrUnit('');
    setDivision('kurikulum');
    setEmail('');
    setPhone('');
    setIsPicKegiatan(false);
    setError(null);
    setStaffModalOpen(true);
  };

  const openEditStaff = (s: StaffMember) => {
    setEditingStaff(s);
    setFullName(s.fullName);
    setRoleTitle(s.roleTitle);
    setSubjectOrUnit(s.subjectOrUnit);
    setDivision(s.division);
    setEmail(s.email);
    setPhone(s.phone);
    setIsPicKegiatan(s.isPicKegiatan);
    setError(null);
    setStaffModalOpen(true);
  };

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        fullName: fullName.trim(),
        roleTitle: roleTitle.trim(),
        subjectOrUnit: subjectOrUnit.trim(),
        division,
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        isPicKegiatan,
      };
      if (editingStaff) await onUpdateStaff(editingStaff.id, payload);
      else await onCreateStaff(payload);
      setStaffModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data guru/PIC.');
    } finally {
      setSaving(false);
    }
  };

  const openCreateFac = () => {
    setEditingFac(null);
    setFacTitle('');
    setFacArea('');
    setFacCategory('Pemeliharaan');
    setFacStart(todayIso());
    setFacEnd(todayIso());
    setFacBudget('');
    setFacPicId(staff[0] ? String(staff[0].id) : '');
    setFacStatus('rencana');
    setFacNotes('');
    setError(null);
    setFacModalOpen(true);
  };

  const openEditFac = (item: FacilityItem) => {
    setEditingFac(item);
    setFacTitle(item.title);
    setFacArea(item.area);
    setFacCategory(item.category as typeof facCategory);
    setFacStart(item.startDate);
    setFacEnd(item.endDate);
    setFacBudget(item.budgetText);
    setFacPicId(item.picId ? String(item.picId) : '');
    setFacStatus(item.status);
    setFacNotes(item.notes);
    setError(null);
    setFacModalOpen(true);
  };

  const handleSaveFac = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        title: facTitle.trim(),
        area: facArea.trim(),
        category: facCategory,
        startDate: facStart,
        endDate: facEnd,
        picId: facPicId ? Number(facPicId) : null,
        budgetText: facBudget.trim(),
        status: facStatus,
        notes: facNotes.trim(),
      };
      if (editingFac) await onUpdateFacility(editingFac.id, payload);
      else await onCreateFacility(payload);
      setFacModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan agenda pendukung.');
    } finally {
      setSaving(false);
    }
  };

  const picCount = staff.filter((s) => s.isPicKegiatan).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Guru & Tendik</p>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{staff.length}</div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Terdaftar dalam direktori aktif</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">PIC Kegiatan Aktif</p>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#1e4b75] dark:text-sky-400 tabular-nums">{picCount}</div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Bertanggung jawab pada program kerja</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Agenda Dukungan & Ruang</p>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{facilities.length}</div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Koordinasi logistik & fasilitas kegiatan</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('guru')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'guru'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Daftar Guru & PIC Kegiatan
            </button>
            <button
              type="button"
              onClick={() => setTab('penugasan')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'penugasan'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Logistik & Ruang Kegiatan
            </button>
          </div>

          {tab === 'guru' ? (
            <button
              type="button"
              onClick={openCreateStaff}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg hover:bg-[#163a5c] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Guru / PIC</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={openCreateFac}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg hover:bg-[#163a5c] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Agenda</span>
            </button>
          )}
        </div>

        {tab === 'guru' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[820px]">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <tr>
                  <th className="text-left px-5 py-3">Nama & Jabatan</th>
                  <th className="text-left px-4 py-3">Mapel / Unit</th>
                  <th className="text-left px-4 py-3">Bidang</th>
                  <th className="text-left px-4 py-3">Peran Kegiatan</th>
                  <th className="text-left px-4 py-3">Kontak</th>
                  <th className="text-right px-4 py-3">Tugas</th>
                  <th className="text-right px-5 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {staff.map((s) => {
                  const taskCount = tasks.filter((t) => t.picId === s.id).length;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{s.fullName}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{s.roleTitle}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{s.subjectOrUnit}</td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{DIVISION_LABEL[s.division]}</td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700 dark:text-slate-200">
                        {s.isPicKegiatan ? 'PIC Kegiatan' : 'Guru / Tendik'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        <div>{s.email}</div>
                        {s.phone && <div className="font-mono">{s.phone}</div>}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-800 dark:text-slate-200 tabular-nums">
                        {taskCount}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditStaff(s)}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                            aria-label={`Edit ${s.fullName}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteStaff(s.id)}
                            className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
                            aria-label={`Hapus ${s.fullName}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'penugasan' && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[820px]">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <tr>
                  <th className="text-left px-5 py-3">Agenda / Logistik</th>
                  <th className="text-left px-4 py-3">Area / Ruang</th>
                  <th className="text-left px-4 py-3">Rentang Jadwal</th>
                  <th className="text-left px-4 py-3">PIC</th>
                  <th className="text-right px-4 py-3">Anggaran</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-5 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {facilities.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{item.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {item.category}
                        {item.evidenceUrl && (
                          <>
                            {' · '}
                            <a href={item.evidenceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-[#1e4b75] dark:text-sky-400 hover:underline">
                              Bukti <ExternalLink className="w-3 h-3" />
                            </a>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700 dark:text-slate-300">{item.area}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {formatDateId(item.startDate)} – {formatDateId(item.endDate)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">{item.picName}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                      {item.budgetText || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={item.status}
                        onChange={(e) => void onUpdateFacility(item.id, { status: e.target.value as FacilityItem['status'] })}
                        className="text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
                      >
                        <option value="rencana">Rencana</option>
                        <option value="berjalan">Berjalan</option>
                        <option value="selesai">Selesai</option>
                      </select>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditFac(item)}
                          className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                          aria-label={`Edit ${item.title}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteFacility(item.id)}
                          className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
                          aria-label={`Hapus ${item.title}`}
                        >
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
      </div>

      {/* Staff modal */}
      {staffModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingStaff ? 'Edit Guru / PIC Kegiatan' : 'Tambah Guru / PIC Kegiatan'}
              </h3>
              <button type="button" onClick={() => setStaffModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveStaff} className="px-6 py-5 space-y-3.5">
              {error && <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-2.5 rounded-lg">{error}</p>}
              <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Nama lengkap & gelar" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <div className="grid grid-cols-2 gap-3">
                <input required value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} placeholder="Jabatan" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
                <input required value={subjectOrUnit} onChange={(e) => setSubjectOrUnit(e.target.value)} placeholder="Mapel / Unit" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              </div>
              <select value={division} onChange={(e) => setDivision(e.target.value as Division)} className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg">
                <option value="kurikulum">Kurikulum</option>
                <option value="kesiswaan">Kesiswaan</option>
                <option value="umum">Guru & PIC Kegiatan</option>
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="No. HP / WA" className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input type="checkbox" checked={isPicKegiatan} onChange={(e) => setIsPicKegiatan(e.target.checked)} className="accent-[#0f2942] w-4 h-4" />
                <span>Tandai sebagai PIC Kegiatan aktif</span>
              </label>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setStaffModalOpen(false)} className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">Batal</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg">{saving ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Facility/Support modal */}
      {facModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingFac ? 'Edit Agenda Logistik & Ruang' : 'Tambah Agenda Logistik & Ruang'}
              </h3>
              <button type="button" onClick={() => setFacModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveFac} className="px-6 py-5 space-y-3.5">
              {error && <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 p-2.5 rounded-lg">{error}</p>}
              <input required value={facTitle} onChange={(e) => setFacTitle(e.target.value)} placeholder="Judul kegiatan / pengadaan" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <div className="grid grid-cols-2 gap-3">
                <input required value={facArea} onChange={(e) => setFacArea(e.target.value)} placeholder="Area (mis. Aula Utama)" className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
                <select value={facCategory} onChange={(e) => setFacCategory(e.target.value as typeof facCategory)} className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg">
                  <option value="Renovasi">Renovasi</option>
                  <option value="Pemeliharaan">Pemeliharaan</option>
                  <option value="Pengadaan">Pengadaan</option>
                  <option value="Ruang Bersama">Ruang Bersama</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input type="date" required value={facStart} onChange={(e) => setFacStart(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
                <input type="date" required value={facEnd} onChange={(e) => setFacEnd(e.target.value)} className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input value={facBudget} onChange={(e) => setFacBudget(e.target.value)} placeholder="Estimasi anggaran" className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
                <select value={facPicId} onChange={(e) => setFacPicId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg">
                  <option value="">Pilih PIC</option>
                  {staff.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
                </select>
              </div>
              <textarea rows={2} value={facNotes} onChange={(e) => setFacNotes(e.target.value)} placeholder="Catatan..." className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg" />
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setFacModalOpen(false)} className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">Batal</button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg">{saving ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
