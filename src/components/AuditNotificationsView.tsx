import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { AuditLogItem, NotificationSettings } from '../types/school';
import { DIVISION_LABEL, formatDateTimeId } from '../utils/schoolHelpers';

interface AuditNotificationsViewProps {
  logs: AuditLogItem[];
  settings: NotificationSettings;
  onSaveSettings: (patch: Omit<NotificationSettings, 'id'>) => Promise<void>;
  onDeleteLog: (id: number) => Promise<void>;
}

const inputCls =
  'w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1e4b75]';

export function AuditNotificationsView({
  logs,
  settings,
  onSaveSettings,
  onDeleteLog,
}: AuditNotificationsViewProps) {
  const [divisionFilter, setDivisionFilter] = useState('semua');
  const [inApp, setInApp] = useState(settings.inAppEnabled);
  const [emailEnabled, setEmailEnabled] = useState(settings.emailReminderEnabled);
  const [waEnabled, setWaEnabled] = useState(settings.whatsappEnabled);
  const [daysBefore, setDaysBefore] = useState(settings.reminderDaysBefore);
  const [waNumber, setWaNumber] = useState(settings.whatsappNumber);
  const [saving, setSaving] = useState(false);

  const filteredLogs = useMemo(
    () => (divisionFilter === 'semua' ? logs : logs.filter((l) => l.division === divisionFilter)),
    [logs, divisionFilter],
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({
        inAppEnabled: inApp,
        emailReminderEnabled: emailEnabled,
        whatsappEnabled: waEnabled,
        reminderDaysBefore: daysBefore,
        whatsappNumber: waNumber.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Audit Trail */}
      <div className="xl:col-span-8 bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Audit Trail & Log Aktivitas</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Catatan kronologis perubahan jadwal, perangkat ajar, dan persetujuan bukti kegiatan
            </p>
          </div>
          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
          >
            <option value="semua">Semua Bidang</option>
            <option value="kurikulum">Kurikulum</option>
            <option value="kesiswaan">Kesiswaan</option>
            <option value="umum">Guru & PIC Kegiatan</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[700px]">
            <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
              <tr>
                <th className="text-left px-5 py-3">Waktu</th>
                <th className="text-left px-4 py-3">Aktor</th>
                <th className="text-left px-4 py-3">Aksi & Entitas</th>
                <th className="text-left px-4 py-3">Detail Perubahan</th>
                <th className="text-right px-5 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                    {formatDateTimeId(log.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium text-slate-900 dark:text-slate-100">{log.actorName}</div>
                    <div className="text-slate-400 dark:text-slate-500">
                      {log.division in DIVISION_LABEL
                        ? DIVISION_LABEL[log.division as keyof typeof DIVISION_LABEL]
                        : log.division}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-medium text-[#1e4b75] dark:text-sky-400">{log.action}</div>
                    <div className="text-slate-600 dark:text-slate-300">{log.entityLabel}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-xs">{log.details}</td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => void onDeleteLog(log.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-950/40"
                      title="Hapus log"
                      aria-label="Hapus log"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-slate-400 dark:text-slate-500">
                    Belum ada catatan aktivitas pada filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reminder Settings */}
      <form
        onSubmit={handleSave}
        className="xl:col-span-4 bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
      >
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Pengaturan Reminder Otomatis</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Atur kanal pengingat H-{daysBefore} deadline, penunjukan PIC baru, dan notifikasi revisi.
          </p>
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="flex items-start justify-between gap-3 text-sm cursor-pointer">
            <div>
              <div className="font-medium text-slate-800 dark:text-slate-200">Notifikasi Dalam Aplikasi</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Muncul di lonceng notifikasi pimpinan & PIC</div>
            </div>
            <input
              type="checkbox"
              checked={inApp}
              onChange={(e) => setInApp(e.target.checked)}
              className="mt-1 accent-[#0f2942] dark:accent-sky-500 w-4 h-4"
            />
          </label>

          <label className="flex items-start justify-between gap-3 text-sm cursor-pointer">
            <div>
              <div className="font-medium text-slate-800 dark:text-slate-200">Pengingat Email</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Ringkasan tugas mendekati deadline & revisi</div>
            </div>
            <input
              type="checkbox"
              checked={emailEnabled}
              onChange={(e) => setEmailEnabled(e.target.checked)}
              className="mt-1 accent-[#0f2942] dark:accent-sky-500 w-4 h-4"
            />
          </label>

          <label className="flex items-start justify-between gap-3 text-sm cursor-pointer">
            <div>
              <div className="font-medium text-slate-800 dark:text-slate-200">Integrasi WhatsApp Gateway</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Aktifkan nomor admin untuk diteruskan ke API WA sekolah</div>
            </div>
            <input
              type="checkbox"
              checked={waEnabled}
              onChange={(e) => setWaEnabled(e.target.checked)}
              className="mt-1 accent-[#0f2942] dark:accent-sky-500 w-4 h-4"
            />
          </label>
        </div>

        <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Jeda Pengingat Sebelum Tenggat (Hari)
            </label>
            <select
              value={daysBefore}
              onChange={(e) => setDaysBefore(Number(e.target.value))}
              className={inputCls}
            >
              <option value={1}>H-1 sebelum tenggat</option>
              <option value={2}>H-2 sebelum tenggat</option>
              <option value={3}>H-3 sebelum tenggat (Standar)</option>
              <option value={7}>H-7 sebelum tenggat</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nomor WhatsApp Koordinator
            </label>
            <input
              type="text"
              value={waNumber}
              onChange={(e) => setWaNumber(e.target.value)}
              placeholder="Contoh: 0812-8801-1001"
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full px-4 py-2.5 text-xs font-medium text-white bg-[#0f2942] dark:bg-sky-600 rounded-lg hover:bg-[#163a5c] dark:hover:bg-sky-500 transition-colors disabled:opacity-60"
        >
          {saving ? 'Menyimpan...' : 'Simpan Pengaturan Reminder'}
        </button>
      </form>
    </div>
  );
}
