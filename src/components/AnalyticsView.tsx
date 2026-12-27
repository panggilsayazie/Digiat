import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import type { BootstrapPayload } from '../types/school';
import {
  DIVISION_LABEL,
  exportExcelReport,
  exportPdfReport,
  getTaskDeadlineState,
} from '../utils/schoolHelpers';

interface AnalyticsViewProps {
  data: BootstrapPayload;
  isDark: boolean;
  onNotify: (msg: string) => void;
}

export function AnalyticsView({ data, isDark, onNotify }: AnalyticsViewProps) {
  const [period, setPeriod] = useState('Semester Ganjil 2026/2027');

  const workloadData = useMemo(() => {
    return data.staff
      .map((s) => {
        const owned = data.tasks.filter((t) => t.picId === s.id);
        const active = owned.filter((t) => t.status !== 'done').length;
        const done = owned.filter((t) => t.status === 'done').length;
        const overdue = owned.filter((t) => getTaskDeadlineState(t) === 'overdue').length;
        return {
          name: s.fullName.split(',')[0],
          fullName: s.fullName,
          roleTitle: s.roleTitle,
          division: DIVISION_LABEL[s.division],
          aktif: active,
          selesai: done,
          terlambat: overdue,
          total: owned.length,
        };
      })
      .sort((a, b) => b.aktif - a.aktif);
  }, [data.staff, data.tasks]);

  const bottleneckByDivision = useMemo(() => {
    return (['kurikulum', 'kesiswaan', 'umum'] as const).map((div) => {
      const subset = data.tasks.filter((t) => t.division === div);
      const overdue = subset.filter((t) => getTaskDeadlineState(t) === 'overdue').length;
      const revision = subset.filter((t) => t.approvalStatus === 'revision').length;
      const onTimePct = subset.length
        ? Math.round(((subset.length - overdue) / subset.length) * 100)
        : 100;
      return {
        name: div === 'umum' ? 'Guru & PIC' : DIVISION_LABEL[div],
        terlambat: overdue,
        revisi: revision,
        tepatWaktu: subset.length - overdue,
        onTimePct,
      };
    });
  }, [data.tasks]);

  const bottleneckByCategory = useMemo(() => {
    const map = new Map<string, { category: string; total: number; overdue: number; avgProgress: number; sumProgress: number }>();
    for (const t of data.tasks) {
      const cur = map.get(t.category) ?? { category: t.category, total: 0, overdue: 0, avgProgress: 0, sumProgress: 0 };
      cur.total += 1;
      cur.sumProgress += t.progress;
      if (getTaskDeadlineState(t) === 'overdue') cur.overdue += 1;
      map.set(t.category, cur);
    }
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        avgProgress: Math.round(item.sumProgress / item.total),
      }))
      .sort((a, b) => b.overdue - a.overdue || a.avgProgress - b.avgProgress);
  }, [data.tasks]);

  const handleExportPdf = () => {
    exportPdfReport(data, period);
    onNotify(`Laporan PDF (${period}) berhasil diunduh.`);
  };

  const handleExportExcel = () => {
    exportExcelReport(data, period);
    onNotify(`Laporan Excel (${period}) berhasil diunduh.`);
  };

  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#64748b';
  const labelColor = isDark ? '#cbd5e1' : '#334155';
  const tooltipStyle = {
    borderRadius: '8px',
    border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`,
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    color: isDark ? '#f1f5f9' : '#0f172a',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      {/* Export Control Strip */}
      <div className="bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Auto-Export Laporan Akreditasi & Yayasan</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Unduh rekapitulasi capaian program kerja, perangkat ajar, dan beban kerja staf dalam satu klik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
          >
            <option value="Desember 2026">Laporan Bulanan · Desember 2026</option>
            <option value="Semester Ganjil 2026/2027">Semester Ganjil 2026/2027</option>
            <option value="Tahunan 2026/2027">Rekap Tahunan 2026/2027</option>
          </select>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0f2942] dark:bg-sky-600 rounded-lg hover:bg-[#163a5c] dark:hover:bg-sky-500 transition-colors whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Unduh PDF</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>Unduh Excel</span>
          </button>
        </div>
      </div>

      {/* Workload & Bottleneck Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Analisis Beban Kerja (Workload Analysis)</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
            Distribusi tugas aktif, selesai, dan terlambat per guru/staf untuk mencegah penumpukan kepanitiaan
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={workloadData} layout="vertical" margin={{ top: 4, right: 20, left: 20, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: labelColor }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px', color: labelColor }} />
                <Bar dataKey="aktif" name="Tugas Aktif" stackId="a" fill="#1e4b75" maxBarSize={20} />
                <Bar dataKey="selesai" name="Selesai" stackId="a" fill="#0f766e" maxBarSize={20} />
                <Bar dataKey="terlambat" name="Overdue" fill="#b91c1c" radius={[0, 4, 4, 0]} maxBarSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-5 bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Tren Keterlambatan (Bottleneck Detection)</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
            Perbandingan tugas terlambat dan revisi per bidang untuk evaluasi bulanan
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bottleneckByDivision} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: labelColor }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickColor }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px', color: labelColor }} />
                <Bar dataKey="tepatWaktu" name="Sesuai Jadwal" fill="#0f766e" radius={[4, 4, 0, 0]} maxBarSize={32} />
                <Bar dataKey="terlambat" name="Terlambat" fill="#b91c1c" radius={[4, 4, 0, 0]} maxBarSize={32} />
                <Bar dataKey="revisi" name="Perlu Revisi" fill="#d97706" radius={[4, 4, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Category Bottleneck & Staff Detail Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Evaluasi per Jenis Kegiatan</h3>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
              <tr>
                <th className="text-left px-5 py-2.5">Kategori</th>
                <th className="text-right px-3 py-2.5">Tugas</th>
                <th className="text-right px-3 py-2.5">Overdue</th>
                <th className="text-right px-5 py-2.5">Rata-rata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {bottleneckByCategory.map((c) => (
                <tr key={c.category}>
                  <td className="px-5 py-2.5 font-medium text-slate-800 dark:text-slate-200">{c.category}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">{c.total}</td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono text-xs tabular-nums ${
                      c.overdue > 0 ? 'text-red-700 dark:text-red-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {c.overdue}
                  </td>
                  <td className="px-5 py-2.5 text-right font-mono text-xs text-slate-800 dark:text-slate-200 tabular-nums">{c.avgProgress}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="xl:col-span-7 bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Matriks Beban Kerja Guru & PIC</h3>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <Download className="w-3.5 h-3.5" /> Tersedia di sheet Excel
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[540px]">
              <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <tr>
                  <th className="text-left px-5 py-2.5">Nama & Jabatan</th>
                  <th className="text-left px-3 py-2.5">Bidang</th>
                  <th className="text-right px-3 py-2.5">Aktif</th>
                  <th className="text-right px-3 py-2.5">Selesai</th>
                  <th className="text-right px-5 py-2.5">Indikator Beban</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {workloadData.map((row) => (
                  <tr key={row.fullName}>
                    <td className="px-5 py-2.5">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{row.fullName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{row.roleTitle}</div>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600 dark:text-slate-300">{row.division}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums">{row.aktif}</td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs text-emerald-700 dark:text-emerald-400 tabular-nums">{row.selesai}</td>
                    <td
                      className={`px-5 py-2.5 text-right text-xs font-medium ${
                        row.aktif >= 3
                          ? 'text-amber-700 dark:text-amber-400'
                          : row.aktif === 0
                            ? 'text-slate-400 dark:text-slate-500'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {row.aktif >= 3 ? 'Beban Tinggi' : row.aktif === 0 ? 'Longgar' : 'Seimbang'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
