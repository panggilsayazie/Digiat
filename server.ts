import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { count, desc, eq, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  assessments,
  auditLogs,
  backupSnapshots,
  calendarEvents,
  curriculumDocs,
  disciplineLogs,
  eventChecklists,
  facilityItems,
  notificationSettings,
  notifications,
  programTemplates,
  schoolSettings,
  staffMembers,
  studentPrograms,
  supervisions,
  tasks,
  users,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env['PORT'] ?? 3000);

app.use(express.json({ limit: '6mb' }));

const roleSchema = z.enum([
  'superadmin',
  'kepala_sekolah',
  'wakasek_kurikulum',
  'wakasek_kesiswaan',
  'pic_kegiatan',
  'viewer',
]);

const ADMIN_ROLES = new Set([
  'superadmin',
  'kepala_sekolah',
  'wakasek_kurikulum',
  'wakasek_kesiswaan',
  'pic_kegiatan',
]);

const APPROVER_ROLES = new Set([
  'superadmin',
  'kepala_sekolah',
  'wakasek_kurikulum',
  'wakasek_kesiswaan',
]);

function normalizeRole(role: string): string {
  if (role === 'wakasek') return 'wakasek_kurikulum';
  if (role === 'guru') return 'viewer';
  if (ADMIN_ROLES.has(role) || role === 'viewer') return role;
  return 'viewer';
}

const safeUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'Tautan bukti harus berupa URL http:// atau https:// yang valid.' },
  );

// Strict base64 image data URL validation (no SVG to avoid embedded script XSS)
const safeImageDataUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (!val) return true;
      if (val.length > 2_200_000) return false;
      return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(val);
    },
    { message: 'Gambar harus berformat PNG, JPG, atau WebP (maks ~1.5 MB setelah kompresi).' },
  );

const divisionSchema = z.enum(['kurikulum', 'kesiswaan', 'umum']);
const statusSchema = z.enum(['todo', 'in_progress', 'need_review', 'done']);
const prioritySchema = z.enum(['tinggi', 'sedang', 'rendah']);

function parsePositiveId(raw: string): number | null {
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function getActorInfo(req: AuthRequest, userRow?: typeof users.$inferSelect) {
  return {
    name: userRow?.displayName ?? req.user?.name ?? req.user?.email ?? 'Pengguna',
    email: userRow?.email ?? req.user?.email ?? 'unknown@digiat.sch.id',
    role: normalizeRole(userRow?.role ?? 'viewer'),
  };
}

async function getOrCreateAppUser(req: AuthRequest) {
  const uid = req.user!.uid;
  const email = (req.user!.email ?? '').toLowerCase().trim();
  const displayName = (req.user!.name as string | undefined) || email.split('@')[0] || 'Pengguna';
  const photoUrl = (req.user!.picture as string | undefined) ?? null;

  // 1. Direct match by Firebase UID
  const byUid = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  if (byUid.length > 0) {
    const existing = byUid[0];
    const [updated] = await db
      .update(users)
      .set({
        email: email || existing.email,
        displayName,
        photoUrl,
        role: normalizeRole(existing.role),
        updatedAt: new Date(),
      })
      .where(eq(users.id, existing.id))
      .returning();
    return updated;
  }

  // 2. Match pre-registered admin invite created by Superadmin ('pending:<email>')
  if (email) {
    const pendingRows = await db.select().from(users).where(eq(users.uid, `pending:${email}`)).limit(1);
    if (pendingRows.length > 0) {
      const [claimed] = await db
        .update(users)
        .set({
          uid,
          displayName,
          photoUrl,
          updatedAt: new Date(),
        })
        .where(eq(users.id, pendingRows[0].id))
        .returning();
      return claimed;
    }
  }

  // 3. First real user in database automatically receives superadmin so workspace owner can administer roles
  const existingRealUsers = await db
    .select({ total: count() })
    .from(users)
    .where(sql`${users.uid} NOT LIKE 'pending:%'`);
  const assignedRole = Number(existingRealUsers[0]?.total ?? 0) === 0 ? 'superadmin' : 'viewer';

  const [created] = await db
    .insert(users)
    .values({
      uid,
      email,
      displayName,
      photoUrl,
      role: assignedRole,
      division: 'kurikulum',
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email, displayName, photoUrl, updatedAt: new Date() },
    })
    .returning();

  return created;
}

const requireAdmin = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userRow = await getOrCreateAppUser(req);
    if (!ADMIN_ROLES.has(normalizeRole(userRow.role))) {
      res.status(403).json({
        error: 'Akses terbatas: hanya Admin (Kepala Sekolah, Wakasek, PIC Kegiatan, atau Superadmin) yang dapat mengubah data.',
      });
      return;
    }
    next();
  } catch (error) {
    handleServerError(res, error, 'Gagal memverifikasi hak akses.');
  }
};

const requireSuperadmin = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userRow = await getOrCreateAppUser(req);
    if (normalizeRole(userRow.role) !== 'superadmin') {
      res.status(403).json({
        error: 'Akses khusus Superadmin: hanya Superadmin yang dapat mengelola akun admin atau melakukan restore data.',
      });
      return;
    }
    next();
  } catch (error) {
    handleServerError(res, error, 'Gagal memverifikasi hak akses Superadmin.');
  }
};

async function getOrCreateSchoolSettings() {
  const rows = await db.select().from(schoolSettings).limit(1);
  if (rows.length > 0) return rows[0];
  const [created] = await db
    .insert(schoolSettings)
    .values({
      schoolName: 'SMA Pilar Bangsa',
      appTagline: 'Digitalisasi Kegiatan & Monitoring Program Kerja Sekolah',
      npsn: '20104567',
      address: 'Jl. Pendidikan Nusantara No. 12, Jakarta',
      headmasterName: 'Dr. Hendra Wijaya',
      academicYear: '2026/2027',
    })
    .returning();
  return created;
}

async function writeAudit(params: {
  actorName: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityLabel: string;
  division?: string;
  details: string;
}) {
  await db.insert(auditLogs).values({
    actorName: params.actorName,
    actorEmail: params.actorEmail,
    action: params.action,
    entityType: params.entityType,
    entityLabel: params.entityLabel,
    division: params.division ?? 'sistem',
    details: params.details,
  });
}

async function buildBackupDataObject() {
  const [
    settingsRows,
    staffRows,
    taskRows,
    eventRows,
    docRows,
    assessmentRows,
    supervisionRows,
    programRows,
    disciplineRows,
    checklistRows,
    facilityRows,
    templateRows,
    notifSettingRows,
  ] = await Promise.all([
    db.select().from(schoolSettings),
    db.select().from(staffMembers),
    db.select().from(tasks),
    db.select().from(calendarEvents),
    db.select().from(curriculumDocs),
    db.select().from(assessments),
    db.select().from(supervisions),
    db.select().from(studentPrograms),
    db.select().from(disciplineLogs),
    db.select().from(eventChecklists),
    db.select().from(facilityItems),
    db.select().from(programTemplates),
    db.select().from(notificationSettings),
  ]);

  const recordCount =
    staffRows.length +
    taskRows.length +
    eventRows.length +
    docRows.length +
    assessmentRows.length +
    supervisionRows.length +
    programRows.length +
    disciplineRows.length +
    checklistRows.length +
    facilityRows.length +
    templateRows.length;

  return {
    recordCount,
    backup: {
      app: 'DIGIAT',
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      tables: {
        schoolSettings: settingsRows,
        staffMembers: staffRows,
        tasks: taskRows,
        calendarEvents: eventRows,
        curriculumDocs: docRows,
        assessments: assessmentRows,
        supervisions: supervisionRows,
        studentPrograms: programRows,
        disciplineLogs: disciplineRows,
        eventChecklists: checklistRows,
        facilityItems: facilityRows,
        programTemplates: templateRows,
        notificationSettings: notifSettingRows,
      },
    },
  };
}

async function fetchBootstrapData(currentUser: typeof users.$inferSelect) {
  await ensureSeeded(currentUser.email);
  const schoolCfg = await getOrCreateSchoolSettings();
  const normalizedRole = normalizeRole(currentUser.role);
  const isAdmin = ADMIN_ROLES.has(normalizedRole);

  const [
    userRows,
    staffRows,
    taskRows,
    eventRows,
    docRows,
    assessmentRows,
    supervisionRows,
    programRows,
    disciplineRows,
    checklistRows,
    facilityRows,
    templateRows,
    notificationRows,
    auditRows,
    settingsRows,
    snapshotRows,
  ] = await Promise.all([
    isAdmin ? db.select().from(users).orderBy(users.id) : Promise.resolve([]),
    db.select().from(staffMembers).orderBy(staffMembers.id),
    db.select().from(tasks).orderBy(desc(tasks.updatedAt)),
    db.select().from(calendarEvents).orderBy(calendarEvents.startDate),
    db.select().from(curriculumDocs).orderBy(desc(curriculumDocs.updatedAt)),
    db.select().from(assessments).orderBy(assessments.examDate),
    db.select().from(supervisions).orderBy(supervisions.scheduledDate),
    db.select().from(studentPrograms).orderBy(studentPrograms.id),
    db.select().from(disciplineLogs).orderBy(desc(disciplineLogs.eventDate)),
    db.select().from(eventChecklists).orderBy(eventChecklists.eventDate, eventChecklists.id),
    db.select().from(facilityItems).orderBy(desc(facilityItems.updatedAt)),
    db.select().from(programTemplates).orderBy(programTemplates.id),
    db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(40),
    isAdmin ? db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(80) : Promise.resolve([]),
    db.select().from(notificationSettings).limit(1),
    isAdmin
      ? db
          .select({
            id: backupSnapshots.id,
            label: backupSnapshots.label,
            createdBy: backupSnapshots.createdBy,
            recordCount: backupSnapshots.recordCount,
            createdAt: backupSnapshots.createdAt,
          })
          .from(backupSnapshots)
          .orderBy(desc(backupSnapshots.createdAt))
          .limit(20)
      : Promise.resolve([]),
  ]);

  const staffMap = new Map(staffRows.map((s) => [s.id, s.fullName]));

  let notifSettings = settingsRows[0];
  if (!notifSettings) {
    const [inserted] = await db
      .insert(notificationSettings)
      .values({
        inAppEnabled: true,
        emailReminderEnabled: true,
        whatsappEnabled: false,
        reminderDaysBefore: 3,
        whatsappNumber: '',
      })
      .returning();
    notifSettings = inserted;
  }

  return {
    user: {
      id: currentUser.id,
      uid: currentUser.uid,
      email: currentUser.email,
      displayName: currentUser.displayName,
      photoUrl: currentUser.photoUrl,
      role: normalizedRole,
      division: currentUser.division,
    },
    usersList: userRows.map((u) => ({
      id: u.id,
      uid: u.uid,
      email: u.email,
      displayName: u.displayName,
      photoUrl: u.photoUrl,
      role: normalizeRole(u.role),
      division: u.division,
      isPending: u.uid.startsWith('pending:'),
      createdAt: u.createdAt,
    })),
    schoolSettings: schoolCfg,
    backupSnapshots: snapshotRows,
    staff: staffRows,
    tasks: taskRows.map((t) => ({
      ...t,
      picName: t.picId ? staffMap.get(t.picId) ?? 'Belum Ditugaskan' : 'Belum Ditugaskan',
    })),
    calendarEvents: eventRows.map((e) => ({
      ...e,
      picName: e.picId ? staffMap.get(e.picId) ?? '-' : '-',
    })),
    curriculumDocs: docRows.map((d) => ({
      ...d,
      teacherName: staffMap.get(d.teacherId) ?? '-',
    })),
    assessments: assessmentRows.map((a) => ({
      ...a,
      coordinatorName: a.coordinatorId ? staffMap.get(a.coordinatorId) ?? '-' : '-',
    })),
    supervisions: supervisionRows.map((s) => ({
      ...s,
      teacherName: staffMap.get(s.teacherId) ?? '-',
    })),
    studentPrograms: programRows.map((p) => ({
      ...p,
      picName: p.picId ? staffMap.get(p.picId) ?? '-' : '-',
    })),
    disciplineLogs: disciplineRows.map((d) => ({
      ...d,
      picName: d.picId ? staffMap.get(d.picId) ?? '-' : '-',
    })),
    eventChecklists: checklistRows,
    facilityItems: facilityRows.map((f) => ({
      ...f,
      picName: f.picId ? staffMap.get(f.picId) ?? '-' : '-',
    })),
    programTemplates: templateRows,
    notifications: notificationRows,
    auditLogs: auditRows,
    notificationSettings: notifSettings,
  };
}

function handleServerError(res: Response, error: unknown, fallback: string) {
  console.error(fallback, error);
  res.status(500).json({ error: fallback });
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', app: 'DIGIAT' });
});

// Public read-only school branding for login screen (logo + login background + name)
app.get('/api/school-identity', async (_req: Request, res: Response) => {
  try {
    const cfg = await getOrCreateSchoolSettings();
    res.json({
      schoolName: cfg.schoolName,
      appTagline: cfg.appTagline,
      academicYear: cfg.academicYear,
      logoDataUrl: cfg.logoDataUrl,
      loginBgDataUrl: cfg.loginBgDataUrl,
    });
  } catch (error) {
    handleServerError(res, error, 'Gagal memuat identitas sekolah.');
  }
});

app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userRow = await getOrCreateAppUser(req);
    const payload = await fetchBootstrapData(userRow);
    res.json(payload);
  } catch (error) {
    handleServerError(res, error, 'Gagal memuat data workspace DIGIAT.');
  }
});

// ================= SCHOOL SETTINGS =================
const schoolSettingsSchema = z.object({
  schoolName: z.string().trim().min(2).max(120),
  appTagline: z.string().trim().min(2).max(180),
  npsn: z.string().trim().max(30).default(''),
  address: z.string().trim().max(260).default(''),
  headmasterName: z.string().trim().max(120).default(''),
  academicYear: z.string().trim().min(4).max(25),
  logoDataUrl: safeImageDataUrlSchema.nullable().optional(),
  loginBgDataUrl: safeImageDataUrlSchema.nullable().optional(),
  dashboardBgDataUrl: safeImageDataUrlSchema.nullable().optional(),
});

app.put('/api/school-settings', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = schoolSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Pengaturan identitas sekolah tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const existing = await getOrCreateSchoolSettings();
    const d = parsed.data;
    const [updated] = await db
      .update(schoolSettings)
      .set({
        schoolName: d.schoolName,
        appTagline: d.appTagline,
        npsn: d.npsn,
        address: d.address,
        headmasterName: d.headmasterName,
        academicYear: d.academicYear,
        logoDataUrl: d.logoDataUrl !== undefined ? (d.logoDataUrl || null) : existing.logoDataUrl,
        loginBgDataUrl: d.loginBgDataUrl !== undefined ? (d.loginBgDataUrl || null) : existing.loginBgDataUrl,
        dashboardBgDataUrl: d.dashboardBgDataUrl !== undefined ? (d.dashboardBgDataUrl || null) : existing.dashboardBgDataUrl,
        updatedAt: new Date(),
      })
      .where(eq(schoolSettings.id, existing.id))
      .returning();

    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Ubah Identitas Sekolah',
      entityType: 'Pengaturan',
      entityLabel: updated.schoolName,
      division: 'sistem',
      details: `Memperbarui profil sekolah (TA ${updated.academicYear}).`,
    });

    res.json({ schoolSettings: updated });
  } catch (error) {
    handleServerError(res, error, 'Gagal menyimpan identitas sekolah.');
  }
});

// ================= SUPERADMIN USER MANAGEMENT =================
const createAdminUserSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.').max(140),
  displayName: z.string().trim().min(2).max(120),
  role: roleSchema,
  division: divisionSchema.default('kurikulum'),
});

app.post('/api/admin/users', requireAuth, requireSuperadmin, async (req: AuthRequest, res: Response) => {
  const parsed = createAdminUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data akun user tidak valid.' });
    return;
  }
  try {
    const actorRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, actorRow);
    const email = parsed.data.email.toLowerCase();

    const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      const [updated] = await db
        .update(users)
        .set({
          displayName: parsed.data.displayName,
          role: parsed.data.role,
          division: parsed.data.division,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existing[0].id))
        .returning();

      await writeAudit({
        actorName: actor.name,
        actorEmail: actor.email,
        action: 'Ubah Peran Akun',
        entityType: 'Akun User',
        entityLabel: `${updated.displayName} (${email})`,
        division: 'sistem',
        details: `Peran diubah menjadi ${updated.role}.`,
      });
      res.status(200).json({ user: updated });
      return;
    }

    const [created] = await db
      .insert(users)
      .values({
        uid: `pending:${email}`,
        email,
        displayName: parsed.data.displayName,
        role: parsed.data.role,
        division: parsed.data.division,
      })
      .returning();

    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Tambah Akun Admin',
      entityType: 'Akun User',
      entityLabel: `${created.displayName} (${email})`,
      division: 'sistem',
      details: `Akun didaftarkan dengan peran ${created.role}.`,
    });

    res.status(201).json({ user: created });
  } catch (error) {
    handleServerError(res, error, 'Gagal menambahkan akun pengguna.');
  }
});

app.patch('/api/admin/users/:id', requireAuth, requireSuperadmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID akun tidak valid.' });
    return;
  }
  const parsed = z
    .object({
      displayName: z.string().trim().min(2).max(120).optional(),
      role: roleSchema.optional(),
      division: divisionSchema.optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data pembaruan akun tidak valid.' });
    return;
  }
  try {
    const actorRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, actorRow);
    if (actorRow.id === id && parsed.data.role && parsed.data.role !== 'superadmin') {
      res.status(400).json({ error: 'Superadmin tidak dapat menurunkan perannya sendiri.' });
      return;
    }
    const [updated] = await db
      .update(users)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
      return;
    }
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Edit Akun User',
      entityType: 'Akun User',
      entityLabel: `${updated.displayName} (${updated.email})`,
      division: 'sistem',
      details: `Peran saat ini: ${updated.role}.`,
    });
    res.json({ user: updated });
  } catch (error) {
    handleServerError(res, error, 'Gagal memperbarui akun pengguna.');
  }
});

app.delete('/api/admin/users/:id', requireAuth, requireSuperadmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID akun tidak valid.' });
    return;
  }
  try {
    const actorRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, actorRow);
    if (actorRow.id === id) {
      res.status(400).json({ error: 'Superadmin tidak dapat menghapus akunnya sendiri.' });
      return;
    }
    const [removed] = await db.delete(users).where(eq(users.id, id)).returning();
    if (!removed) {
      res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
      return;
    }
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Hapus Akun User',
      entityType: 'Akun User',
      entityLabel: `${removed.displayName} (${removed.email})`,
      division: 'sistem',
      details: 'Akun dihapus dari daftar akses DIGIAT.',
    });
    res.json({ deletedId: id });
  } catch (error) {
    handleServerError(res, error, 'Gagal menghapus akun pengguna.');
  }
});

// ================= BACKUP & RESTORE =================
app.get('/api/backup/export', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { backup } = await buildBackupDataObject();
    res.json(backup);
  } catch (error) {
    handleServerError(res, error, 'Gagal mengekspor cadangan data.');
  }
});

app.post('/api/backup/snapshot', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = z.object({ label: z.string().trim().min(2).max(120) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Nama titik cadangan minimal 2 karakter.' });
    return;
  }
  try {
    const actorRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, actorRow);
    const { backup, recordCount } = await buildBackupDataObject();
    const [created] = await db
      .insert(backupSnapshots)
      .values({
        label: parsed.data.label,
        createdBy: actor.name,
        recordCount,
        payloadJson: JSON.stringify(backup),
      })
      .returning({
        id: backupSnapshots.id,
        label: backupSnapshots.label,
        createdBy: backupSnapshots.createdBy,
        recordCount: backupSnapshots.recordCount,
        createdAt: backupSnapshots.createdAt,
      });

    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Buat Snapshot Backup',
      entityType: 'Backup',
      entityLabel: created.label,
      division: 'sistem',
      details: `Menyimpan ${recordCount} baris data ke titik pemulihan database.`,
    });

    res.status(201).json({ snapshot: created });
  } catch (error) {
    handleServerError(res, error, 'Gagal menyimpan snapshot backup.');
  }
});

app.delete('/api/backup/snapshots/:id', requireAuth, requireSuperadmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID snapshot tidak valid.' });
    return;
  }
  try {
    const [removed] = await db.delete(backupSnapshots).where(eq(backupSnapshots.id, id)).returning();
    if (!removed) {
      res.status(404).json({ error: 'Snapshot tidak ditemukan.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    handleServerError(res, error, 'Gagal menghapus snapshot backup.');
  }
});

async function restoreFromBackupObject(backupObj: Record<string, unknown>, actor: { name: string; email: string }) {
  const tablesObj = backupObj['tables'] as Record<string, unknown> | undefined;
  if (!tablesObj || typeof tablesObj !== 'object') {
    throw new Error('Struktur file backup tidak valid (bagian tables tidak ditemukan).');
  }

  const arr = (key: string) => (Array.isArray(tablesObj[key]) ? (tablesObj[key] as Record<string, unknown>[]) : []);
  const asDate = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v) : new Date());
  const asOptDate = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v) : null);

  await db.transaction(async (tx) => {
    // Delete child tables before parent tables to honor FK constraints
    await tx.delete(assessments);
    await tx.delete(supervisions);
    await tx.delete(curriculumDocs);
    await tx.delete(studentPrograms);
    await tx.delete(disciplineLogs);
    await tx.delete(facilityItems);
    await tx.delete(calendarEvents);
    await tx.delete(eventChecklists);
    await tx.delete(tasks);
    await tx.delete(programTemplates);
    await tx.delete(staffMembers);

    const staffList = arr('staffMembers');
    for (const s of staffList) {
      await tx.insert(staffMembers).values({
        id: Number(s['id']),
        fullName: String(s['fullName'] ?? ''),
        roleTitle: String(s['roleTitle'] ?? ''),
        subjectOrUnit: String(s['subjectOrUnit'] ?? ''),
        division: String(s['division'] ?? 'kurikulum'),
        email: String(s['email'] ?? ''),
        phone: String(s['phone'] ?? ''),
        isPicKegiatan: Boolean(s['isPicKegiatan']),
        userId: s['userId'] ? Number(s['userId']) : null,
      });
    }

    const taskList = arr('tasks');
    for (const t of taskList) {
      await tx.insert(tasks).values({
        id: Number(t['id']),
        code: String(t['code'] ?? ''),
        title: String(t['title'] ?? ''),
        description: String(t['description'] ?? ''),
        division: String(t['division'] ?? 'kurikulum'),
        category: String(t['category'] ?? ''),
        status: String(t['status'] ?? 'todo'),
        priority: String(t['priority'] ?? 'sedang'),
        picId: t['picId'] ? Number(t['picId']) : null,
        startDate: String(t['startDate'] ?? ''),
        dueDate: String(t['dueDate'] ?? ''),
        completedAt: asOptDate(t['completedAt']),
        progress: Number(t['progress'] ?? 0),
        dependsOnTaskId: t['dependsOnTaskId'] ? Number(t['dependsOnTaskId']) : null,
        approvalStatus: String(t['approvalStatus'] ?? 'none'),
        revisionNote: t['revisionNote'] ? String(t['revisionNote']) : null,
        approvedBy: t['approvedBy'] ? String(t['approvedBy']) : null,
        approvedAt: asOptDate(t['approvedAt']),
        evidenceUrl: t['evidenceUrl'] ? String(t['evidenceUrl']) : null,
        evidenceLabel: t['evidenceLabel'] ? String(t['evidenceLabel']) : null,
        evidenceType: t['evidenceType'] ? String(t['evidenceType']) : null,
        academicYear: String(t['academicYear'] ?? '2026/2027'),
        createdBy: String(t['createdBy'] ?? actor.email),
        createdAt: asDate(t['createdAt']),
        updatedAt: asDate(t['updatedAt']),
      });
    }

    for (const e of arr('calendarEvents')) {
      await tx.insert(calendarEvents).values({
        id: Number(e['id']),
        title: String(e['title'] ?? ''),
        division: String(e['division'] ?? 'kurikulum'),
        eventType: String(e['eventType'] ?? 'rapat'),
        startDate: String(e['startDate'] ?? ''),
        endDate: String(e['endDate'] ?? ''),
        startTime: String(e['startTime'] ?? '08:00'),
        endTime: String(e['endTime'] ?? '10:00'),
        venue: String(e['venue'] ?? ''),
        picId: e['picId'] ? Number(e['picId']) : null,
        notes: String(e['notes'] ?? ''),
      });
    }

    for (const d of arr('curriculumDocs')) {
      await tx.insert(curriculumDocs).values({
        id: Number(d['id']),
        teacherId: Number(d['teacherId']),
        subject: String(d['subject'] ?? ''),
        gradeLevel: String(d['gradeLevel'] ?? ''),
        docType: String(d['docType'] ?? 'Modul Ajar / RPP'),
        semester: String(d['semester'] ?? ''),
        status: String(d['status'] ?? 'draf'),
        driveUrl: d['driveUrl'] ? String(d['driveUrl']) : null,
        submittedDate: d['submittedDate'] ? String(d['submittedDate']) : null,
        reviewerNote: String(d['reviewerNote'] ?? ''),
      });
    }

    for (const a of arr('assessments')) {
      await tx.insert(assessments).values({
        id: Number(a['id']),
        title: String(a['title'] ?? ''),
        assessmentType: String(a['assessmentType'] ?? 'Sumatif'),
        subject: String(a['subject'] ?? ''),
        gradeLevel: String(a['gradeLevel'] ?? ''),
        examDate: String(a['examDate'] ?? ''),
        venue: String(a['venue'] ?? ''),
        coordinatorId: a['coordinatorId'] ? Number(a['coordinatorId']) : null,
        gradingStatus: String(a['gradingStatus'] ?? 'belum'),
        inputProgress: Number(a['inputProgress'] ?? 0),
        evidenceUrl: a['evidenceUrl'] ? String(a['evidenceUrl']) : null,
      });
    }

    for (const s of arr('supervisions')) {
      await tx.insert(supervisions).values({
        id: Number(s['id']),
        teacherId: Number(s['teacherId']),
        observerName: String(s['observerName'] ?? ''),
        classRoom: String(s['classRoom'] ?? ''),
        subject: String(s['subject'] ?? ''),
        scheduledDate: String(s['scheduledDate'] ?? ''),
        timeSlot: String(s['timeSlot'] ?? ''),
        status: String(s['status'] ?? 'terjadwal'),
        score: s['score'] !== null && s['score'] !== undefined ? Number(s['score']) : null,
        feedback: String(s['feedback'] ?? ''),
        evidenceUrl: s['evidenceUrl'] ? String(s['evidenceUrl']) : null,
      });
    }

    for (const p of arr('studentPrograms')) {
      await tx.insert(studentPrograms).values({
        id: Number(p['id']),
        name: String(p['name'] ?? ''),
        programGroup: String(p['programGroup'] ?? 'ekskul'),
        picId: p['picId'] ? Number(p['picId']) : null,
        scheduleText: String(p['scheduleText'] ?? ''),
        nextEventDate: p['nextEventDate'] ? String(p['nextEventDate']) : null,
        status: String(p['status'] ?? 'berjalan'),
        achievementNote: String(p['achievementNote'] ?? ''),
        evidenceUrl: p['evidenceUrl'] ? String(p['evidenceUrl']) : null,
      });
    }

    for (const dl of arr('disciplineLogs')) {
      await tx.insert(disciplineLogs).values({
        id: Number(dl['id']),
        activityTitle: String(dl['activityTitle'] ?? ''),
        category: String(dl['category'] ?? 'Upacara'),
        eventDate: String(dl['eventDate'] ?? ''),
        picId: dl['picId'] ? Number(dl['picId']) : null,
        attendanceRate: dl['attendanceRate'] !== null && dl['attendanceRate'] !== undefined ? Number(dl['attendanceRate']) : null,
        notes: String(dl['notes'] ?? ''),
        status: String(dl['status'] ?? 'selesai'),
      });
    }

    for (const ch of arr('eventChecklists')) {
      await tx.insert(eventChecklists).values({
        id: Number(ch['id']),
        eventName: String(ch['eventName'] ?? ''),
        eventDate: String(ch['eventDate'] ?? ''),
        division: String(ch['division'] ?? 'kesiswaan'),
        itemText: String(ch['itemText'] ?? ''),
        picName: String(ch['picName'] ?? ''),
        isDone: Boolean(ch['isDone']),
        dueDate: String(ch['dueDate'] ?? ''),
      });
    }

    for (const f of arr('facilityItems')) {
      await tx.insert(facilityItems).values({
        id: Number(f['id']),
        title: String(f['title'] ?? ''),
        area: String(f['area'] ?? ''),
        category: String(f['category'] ?? 'Pemeliharaan'),
        startDate: String(f['startDate'] ?? ''),
        endDate: String(f['endDate'] ?? ''),
        picId: f['picId'] ? Number(f['picId']) : null,
        budgetText: String(f['budgetText'] ?? ''),
        status: String(f['status'] ?? 'rencana'),
        evidenceUrl: f['evidenceUrl'] ? String(f['evidenceUrl']) : null,
        notes: String(f['notes'] ?? ''),
      });
    }

    for (const tp of arr('programTemplates')) {
      await tx.insert(programTemplates).values({
        id: Number(tp['id']),
        name: String(tp['name'] ?? ''),
        category: String(tp['category'] ?? ''),
        division: String(tp['division'] ?? 'kesiswaan'),
        description: String(tp['description'] ?? ''),
        baseYear: String(tp['baseYear'] ?? '2026/2027'),
        itemsJson: String(tp['itemsJson'] ?? '[]'),
      });
    }

    // Reset PostgreSQL serial sequences so subsequent inserts never collide
    const seqTables = [
      'staff_members',
      'tasks',
      'calendar_events',
      'curriculum_docs',
      'assessments',
      'supervisions',
      'student_programs',
      'discipline_logs',
      'event_checklists',
      'facility_items',
      'program_templates',
    ];
    for (const tbl of seqTables) {
      await tx.execute(
        sql.raw(`SELECT setval(pg_get_serial_sequence('${tbl}', 'id'), COALESCE((SELECT MAX(id) FROM ${tbl}), 1), true);`),
      );
    }

    await tx.insert(auditLogs).values({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Restore Backup',
      entityType: 'Backup',
      entityLabel: 'Pemulihan Database DIGIAT',
      division: 'sistem',
      details: `Memulihkan ${staffList.length} staf dan ${taskList.length} tugas secara transaksional.`,
    });
  });
}

app.post('/api/backup/restore', requireAuth, requireSuperadmin, async (req: AuthRequest, res: Response) => {
  try {
    const actorRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, actorRow);
    const payload = req.body as Record<string, unknown>;
    if (!payload || payload['app'] !== 'DIGIAT') {
      res.status(400).json({ error: 'Berkas backup tidak dikenali sebagai cadangan resmi DIGIAT.' });
      return;
    }
    await restoreFromBackupObject(payload, actor);
    res.json({ ok: true });
  } catch (error) {
    handleServerError(res, error, error instanceof Error ? error.message : 'Gagal memulihkan data backup.');
  }
});

app.post('/api/backup/snapshots/:id/restore', requireAuth, requireSuperadmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID snapshot tidak valid.' });
    return;
  }
  try {
    const actorRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, actorRow);
    const [snap] = await db.select().from(backupSnapshots).where(eq(backupSnapshots.id, id)).limit(1);
    if (!snap) {
      res.status(404).json({ error: 'Snapshot backup tidak ditemukan.' });
      return;
    }
    const parsed = JSON.parse(snap.payloadJson) as Record<string, unknown>;
    await restoreFromBackupObject(parsed, actor);
    res.json({ ok: true, label: snap.label });
  } catch (error) {
    handleServerError(res, error, 'Gagal memulihkan snapshot database.');
  }
});

// ================= STAFF (GURU & PIC KEGIATAN) CRUD =================
const staffSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  roleTitle: z.string().trim().min(2).max(100),
  subjectOrUnit: z.string().trim().min(2).max(120),
  division: divisionSchema,
  email: z.string().trim().email('Email tidak valid.').max(140),
  phone: z.string().trim().max(30).optional().default(''),
  isPicKegiatan: z.boolean().optional().default(false),
});

app.post('/api/staff', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = staffSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data guru/PIC tidak valid.' });
    return;
  }
  try {
    const actorRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, actorRow);
    const [created] = await db
      .insert(staffMembers)
      .values({ ...parsed.data, email: parsed.data.email.toLowerCase() })
      .returning();
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Tambah Guru/PIC',
      entityType: 'Guru & PIC',
      entityLabel: created.fullName,
      division: created.division,
      details: `${created.roleTitle} · ${created.isPicKegiatan ? 'PIC Kegiatan' : 'Guru/Tendik'}.`,
    });
    res.status(201).json({ staff: created });
  } catch (error) {
    handleServerError(res, error, 'Gagal menambahkan data guru/PIC (pastikan email unik).');
  }
});

app.patch('/api/staff/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID guru/PIC tidak valid.' });
    return;
  }
  const parsed = staffSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data tidak valid.' });
    return;
  }
  try {
    const actorRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, actorRow);
    const [updated] = await db
      .update(staffMembers)
      .set({
        ...parsed.data,
        email: parsed.data.email ? parsed.data.email.toLowerCase() : undefined,
      })
      .where(eq(staffMembers.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Data guru/PIC tidak ditemukan.' });
      return;
    }
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Edit Guru/PIC',
      entityType: 'Guru & PIC',
      entityLabel: updated.fullName,
      division: updated.division,
      details: `${updated.roleTitle} diperbarui.`,
    });
    res.json({ staff: updated });
  } catch (error) {
    handleServerError(res, error, 'Gagal memperbarui data guru/PIC.');
  }
});

app.delete('/api/staff/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID guru/PIC tidak valid.' });
    return;
  }
  try {
    const actorRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, actorRow);
    // Detach nullable FKs before deleting staff member
    await db.update(tasks).set({ picId: null }).where(eq(tasks.picId, id));
    await db.update(calendarEvents).set({ picId: null }).where(eq(calendarEvents.picId, id));
    await db.update(assessments).set({ coordinatorId: null }).where(eq(assessments.coordinatorId, id));
    await db.update(studentPrograms).set({ picId: null }).where(eq(studentPrograms.picId, id));
    await db.update(disciplineLogs).set({ picId: null }).where(eq(disciplineLogs.picId, id));
    await db.update(facilityItems).set({ picId: null }).where(eq(facilityItems.picId, id));
    await db.delete(curriculumDocs).where(eq(curriculumDocs.teacherId, id));
    await db.delete(supervisions).where(eq(supervisions.teacherId, id));

    const [removed] = await db.delete(staffMembers).where(eq(staffMembers.id, id)).returning();
    if (!removed) {
      res.status(404).json({ error: 'Data guru/PIC tidak ditemukan.' });
      return;
    }
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Hapus Guru/PIC',
      entityType: 'Guru & PIC',
      entityLabel: removed.fullName,
      division: removed.division,
      details: 'Data guru/PIC dihapus dari direktori sekolah.',
    });
    res.json({ deletedId: id });
  } catch (error) {
    handleServerError(res, error, 'Gagal menghapus data guru/PIC.');
  }
});

// ================= TASKS CRUD & WORKFLOW =================
const createTaskSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(1000).optional().default(''),
  division: divisionSchema,
  category: z.string().trim().min(2).max(80),
  priority: prioritySchema.default('sedang'),
  picId: z.number().int().positive().nullable().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dependsOnTaskId: z.number().int().positive().nullable().optional(),
  academicYear: z.string().trim().min(4).max(20).optional().default('2026/2027'),
});

app.post('/api/tasks', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = createTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data tugas tidak valid.' });
    return;
  }

  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const data = parsed.data;

    const prefix = data.division === 'kurikulum' ? 'KUR' : data.division === 'kesiswaan' ? 'KES' : 'PIC';
    const existingTasks = await db.select({ code: tasks.code }).from(tasks);
    let maxNum = 0;
    for (const row of existingTasks) {
      if (row.code.startsWith(`${prefix}-`)) {
        const n = Number(row.code.slice(4));
        if (Number.isFinite(n) && n > maxNum) maxNum = n;
      }
    }
    const code = `${prefix}-${String(maxNum + 1).padStart(2, '0')}`;

    const [created] = await db
      .insert(tasks)
      .values({
        code,
        title: data.title,
        description: data.description,
        division: data.division,
        category: data.category,
        priority: data.priority,
        status: 'todo',
        picId: data.picId ?? null,
        startDate: data.startDate,
        dueDate: data.dueDate,
        progress: 0,
        dependsOnTaskId: data.dependsOnTaskId ?? null,
        approvalStatus: 'none',
        academicYear: data.academicYear,
        createdBy: actor.email,
      })
      .returning();

    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Buat Tugas',
      entityType: 'Tugas',
      entityLabel: `${code} · ${data.title}`,
      division: data.division,
      details: `Membuat tugas baru dengan tenggat ${data.dueDate} (prioritas ${data.priority}).`,
    });

    if (data.picId) {
      await db.insert(notifications).values({
        title: `Penugasan Baru: ${code}`,
        message: `Tugas "${data.title}" ditugaskan dengan tenggat ${data.dueDate}.`,
        type: 'assignment',
        relatedTaskId: created.id,
      });
    }

    res.status(201).json({ task: created });
  } catch (error) {
    handleServerError(res, error, 'Gagal menambahkan tugas baru.');
  }
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().max(1000).optional(),
  division: divisionSchema.optional(),
  category: z.string().trim().min(2).max(80).optional(),
  status: statusSchema.optional(),
  priority: prioritySchema.optional(),
  picId: z.number().int().positive().nullable().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  progress: z.number().int().min(0).max(100).optional(),
  dependsOnTaskId: z.number().int().positive().nullable().optional(),
  evidenceUrl: safeUrlSchema.nullable().optional(),
  evidenceLabel: z.string().trim().max(180).nullable().optional(),
  evidenceType: z.enum(['gdrive', 'pdf', 'foto', 'tautan']).nullable().optional(),
});

app.patch('/api/tasks/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID tugas tidak valid.' });
    return;
  }

  const parsed = updateTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Perubahan tugas tidak valid.' });
    return;
  }

  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const [current] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
    if (!current) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }

    const patch = parsed.data;
    const nextEvidenceUrl = patch.evidenceUrl !== undefined ? patch.evidenceUrl : current.evidenceUrl;
    const nextStatus = patch.status ?? current.status;

    if ((nextStatus === 'done' || nextStatus === 'need_review') && !nextEvidenceUrl?.trim()) {
      res.status(400).json({
        error: 'Bukti fisik (tautan Google Drive, PDF LPJ, atau foto kegiatan) wajib dilampirkan sebelum diajukan selesai/review.',
      });
      return;
    }

    let approvalStatus = current.approvalStatus;
    let progress = patch.progress ?? current.progress;
    let completedAt = current.completedAt;
    let approvedBy = current.approvedBy;
    let approvedAt = current.approvedAt;

    if (nextStatus === 'need_review' && current.status !== 'need_review') {
      approvalStatus = 'pending';
      progress = 100;
    } else if (nextStatus === 'done' && current.status !== 'done') {
      approvalStatus = 'approved';
      progress = 100;
      completedAt = new Date();
      approvedBy = actor.name;
      approvedAt = new Date();
    } else if (nextStatus === 'todo') {
      progress = patch.progress ?? 0;
      approvalStatus = 'none';
      completedAt = null;
    } else if (nextStatus === 'in_progress' && current.status === 'done') {
      completedAt = null;
      approvalStatus = 'none';
    }

    const [updated] = await db
      .update(tasks)
      .set({
        ...patch,
        progress,
        approvalStatus,
        completedAt,
        approvedBy,
        approvedAt,
        updatedAt: new Date(),
      })
      .where(eq(tasks.id, id))
      .returning();

    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: patch.evidenceUrl && patch.status === 'need_review' ? 'Ajukan Bukti & Review' : 'Perbarui Tugas',
      entityType: 'Tugas',
      entityLabel: `${current.code} · ${updated.title}`,
      division: updated.division,
      details: patch.status ? `Status ${current.status} → ${patch.status}` : 'Detail tugas diperbarui.',
    });

    res.json({ task: updated });
  } catch (error) {
    handleServerError(res, error, 'Gagal memperbarui tugas.');
  }
});

app.post('/api/tasks/:id/approval', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID tugas tidak valid.' });
    return;
  }
  const parsed = z.object({ decision: z.enum(['approve', 'revision']), note: z.string().trim().max(500).optional().default('') }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Keputusan persetujuan tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    if (!APPROVER_ROLES.has(actor.role)) {
      res.status(403).json({ error: 'Hanya Superadmin, Kepala Sekolah, atau Wakasek yang dapat menyetujui/merevisi.' });
      return;
    }
    const [current] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
    if (!current) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }
    const { decision, note } = parsed.data;
    if (decision === 'approve') {
      if (!current.evidenceUrl) {
        res.status(400).json({ error: 'Bukti fisik wajib tersedia sebelum persetujuan akhir.' });
        return;
      }
      const [updated] = await db
        .update(tasks)
        .set({
          status: 'done',
          progress: 100,
          approvalStatus: 'approved',
          approvedBy: actor.name,
          approvedAt: new Date(),
          completedAt: new Date(),
          revisionNote: null,
          updatedAt: new Date(),
        })
        .where(eq(tasks.id, id))
        .returning();
      await writeAudit({
        actorName: actor.name,
        actorEmail: actor.email,
        action: 'Setujui Bukti',
        entityType: 'Tugas',
        entityLabel: `${current.code} · ${current.title}`,
        division: current.division,
        details: note || 'Bukti disetujui.',
      });
      await db.insert(notifications).values({
        title: `Disetujui: ${current.code}`,
        message: `${actor.name} telah menyetujui penyelesaian "${current.title}".`,
        type: 'approved',
        relatedTaskId: id,
      });
      res.json({ task: updated });
      return;
    }
    const [updated] = await db
      .update(tasks)
      .set({
        status: 'in_progress',
        approvalStatus: 'revision',
        revisionNote: note || 'Mohon lengkapi bukti kegiatan sesuai standar akreditasi.',
        updatedAt: new Date(),
      })
      .where(eq(tasks.id, id))
      .returning();
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Minta Revisi',
      entityType: 'Tugas',
      entityLabel: `${current.code} · ${current.title}`,
      division: current.division,
      details: note || 'Dikembalikan ke In Progress.',
    });
    await db.insert(notifications).values({
      title: `Perlu Revisi: ${current.code}`,
      message: `${actor.name} meminta revisi pada "${current.title}".`,
      type: 'revision',
      relatedTaskId: id,
    });
    res.json({ task: updated });
  } catch (error) {
    handleServerError(res, error, 'Gagal memproses persetujuan.');
  }
});

app.delete('/api/tasks/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID tugas tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const [removed] = await db.delete(tasks).where(eq(tasks.id, id)).returning();
    if (!removed) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Hapus Tugas',
      entityType: 'Tugas',
      entityLabel: `${removed.code} · ${removed.title}`,
      division: removed.division,
      details: 'Tugas dihapus dari tracker program kerja.',
    });
    res.json({ deletedId: id });
  } catch (error) {
    handleServerError(res, error, 'Gagal menghapus tugas.');
  }
});

// ================= CALENDAR EVENTS CRUD =================
const eventSchema = z.object({
  title: z.string().trim().min(3).max(160),
  division: divisionSchema,
  eventType: z.enum(['ujian', 'kegiatan', 'rapat', 'pemeliharaan', 'supervisi']),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().trim().min(4).max(10).default('08:00'),
  endTime: z.string().trim().min(4).max(10).default('10:00'),
  venue: z.string().trim().min(2).max(100),
  picId: z.number().int().positive().nullable().optional(),
  notes: z.string().trim().max(500).optional().default(''),
});

app.post('/api/events', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = eventSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data agenda kalender tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const data = parsed.data;
    const existingEvents = await db.select().from(calendarEvents);
    const overlapping = existingEvents.filter(
      (ev) =>
        ev.venue.toLowerCase().trim() === data.venue.toLowerCase().trim() &&
        ev.startDate <= data.endDate &&
        ev.endDate >= data.startDate,
    );
    const [created] = await db.insert(calendarEvents).values({ ...data, picId: data.picId ?? null }).returning();
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Tambah Agenda',
      entityType: 'Kalender',
      entityLabel: data.title,
      division: data.division,
      details: `${data.startDate} di ${data.venue}.`,
    });
    if (overlapping.length > 0) {
      await db.insert(notifications).values({
        title: `Bentrok Jadwal Baru: ${data.venue}`,
        message: `"${data.title}" berpotensi bentrok dengan "${overlapping[0].title}" pada ${data.startDate}.`,
        type: 'conflict',
      });
    }
    res.status(201).json({ event: created, conflictCount: overlapping.length });
  } catch (error) {
    handleServerError(res, error, 'Gagal menambahkan agenda kalender.');
  }
});

app.patch('/api/events/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID agenda tidak valid.' });
    return;
  }
  const parsed = eventSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data perubahan agenda tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const [updated] = await db.update(calendarEvents).set(parsed.data).where(eq(calendarEvents.id, id)).returning();
    if (!updated) {
      res.status(404).json({ error: 'Agenda tidak ditemukan.' });
      return;
    }
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Edit Agenda',
      entityType: 'Kalender',
      entityLabel: updated.title,
      division: updated.division,
      details: `${updated.startDate} di ${updated.venue}.`,
    });
    res.json({ event: updated });
  } catch (error) {
    handleServerError(res, error, 'Gagal memperbarui agenda kalender.');
  }
});

app.delete('/api/events/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID agenda tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const [removed] = await db.delete(calendarEvents).where(eq(calendarEvents.id, id)).returning();
    if (!removed) {
      res.status(404).json({ error: 'Agenda tidak ditemukan.' });
      return;
    }
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Hapus Agenda',
      entityType: 'Kalender',
      entityLabel: removed.title,
      division: removed.division,
      details: 'Agenda dihapus dari kalender terpadu.',
    });
    res.json({ deletedId: id });
  } catch (error) {
    handleServerError(res, error, 'Gagal menghapus agenda.');
  }
});

// ================= CURRICULUM DOCS CRUD =================
const curriculumDocSchema = z.object({
  teacherId: z.number().int().positive(),
  subject: z.string().trim().min(2).max(100),
  gradeLevel: z.string().trim().min(2).max(40),
  docType: z.enum(['Modul Ajar / RPP', 'ATP', 'Prota', 'Promes']),
  semester: z.string().trim().min(2).max(40).default('Genap 2026/2027'),
  status: z.enum(['belum', 'draf', 'review', 'selesai']).default('draf'),
  driveUrl: safeUrlSchema.nullable().optional(),
  reviewerNote: z.string().trim().max(300).optional(),
});

app.post('/api/curriculum-docs', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = curriculumDocSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data perangkat ajar tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const [created] = await db
      .insert(curriculumDocs)
      .values({
        ...parsed.data,
        driveUrl: parsed.data.driveUrl || null,
        submittedDate: parsed.data.status !== 'belum' ? new Date().toISOString().slice(0, 10) : null,
      })
      .returning();
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Tambah Perangkat Ajar',
      entityType: 'Perangkat Ajar',
      entityLabel: `${created.docType} · ${created.subject}`,
      division: 'kurikulum',
      details: `Jenjang ${created.gradeLevel}.`,
    });
    res.status(201).json({ doc: created });
  } catch (error) {
    handleServerError(res, error, 'Gagal menambahkan perangkat ajar.');
  }
});

app.patch('/api/curriculum-docs/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID perangkat ajar tidak valid.' });
    return;
  }
  const parsed = curriculumDocSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const [updated] = await db
      .update(curriculumDocs)
      .set({
        ...parsed.data,
        driveUrl: parsed.data.driveUrl !== undefined ? parsed.data.driveUrl || null : undefined,
        submittedDate: parsed.data.status && parsed.data.status !== 'belum' ? new Date().toISOString().slice(0, 10) : undefined,
        updatedAt: new Date(),
      })
      .where(eq(curriculumDocs.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Edit Perangkat Ajar',
      entityType: 'Perangkat Ajar',
      entityLabel: `${updated.docType} · ${updated.subject}`,
      division: 'kurikulum',
      details: `Status: ${updated.status}.`,
    });
    res.json({ doc: updated });
  } catch (error) {
    handleServerError(res, error, 'Gagal memperbarui perangkat ajar.');
  }
});

app.delete('/api/curriculum-docs/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID dokumen tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const [removed] = await db.delete(curriculumDocs).where(eq(curriculumDocs.id, id)).returning();
    if (!removed) {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Hapus Perangkat Ajar',
      entityType: 'Perangkat Ajar',
      entityLabel: `${removed.docType} · ${removed.subject}`,
      division: 'kurikulum',
      details: 'Dokumen dihapus.',
    });
    res.json({ deletedId: id });
  } catch (error) {
    handleServerError(res, error, 'Gagal menghapus perangkat ajar.');
  }
});

// ================= ASSESSMENTS CRUD =================
const assessmentSchema = z.object({
  title: z.string().trim().min(3).max(160),
  assessmentType: z.enum(['Sumatif', 'PTS', 'PAS', 'Ujian Sekolah']),
  subject: z.string().trim().min(2).max(100),
  gradeLevel: z.string().trim().min(2).max(40),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  venue: z.string().trim().min(2).max(100),
  coordinatorId: z.number().int().positive().nullable().optional(),
  gradingStatus: z.enum(['belum', 'proses', 'terverifikasi']).default('belum'),
  inputProgress: z.number().int().min(0).max(100).default(0),
  evidenceUrl: safeUrlSchema.nullable().optional(),
});

app.post('/api/assessments', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = assessmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data asesmen tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const [created] = await db
      .insert(assessments)
      .values({ ...parsed.data, coordinatorId: parsed.data.coordinatorId ?? null, evidenceUrl: parsed.data.evidenceUrl || null })
      .returning();
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Tambah Asesmen',
      entityType: 'Asesmen',
      entityLabel: created.title,
      division: 'kurikulum',
      details: `${created.assessmentType} pada ${created.examDate}.`,
    });
    res.status(201).json({ assessment: created });
  } catch (error) {
    handleServerError(res, error, 'Gagal menambahkan asesmen.');
  }
});

app.patch('/api/assessments/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID asesmen tidak valid.' });
    return;
  }
  const parsed = assessmentSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data asesmen tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const [updated] = await db
      .update(assessments)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(assessments.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Asesmen tidak ditemukan.' });
      return;
    }
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Edit Asesmen',
      entityType: 'Asesmen',
      entityLabel: updated.title,
      division: 'kurikulum',
      details: `Status nilai: ${updated.gradingStatus} (${updated.inputProgress}%).`,
    });
    res.json({ assessment: updated });
  } catch (error) {
    handleServerError(res, error, 'Gagal memperbarui asesmen.');
  }
});

app.delete('/api/assessments/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID asesmen tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const [removed] = await db.delete(assessments).where(eq(assessments.id, id)).returning();
    if (!removed) {
      res.status(404).json({ error: 'Asesmen tidak ditemukan.' });
      return;
    }
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Hapus Asesmen',
      entityType: 'Asesmen',
      entityLabel: removed.title,
      division: 'kurikulum',
      details: 'Agenda asesmen dihapus.',
    });
    res.json({ deletedId: id });
  } catch (error) {
    handleServerError(res, error, 'Gagal menghapus asesmen.');
  }
});

// ================= SUPERVISIONS CRUD =================
const supervisionSchema = z.object({
  teacherId: z.number().int().positive(),
  observerName: z.string().trim().min(2).max(100),
  classRoom: z.string().trim().min(2).max(40),
  subject: z.string().trim().min(2).max(80),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeSlot: z.string().trim().min(3).max(40),
  status: z.enum(['terjadwal', 'selesai', 'ditunda']).default('terjadwal'),
  score: z.number().int().min(0).max(100).nullable().optional(),
  feedback: z.string().trim().max(400).optional().default(''),
  evidenceUrl: safeUrlSchema.nullable().optional(),
});

app.post('/api/supervisions', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = supervisionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data jadwal supervisi tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const [created] = await db.insert(supervisions).values(parsed.data).returning();
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Jadwalkan Supervisi',
      entityType: 'Supervisi',
      entityLabel: `${parsed.data.subject} · ${parsed.data.classRoom}`,
      division: 'kurikulum',
      details: `Tanggal ${parsed.data.scheduledDate}.`,
    });
    res.status(201).json({ supervision: created });
  } catch (error) {
    handleServerError(res, error, 'Gagal menambahkan jadwal supervisi.');
  }
});

app.patch('/api/supervisions/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID supervisi tidak valid.' });
    return;
  }
  const parsed = supervisionSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data supervisi tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const [updated] = await db
      .update(supervisions)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(supervisions.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Jadwal supervisi tidak ditemukan.' });
      return;
    }
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Edit Supervisi',
      entityType: 'Supervisi',
      entityLabel: `${updated.subject} · ${updated.classRoom}`,
      division: 'kurikulum',
      details: `Status: ${updated.status}.`,
    });
    res.json({ supervision: updated });
  } catch (error) {
    handleServerError(res, error, 'Gagal memperbarui jadwal supervisi.');
  }
});

app.delete('/api/supervisions/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID supervisi tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const [removed] = await db.delete(supervisions).where(eq(supervisions.id, id)).returning();
    if (!removed) {
      res.status(404).json({ error: 'Jadwal supervisi tidak ditemukan.' });
      return;
    }
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Hapus Supervisi',
      entityType: 'Supervisi',
      entityLabel: `${removed.subject} · ${removed.classRoom}`,
      division: 'kurikulum',
      details: 'Jadwal supervisi dihapus.',
    });
    res.json({ deletedId: id });
  } catch (error) {
    handleServerError(res, error, 'Gagal menghapus jadwal supervisi.');
  }
});

// ================= STUDENT PROGRAMS, DISCIPLINE & CHECKLISTS CRUD =================
const studentProgramSchema = z.object({
  name: z.string().trim().min(2).max(120),
  programGroup: z.enum(['osis_mpk', 'ekskul']),
  picId: z.number().int().positive().nullable().optional(),
  scheduleText: z.string().trim().min(2).max(120),
  nextEventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  status: z.enum(['perencanaan', 'berjalan', 'selesai']).optional().default('berjalan'),
  achievementNote: z.string().trim().max(300).optional().default(''),
  evidenceUrl: safeUrlSchema.nullable().optional(),
});

app.post('/api/student-programs', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = studentProgramSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data program kesiswaan tidak valid.' });
    return;
  }
  try {
    const [created] = await db
      .insert(studentPrograms)
      .values({ ...parsed.data, picId: parsed.data.picId ?? null, nextEventDate: parsed.data.nextEventDate ?? null, evidenceUrl: parsed.data.evidenceUrl || null })
      .returning();
    res.status(201).json({ program: created });
  } catch (error) {
    handleServerError(res, error, 'Gagal menambahkan program kesiswaan.');
  }
});

app.patch('/api/student-programs/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID program tidak valid.' });
    return;
  }
  const parsed = studentProgramSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data tidak valid.' });
    return;
  }
  try {
    const [updated] = await db
      .update(studentPrograms)
      .set({ ...parsed.data, evidenceUrl: parsed.data.evidenceUrl !== undefined ? parsed.data.evidenceUrl || null : undefined, updatedAt: new Date() })
      .where(eq(studentPrograms.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Program tidak ditemukan.' });
      return;
    }
    res.json({ program: updated });
  } catch (error) {
    handleServerError(res, error, 'Gagal memperbarui program kesiswaan.');
  }
});

app.delete('/api/student-programs/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID program tidak valid.' });
    return;
  }
  try {
    const [removed] = await db.delete(studentPrograms).where(eq(studentPrograms.id, id)).returning();
    if (!removed) {
      res.status(404).json({ error: 'Program tidak ditemukan.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    handleServerError(res, error, 'Gagal menghapus program kesiswaan.');
  }
});

const disciplineSchema = z.object({
  activityTitle: z.string().trim().min(3).max(140),
  category: z.enum(['Upacara', 'MPLS', 'Pembinaan Karakter', 'Ketertiban']),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  picId: z.number().int().positive().nullable().optional(),
  attendanceRate: z.number().int().min(0).max(100).nullable().optional(),
  notes: z.string().trim().max(400).optional().default(''),
  status: z.enum(['terjadwal', 'berjalan', 'selesai']).default('terjadwal'),
});

app.post('/api/discipline-logs', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = disciplineSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data kegiatan pembinaan tidak valid.' });
    return;
  }
  try {
    const [created] = await db
      .insert(disciplineLogs)
      .values({ ...parsed.data, picId: parsed.data.picId ?? null, attendanceRate: parsed.data.attendanceRate ?? null })
      .returning();
    res.status(201).json({ log: created });
  } catch (error) {
    handleServerError(res, error, 'Gagal menambahkan kegiatan pembinaan.');
  }
});

app.patch('/api/discipline-logs/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID kegiatan tidak valid.' });
    return;
  }
  const parsed = disciplineSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data kegiatan tidak valid.' });
    return;
  }
  try {
    const [updated] = await db.update(disciplineLogs).set({ ...parsed.data, updatedAt: new Date() }).where(eq(disciplineLogs.id, id)).returning();
    if (!updated) {
      res.status(404).json({ error: 'Kegiatan tidak ditemukan.' });
      return;
    }
    res.json({ log: updated });
  } catch (error) {
    handleServerError(res, error, 'Gagal memperbarui kegiatan pembinaan.');
  }
});

app.delete('/api/discipline-logs/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID kegiatan tidak valid.' });
    return;
  }
  try {
    const [removed] = await db.delete(disciplineLogs).where(eq(disciplineLogs.id, id)).returning();
    if (!removed) {
      res.status(404).json({ error: 'Kegiatan tidak ditemukan.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    handleServerError(res, error, 'Gagal menghapus kegiatan pembinaan.');
  }
});

const checklistSchema = z.object({
  eventName: z.string().trim().min(3).max(120),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  division: divisionSchema.default('kesiswaan'),
  itemText: z.string().trim().min(3).max(200),
  picName: z.string().trim().min(2).max(100),
  isDone: z.boolean().optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

app.post('/api/event-checklists', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = checklistSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data item checklist tidak valid.' });
    return;
  }
  try {
    const [created] = await db.insert(eventChecklists).values({ ...parsed.data, isDone: Boolean(parsed.data.isDone) }).returning();
    res.status(201).json({ item: created });
  } catch (error) {
    handleServerError(res, error, 'Gagal menambahkan item checklist.');
  }
});

app.patch('/api/event-checklists/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID checklist tidak valid.' });
    return;
  }
  const parsed = checklistSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data checklist tidak valid.' });
    return;
  }
  try {
    const [updated] = await db.update(eventChecklists).set({ ...parsed.data, updatedAt: new Date() }).where(eq(eventChecklists.id, id)).returning();
    if (!updated) {
      res.status(404).json({ error: 'Item checklist tidak ditemukan.' });
      return;
    }
    res.json({ item: updated });
  } catch (error) {
    handleServerError(res, error, 'Gagal memperbarui checklist.');
  }
});

app.delete('/api/event-checklists/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID checklist tidak valid.' });
    return;
  }
  try {
    const [removed] = await db.delete(eventChecklists).where(eq(eventChecklists.id, id)).returning();
    if (!removed) {
      res.status(404).json({ error: 'Item checklist tidak ditemukan.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    handleServerError(res, error, 'Gagal menghapus checklist.');
  }
});

// ================= FACILITIES / KEGIATAN PENDUKUNG CRUD =================
const facilitySchema = z.object({
  title: z.string().trim().min(3).max(140),
  area: z.string().trim().min(2).max(100),
  category: z.enum(['Renovasi', 'Pemeliharaan', 'Pengadaan', 'Ruang Bersama']),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  picId: z.number().int().positive().nullable().optional(),
  budgetText: z.string().trim().max(60).optional().default(''),
  status: z.enum(['rencana', 'berjalan', 'selesai']).default('rencana'),
  evidenceUrl: safeUrlSchema.nullable().optional(),
  notes: z.string().trim().max(400).optional().default(''),
});

app.post('/api/facilities', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = facilitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data kegiatan/sarpras tidak valid.' });
    return;
  }
  try {
    const [created] = await db
      .insert(facilityItems)
      .values({ ...parsed.data, picId: parsed.data.picId ?? null, evidenceUrl: parsed.data.evidenceUrl || null })
      .returning();
    res.status(201).json({ facility: created });
  } catch (error) {
    handleServerError(res, error, 'Gagal menambahkan item.');
  }
});

app.patch('/api/facilities/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID item tidak valid.' });
    return;
  }
  const parsed = facilitySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Data tidak valid.' });
    return;
  }
  try {
    const [updated] = await db
      .update(facilityItems)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(facilityItems.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'Item tidak ditemukan.' });
      return;
    }
    res.json({ facility: updated });
  } catch (error) {
    handleServerError(res, error, 'Gagal memperbarui item.');
  }
});

app.delete('/api/facilities/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID item tidak valid.' });
    return;
  }
  try {
    const [removed] = await db.delete(facilityItems).where(eq(facilityItems.id, id)).returning();
    if (!removed) {
      res.status(404).json({ error: 'Item tidak ditemukan.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    handleServerError(res, error, 'Gagal menghapus item.');
  }
});

// ================= TEMPLATES CRUD & CLONE =================
const templateSchema = z.object({
  name: z.string().trim().min(3).max(120),
  category: z.string().trim().min(2).max(80),
  division: divisionSchema,
  description: z.string().trim().min(3).max(400),
  baseYear: z.string().trim().min(4).max(20).default('2026/2027'),
  itemsJson: z.string().min(2),
});

app.post('/api/templates', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = templateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data template tidak valid.' });
    return;
  }
  try {
    JSON.parse(parsed.data.itemsJson);
    const [created] = await db.insert(programTemplates).values(parsed.data).returning();
    res.status(201).json({ template: created });
  } catch {
    res.status(400).json({ error: 'Format tahapan template tidak valid.' });
  }
});

app.patch('/api/templates/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID template tidak valid.' });
    return;
  }
  const parsed = templateSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Data template tidak valid.' });
    return;
  }
  try {
    if (parsed.data.itemsJson) JSON.parse(parsed.data.itemsJson);
    const [updated] = await db.update(programTemplates).set(parsed.data).where(eq(programTemplates.id, id)).returning();
    if (!updated) {
      res.status(404).json({ error: 'Template tidak ditemukan.' });
      return;
    }
    res.json({ template: updated });
  } catch (error) {
    handleServerError(res, error, 'Gagal memperbarui template.');
  }
});

app.delete('/api/templates/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID template tidak valid.' });
    return;
  }
  try {
    const [removed] = await db.delete(programTemplates).where(eq(programTemplates.id, id)).returning();
    if (!removed) {
      res.status(404).json({ error: 'Template tidak ditemukan.' });
      return;
    }
    res.json({ deletedId: id });
  } catch (error) {
    handleServerError(res, error, 'Gagal menghapus template.');
  }
});

app.post('/api/templates/:id/clone', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID template tidak valid.' });
    return;
  }
  const parsed = z
    .object({
      targetYear: z.string().trim().min(4).max(20),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      picId: z.number().int().positive().nullable().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Parameter kloning template tidak valid.' });
    return;
  }
  try {
    const userRow = await getOrCreateAppUser(req);
    const actor = getActorInfo(req, userRow);
    const [template] = await db.select().from(programTemplates).where(eq(programTemplates.id, id)).limit(1);
    if (!template) {
      res.status(404).json({ error: 'Template tidak ditemukan.' });
      return;
    }
    const specs = JSON.parse(template.itemsJson) as Array<{
      title: string;
      category: string;
      offsetDays: number;
      durationDays: number;
      priority: 'tinggi' | 'sedang' | 'rendah';
    }>;
    const baseDate = new Date(`${parsed.data.startDate}T00:00:00Z`);
    const prefix = template.division === 'kurikulum' ? 'KUR' : template.division === 'kesiswaan' ? 'KES' : 'PIC';
    const existingTasks = await db.select({ code: tasks.code }).from(tasks);
    let maxNum = 0;
    for (const row of existingTasks) {
      if (row.code.startsWith(`${prefix}-`)) {
        const n = Number(row.code.slice(4));
        if (Number.isFinite(n) && n > maxNum) maxNum = n;
      }
    }
    const createdTasks = [];
    for (const spec of specs) {
      maxNum += 1;
      const start = new Date(baseDate);
      start.setUTCDate(start.getUTCDate() + spec.offsetDays);
      const due = new Date(start);
      due.setUTCDate(due.getUTCDate() + spec.durationDays);
      const [t] = await db
        .insert(tasks)
        .values({
          code: `${prefix}-${String(maxNum).padStart(2, '0')}`,
          title: `${spec.title} (${parsed.data.targetYear})`,
          description: `Dikloning dari template "${template.name}".`,
          division: template.division,
          category: spec.category,
          priority: spec.priority,
          status: 'todo',
          picId: parsed.data.picId ?? null,
          startDate: start.toISOString().slice(0, 10),
          dueDate: due.toISOString().slice(0, 10),
          progress: 0,
          approvalStatus: 'none',
          academicYear: parsed.data.targetYear,
          createdBy: actor.email,
        })
        .returning();
      createdTasks.push(t);
    }
    await writeAudit({
      actorName: actor.name,
      actorEmail: actor.email,
      action: 'Clone Template',
      entityType: 'Template',
      entityLabel: `${template.name} → ${parsed.data.targetYear}`,
      division: template.division,
      details: `Membuat ${createdTasks.length} tugas baru.`,
    });
    res.status(201).json({ count: createdTasks.length });
  } catch (error) {
    handleServerError(res, error, 'Gagal mengkloning template.');
  }
});

// ================= AUDIT, NOTIFICATIONS & SETTINGS =================
app.delete('/api/audit-logs/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID log tidak valid.' });
    return;
  }
  try {
    await db.delete(auditLogs).where(eq(auditLogs.id, id));
    res.json({ deletedId: id });
  } catch (error) {
    handleServerError(res, error, 'Gagal menghapus log aktivitas.');
  }
});

app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res: Response) => {
  const id = parsePositiveId(req.params['id'] ?? '');
  if (!id) {
    res.status(400).json({ error: 'ID notifikasi tidak valid.' });
    return;
  }
  try {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.id, id));
    res.json({ ok: true });
  } catch (error) {
    handleServerError(res, error, 'Gagal menandai notifikasi.');
  }
});

app.post('/api/notifications/read-all', requireAuth, async (_req: AuthRequest, res: Response) => {
  try {
    await db.update(notifications).set({ isRead: true });
    res.json({ ok: true });
  } catch (error) {
    handleServerError(res, error, 'Gagal menandai semua notifikasi.');
  }
});

app.patch('/api/notification-settings', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = z
    .object({
      inAppEnabled: z.boolean(),
      emailReminderEnabled: z.boolean(),
      whatsappEnabled: z.boolean(),
      reminderDaysBefore: z.number().int().min(1).max(14),
      whatsappNumber: z.string().trim().max(25),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Pengaturan pengingat tidak valid.' });
    return;
  }
  try {
    const existing = await db.select().from(notificationSettings).limit(1);
    if (existing.length === 0) {
      const [created] = await db.insert(notificationSettings).values(parsed.data).returning();
      res.json({ settings: created });
      return;
    }
    const [updated] = await db
      .update(notificationSettings)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(notificationSettings.id, existing[0].id))
      .returning();
    res.json({ settings: updated });
  } catch (error) {
    handleServerError(res, error, 'Gagal menyimpan pengaturan notifikasi.');
  }
});

// ================= VITE / STATIC SERVING =================
async function startServer() {
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DIGIAT server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
