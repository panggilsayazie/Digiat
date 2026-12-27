import { useRef, useState } from 'react';
import { Database, Download, HardDriveUpload, RotateCcw, Shield, Trash2 } from 'lucide-react';
import type { BackupSnapshotMeta, UserRole } from '../types/school';
import { formatDateTimeId } from '../utils/schoolHelpers';

interface BackupRestoreViewProps {
  snapshots: BackupSnapshotMeta[];
  userRole: UserRole;
  onExportJson: () => Promise<void>;
  onCreateSnapshot: (label: string) => Promise<void>;
  onRestoreJson: (payload: Record<string, unknown>) => Promise<void>;
  onRestoreSnapshot: (id: number, label: string) => Promise<void>;
  onDeleteSnapshot: (id: number) => Promise<void>;
}

export function BackupRestoreView({
  snapshots,
  userRole,
  onExportJson,
  onCreateSnapshot,
  onRestoreJson,
  onRestoreSnapshot,
  onDeleteSnapshot,
}: BackupRestoreViewProps) {
  const [label, setLabel] = useState(`Backup ${new Date().toLocaleDateString('id-ID')}`);
  const [busy, setBusy] = useState(false);
  const [msgError, setMsgError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const isSuperadmin = userRole === 'superadmin';

  const handleSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    setMsgError(null);
    setBusy(true);
    try {
      await onCreateSnapshot(label.trim());
      setLabel(`Backup ${new Date().toLocaleDateString('id-ID')}`);
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : 'Gagal membuat snapshot.');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsgError(null);
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      if (parsed['app'] !== 'DIGIAT') {
        throw new Error('Berkas bukan backup resmi DIGIAT (.json).');
      }
      await onRestoreJson(parsed);
    } catch (err) {
      setMsgError(err instanceof Error ? err.message : 'Gagal membaca berkas backup.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {msgError && (
        <div className="px-4 py-3 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl">
          {msgError}
        </div>
      )}

      {/* Action cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-[#1e4b75] dark:text-sky-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Cadangkan Data (Backup)</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Simpan titik pemulihan langsung ke PostgreSQL atau unduh file cadangan .json ke komputer / Google Drive sekolah.
              </p>
            </div>
          </div>

          <form onSubmit={handleSnapshot} className="flex flex-wrap gap-2 pt-2">
            <input
              type="text"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Nama titik pemulihan..."
              className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 rounded-lg"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-[#1e4b75] rounded-lg hover:bg-[#163a5c] disabled:opacity-60 whitespace-nowrap"
            >
              Simpan Snapshot DB
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={busy}
              onClick={() => void onExportJson()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh File Backup (.json)</span>
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <HardDriveUpload className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Pulihkan Data (Restore)</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Unggah file backup resmi DIGIAT (.json). Proses pemulihan berjalan secara transaksional sehingga otomatis rollback jika terjadi gangguan.
              </p>
            </div>
          </div>

          {!isSuperadmin ? (
            <div className="px-4 py-3 text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg">
              Demi keamanan data, tindakan Restore dan hapus snapshot hanya diizinkan untuk akun <strong>Superadmin</strong>.
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                disabled={busy}
                className="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-[#0f2942] file:text-white hover:file:bg-[#163a5c]"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Disarankan membuat Snapshot DB baru terlebih dahulu sebelum melakukan Restore dari berkas luar.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Saved DB Snapshots table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Riwayat Snapshot Database</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Titik pemulihan tersimpan di Cloud SQL PostgreSQL</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
              <tr>
                <th className="text-left px-5 py-3">Label Snapshot</th>
                <th className="text-left px-4 py-3">Dibuat Oleh</th>
                <th className="text-right px-4 py-3">Jumlah Data</th>
                <th className="text-left px-4 py-3">Waktu Simpan</th>
                <th className="text-right px-5 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {snapshots.map((snap) => (
                <tr key={snap.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">{snap.label}</td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{snap.createdBy}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                    {snap.recordCount} baris
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {formatDateTimeId(snap.createdAt)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {isSuperadmin ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onRestoreSnapshot(snap.id, snap.label)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1e4b75] dark:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Restore
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onDeleteSnapshot(snap.id)}
                          className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
                          aria-label={`Hapus ${snap.label}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Hanya Superadmin</span>
                    )}
                  </td>
                </tr>
              ))}
              {snapshots.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-slate-400">
                    Belum ada snapshot tersimpan. Klik &ldquo;Simpan Snapshot DB&rdquo; untuk membuat titik pemulihan pertama.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Secure database backup recommendation */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-start gap-3">
          <Shield className="w-5 h-5 text-[#0f2942] dark:text-sky-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Rekomendasi Database Aman untuk Backup & Restore Sekolah
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Terapkan strategi cadangan 3-2-1 (3 salinan, 2 media berbeda, 1 tersimpan di luar server utama):
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs leading-relaxed">
          <div className="space-y-1">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              1. Google Cloud SQL for PostgreSQL (Aktif)
            </div>
            <p className="text-slate-600 dark:text-slate-400">
              Menyediakan backup harian otomatis terenkripsi, Point-in-Time Recovery (PITR) hingga ke hitungan detik, serta isolasi jaringan privat.
            </p>
          </div>
          <div className="space-y-1">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              2. Supabase / Neon PostgreSQL (Alternatif)
            </div>
            <p className="text-slate-600 dark:text-slate-400">
              Cocok sebagai opsi biaya awal efisien dengan fitur automated snapshot, branching database untuk uji coba, dan standar PostgreSQL penuh.
            </p>
          </div>
          <div className="space-y-1">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              3. Salinan Off-Site (Google Drive Sekolah)
            </div>
            <p className="text-slate-600 dark:text-slate-400">
              Unduh berkas JSON dari menu ini setiap akhir bulan atau akhir semester, lalu arsipkan ke folder terkunci Google Drive / Cloud Storage sekolah.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
