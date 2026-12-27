import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  BootstrapPayload,
  CalendarConflict,
  CalendarEvent,
  Division,
  Priority,
  TaskItem,
  TaskStatus,
  UserRole,
} from '../types/school';

export const DIVISION_LABEL: Record<Division, string> = {
  kurikulum: 'Kurikulum',
  kesiswaan: 'Kesiswaan',
  umum: 'Guru & PIC Kegiatan',
};

export const DIVISION_COLOR: Record<Division, string> = {
  kurikulum: '#1e4b75',
  kesiswaan: '#0f766e',
  umum: '#475569',
};

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  need_review: 'Need Review',
  done: 'Done',
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  tinggi: 'Tinggi',
  sedang: 'Sedang',
  rendah: 'Rendah',
};

export const ROLE_LABEL: Record<UserRole, string> = {
  superadmin: 'Superadmin',
  kepala_sekolah: 'Kepala Sekolah (Admin)',
  wakasek_kurikulum: 'Wakil Bidang Kurikulum (Admin)',
  wakasek_kesiswaan: 'Wakil Bidang Kesiswaan (Admin)',
  pic_kegiatan: 'PIC Kegiatan (Admin)',
  viewer: 'Guru / Tendik (Viewer)',
};

export const ADMIN_ROLES: UserRole[] = [
  'superadmin',
  'kepala_sekolah',
  'wakasek_kurikulum',
  'wakasek_kesiswaan',
  'pic_kegiatan',
];

export const APPROVER_ROLES: UserRole[] = [
  'superadmin',
  'kepala_sekolah',
  'wakasek_kurikulum',
  'wakasek_kesiswaan',
];

export function isAdminRole(role?: string): boolean {
  return ADMIN_ROLES.includes(role as UserRole);
}

export function isApproverRole(role?: string): boolean {
  return APPROVER_ROLES.includes(role as UserRole);
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDaysFromToday(dateStr: string): number {
  const today = new Date(`${todayIso()}T00:00:00`);
  const target = new Date(`${dateStr}T00:00:00`);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getTaskDeadlineState(task: TaskItem): 'done' | 'overdue' | 'approaching' | 'normal' {
  if (task.status === 'done') return 'done';
  const diff = diffDaysFromToday(task.dueDate);
  if (diff < 0) return 'overdue';
  if (diff <= 3) return 'approaching';
  return 'normal';
}

export function formatDateId(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDateTimeId(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function detectCalendarConflicts(events: CalendarEvent[]): CalendarConflict[] {
  const conflicts: CalendarConflict[] = [];
  const seenKey = new Set<string>();

  for (let i = 0; i < events.length; i++) {
    for (let j = i + 1; j < events.length; j++) {
      const a = events[i];
      const b = events[j];
      const sameVenue = a.venue.toLowerCase().trim() === b.venue.toLowerCase().trim();
      const dateOverlap = a.startDate <= b.endDate && a.endDate >= b.startDate;
      if (sameVenue && dateOverlap) {
        const overlapDate = a.startDate >= b.startDate ? a.startDate : b.startDate;
        const key = `${overlapDate}|${a.venue.toLowerCase()}|${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`;
        if (!seenKey.has(key)) {
          seenKey.add(key);
          conflicts.push({
            date: overlapDate,
            venue: a.venue,
            events: [
              { id: a.id, title: a.title, division: a.division, time: `${a.startTime}–${a.endTime}` },
              { id: b.id, title: b.title, division: b.division, time: `${b.startTime}–${b.endTime}` },
            ],
          });
        }
      }
    }
  }

  return conflicts.sort((a, b) => a.date.localeCompare(b.date));
}

export function computeKpis(tasks: TaskItem[]) {
  const total = tasks.length;
  const doneCount = tasks.filter((t) => t.status === 'done').length;
  const inProgressCount = tasks.filter((t) => t.status === 'in_progress' || t.status === 'need_review').length;
  const approachingCount = tasks.filter((t) => getTaskDeadlineState(t) === 'approaching').length;
  const overdueCount = tasks.filter((t) => getTaskDeadlineState(t) === 'overdue').length;
  const needReviewCount = tasks.filter((t) => t.status === 'need_review').length;
  const avgProgress = total > 0 ? Math.round(tasks.reduce((sum, t) => sum + t.progress, 0) / total) : 0;

  return {
    total,
    doneCount,
    inProgressCount,
    approachingCount,
    overdueCount,
    needReviewCount,
    completionPct: avgProgress,
  };
}

export function computeDivisionBreakdown(tasks: TaskItem[]) {
  const divisions: Division[] = ['kurikulum', 'kesiswaan', 'umum'];
  return divisions.map((division) => {
    const subset = tasks.filter((t) => t.division === division);
    const total = subset.length;
    const done = subset.filter((t) => t.status === 'done').length;
    const inProgress = subset.filter((t) => t.status === 'in_progress' || t.status === 'need_review').length;
    const overdue = subset.filter((t) => getTaskDeadlineState(t) === 'overdue').length;
    const progress = total > 0 ? Math.round(subset.reduce((sum, t) => sum + t.progress, 0) / total) : 0;
    return {
      division,
      name: DIVISION_LABEL[division],
      total,
      done,
      inProgress,
      overdue,
      progress,
      color: DIVISION_COLOR[division],
    };
  });
}

export function compressImageToDataUrl(
  file: File,
  maxDimension: number,
  quality = 0.82,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      reject(new Error('Format gambar harus PNG, JPG, atau WebP.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Berkas bukan gambar yang valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung pemrosesan gambar.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(outType, outType === 'image/png' ? undefined : quality);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function exportExcelReport(data: BootstrapPayload, periodLabel: string) {
  const wb = XLSX.utils.book_new();
  const kpis = computeKpis(data.tasks);
  const schoolName = data.schoolSettings?.schoolName ?? 'DIGIAT';

  const summaryRows = [
    { Metrik: 'Sekolah', Nilai: schoolName },
    { Metrik: 'Aplikasi', Nilai: 'DIGIAT — Digitalisasi Kegiatan' },
    { Metrik: 'Periode Laporan', Nilai: periodLabel },
    { Metrik: 'Tanggal Ekspor', Nilai: formatDateId(todayIso()) },
    { Metrik: 'Ketercapaian Program Kerja (%)', Nilai: `${kpis.completionPct}%` },
    { Metrik: 'Total Program / Tugas', Nilai: kpis.total },
    { Metrik: 'Selesai (Done & Approved)', Nilai: kpis.doneCount },
    { Metrik: 'Sedang Berjalan / Review', Nilai: kpis.inProgressCount },
    { Metrik: 'Mendekati Deadline (H-3)', Nilai: kpis.approachingCount },
    { Metrik: 'Terlambat (Overdue)', Nilai: kpis.overdueCount },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Ringkasan Eksekutif');

  const taskRows = data.tasks.map((t) => ({
    Kode: t.code,
    Judul: t.title,
    Divisi: DIVISION_LABEL[t.division],
    Kategori: t.category,
    PIC: t.picName ?? '-',
    Status: STATUS_LABEL[t.status],
    Prioritas: PRIORITY_LABEL[t.priority],
    Progres: `${t.progress}%`,
    Mulai: t.startDate,
    Tenggat: t.dueDate,
    Persetujuan: t.approvalStatus,
    Bukti: t.evidenceUrl ?? '-',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(taskRows), 'Daftar Program Kerja');

  const docRows = data.curriculumDocs.map((d) => ({
    Guru: d.teacherName ?? '-',
    Mapel: d.subject,
    Jenjang: d.gradeLevel,
    Dokumen: d.docType,
    Semester: d.semester,
    Status: d.status,
    TautanDrive: d.driveUrl ?? '-',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(docRows), 'Perangkat Ajar');

  const workloadRows = data.staff.map((s) => {
    const owned = data.tasks.filter((t) => t.picId === s.id);
    const active = owned.filter((t) => t.status !== 'done').length;
    const overdue = owned.filter((t) => getTaskDeadlineState(t) === 'overdue').length;
    return {
      Nama: s.fullName,
      Jabatan: s.roleTitle,
      Bidang: DIVISION_LABEL[s.division],
      PICKegiatan: s.isPicKegiatan ? 'Ya' : 'Tidak',
      TotalTugas: owned.length,
      TugasAktif: active,
      TugasTerlambat: overdue,
    };
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(workloadRows), 'Beban Kerja Staf');

  const safePeriod = periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  XLSX.writeFile(wb, `laporan-digiat-${safePeriod}.xlsx`);
}

export function exportPdfReport(data: BootstrapPayload, periodLabel: string) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const kpis = computeKpis(data.tasks);
  const divisions = computeDivisionBreakdown(data.tasks);
  const schoolName = data.schoolSettings?.schoolName ?? 'DIGIAT';

  doc.setFillColor(15, 41, 66);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text(`DIGIAT — ${schoolName.toUpperCase()}`, 14, 12);
  doc.setFontSize(9.5);
  doc.text(`Laporan Eksekutif & Akreditasi  |  Periode: ${periodLabel}  |  ${formatDateId(todayIso())}`, 14, 21);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text('Ringkasan Ketercapaian Program Kerja', 14, 41);

  autoTable(doc, {
    startY: 45,
    head: [['Ketercapaian Rata-rata', 'Total Tugas', 'Berjalan / Review', 'H-3 Deadline', 'Terlambat']],
    body: [[`${kpis.completionPct}%`, String(kpis.total), String(kpis.inProgressCount), String(kpis.approachingCount), String(kpis.overdueCount)]],
    theme: 'grid',
    headStyles: { fillColor: [30, 75, 117], fontSize: 9 },
    bodyStyles: { fontSize: 10, halign: 'center' },
  });

  const afterKpi = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 67;
  doc.setFontSize(11);
  doc.text('Perbandingan Progres per Bidang', 14, afterKpi + 10);

  autoTable(doc, {
    startY: afterKpi + 14,
    head: [['Bidang', 'Total Program', 'Selesai', 'Berjalan', 'Terlambat', 'Rata-rata Progres']],
    body: divisions.map((d) => [d.name, String(d.total), String(d.done), String(d.inProgress), String(d.overdue), `${d.progress}%`]),
    theme: 'striped',
    headStyles: { fillColor: [30, 75, 117], fontSize: 9 },
    bodyStyles: { fontSize: 9 },
  });

  const afterDiv = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 112;
  doc.setFontSize(11);
  doc.text('Daftar Program Kerja & Status Bukti', 14, afterDiv + 10);

  autoTable(doc, {
    startY: afterDiv + 14,
    head: [['Kode', 'Program Kerja', 'Bidang', 'PIC', 'Tenggat', 'Status', 'ACC']],
    body: data.tasks.map((t) => [
      t.code,
      t.title,
      DIVISION_LABEL[t.division],
      t.picName ?? '-',
      t.dueDate,
      `${STATUS_LABEL[t.status]} (${t.progress}%)`,
      t.approvalStatus,
    ]),
    theme: 'striped',
    headStyles: { fillColor: [15, 41, 66], fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
    columnStyles: {
      1: { cellWidth: 50 },
      3: { cellWidth: 30 },
    },
  });

  const safePeriod = periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`laporan-digiat-${safePeriod}.pdf`);
}
