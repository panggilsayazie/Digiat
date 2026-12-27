import { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import type { AppUser, Division, UserRole } from '../types/school';
import { DIVISION_LABEL, ROLE_LABEL } from '../utils/schoolHelpers';

interface UserManagementViewProps {
  currentUser: AppUser;
  usersList: AppUser[];
  onCreateUser: (payload: {
    email: string;
    displayName: string;
    role: UserRole;
    division: Division;
  }) => Promise<void>;
  onUpdateUser: (
    id: number,
    payload: { displayName: string; role: UserRole; division: Division },
  ) => Promise<void>;
  onDeleteUser: (id: number) => Promise<void>;
}

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'superadmin', label: 'Superadmin' },
  { value: 'kepala_sekolah', label: 'Kepala Sekolah (Admin)' },
  { value: 'wakasek_kurikulum', label: 'Wakil Bidang Kurikulum (Admin)' },
  { value: 'wakasek_kesiswaan', label: 'Wakil Bidang Kesiswaan (Admin)' },
  { value: 'pic_kegiatan', label: 'PIC Kegiatan (Admin)' },
  { value: 'viewer', label: 'Guru / Tendik (Viewer)' },
];

export function UserManagementView({
  currentUser,
  usersList,
  onCreateUser,
  onUpdateUser,
  onDeleteUser,
}: UserManagementViewProps) {
  const isSuperadmin = currentUser.role === 'superadmin';
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AppUser | null>(null);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('pic_kegiatan');
  const [division, setDivision] = useState<Division>('kurikulum');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setEmail('');
    setDisplayName('');
    setRole('kepala_sekolah');
    setDivision('kurikulum');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (u: AppUser) => {
    setEditing(u);
    setEmail(u.email);
    setDisplayName(u.displayName);
    setRole(u.role);
    setDivision(u.division);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (editing) {
        await onUpdateUser(editing.id, { displayName: displayName.trim(), role, division });
      } else {
        await onCreateUser({
          email: email.trim().toLowerCase(),
          displayName: displayName.trim(),
          role,
          division,
        });
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan akun user.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {!isSuperadmin && (
        <div className="px-4 py-3 text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-xl">
          Anda dapat melihat daftar akun, namun hanya <strong>Superadmin</strong> yang dapat menambah, mengubah peran, atau menghapus akun admin.
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Manajemen Akun Admin & Hak Akses
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Daftarkan email Google untuk diangkat menjadi Kepala Sekolah, Wakasek Kurikulum, Wakasek Kesiswaan, atau PIC Kegiatan.
            </p>
          </div>

          {isSuperadmin && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg hover:bg-[#163a5c] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Akun Admin</span>
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
              <tr>
                <th className="text-left px-5 py-3">Nama & Email Google</th>
                <th className="text-left px-4 py-3">Peran Hak Akses</th>
                <th className="text-left px-4 py-3">Bidang</th>
                <th className="text-left px-4 py-3">Status Akun</th>
                <th className="text-right px-5 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {usersList.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {u.displayName} {u.id === currentUser.id ? '(Anda)' : ''}
                    </div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400">{u.email}</div>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-700 dark:text-slate-200">
                    {ROLE_LABEL[u.role]}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                    {DIVISION_LABEL[u.division]}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                    {u.isPending ? 'Menunggu login pertama' : 'Aktif'}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {isSuperadmin && (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                          aria-label={`Edit ${u.displayName}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {u.id !== currentUser.id && (
                          <button
                            type="button"
                            onClick={() => void onDeleteUser(u.id)}
                            className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
                            aria-label={`Hapus ${u.displayName}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editing ? 'Edit Hak Akses Akun' : 'Tambah Akun Admin Baru'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
              {error && (
                <div className="px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Email Google User</label>
                <input
                  type="email"
                  required
                  disabled={Boolean(editing)}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama.guru@gmail.com"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Nama Lengkap</label>
                <input
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Contoh: Siti Rahmawati, M.Pd."
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Peran / Hak Akses</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg"
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Bidang Utama</label>
                <select
                  value={division}
                  onChange={(e) => setDivision(e.target.value as Division)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg"
                >
                  <option value="kurikulum">Kurikulum</option>
                  <option value="kesiswaan">Kesiswaan</option>
                  <option value="umum">Guru & PIC Kegiatan</option>
                </select>
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">
                  Batal
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg hover:bg-[#163a5c] disabled:opacity-60">
                  {saving ? 'Menyimpan...' : 'Simpan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
