import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase UID or 'pending:<email>' for pre-registered admin accounts
  email: text('email').notNull(),
  displayName: text('display_name').notNull(),
  photoUrl: text('photo_url'),
  role: text('role').notNull().default('viewer'), // superadmin | kepala_sekolah | wakasek_kurikulum | wakasek_kesiswaan | pic_kegiatan | viewer
  division: text('division').notNull().default('kurikulum'), // kurikulum | kesiswaan | umum
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const schoolSettings = pgTable('school_settings', {
  id: serial('id').primaryKey(),
  schoolName: text('school_name').notNull().default('SMA Pilar Bangsa'),
  appTagline: text('app_tagline').notNull().default('Digitalisasi Kegiatan & Monitoring Program Kerja Sekolah'),
  npsn: text('npsn').notNull().default('20104567'),
  address: text('address').notNull().default('Jl. Pendidikan Nusantara No. 12, Jakarta'),
  headmasterName: text('headmaster_name').notNull().default('Dr. Hendra Wijaya'),
  academicYear: text('academic_year').notNull().default('2026/2027'),
  logoDataUrl: text('logo_data_url'),
  loginBgDataUrl: text('login_bg_data_url'),
  dashboardBgDataUrl: text('dashboard_bg_data_url'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const backupSnapshots = pgTable('backup_snapshots', {
  id: serial('id').primaryKey(),
  label: text('label').notNull(),
  createdBy: text('created_by').notNull(),
  recordCount: integer('record_count').notNull().default(0),
  payloadJson: text('payload_json').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const staffMembers = pgTable('staff_members', {
  id: serial('id').primaryKey(),
  fullName: text('full_name').notNull(),
  roleTitle: text('role_title').notNull(),
  subjectOrUnit: text('subject_or_unit').notNull(),
  division: text('division').notNull(), // kurikulum | kesiswaan | umum
  email: text('email').notNull().unique(),
  phone: text('phone').notNull().default(''),
  isPicKegiatan: boolean('is_pic_kegiatan').notNull().default(false),
  userId: integer('user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const tasks = pgTable('tasks', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  division: text('division').notNull(), // kurikulum | kesiswaan | umum
  category: text('category').notNull(),
  status: text('status').notNull().default('todo'), // todo | in_progress | need_review | done
  priority: text('priority').notNull().default('sedang'), // tinggi | sedang | rendah
  picId: integer('pic_id').references(() => staffMembers.id),
  startDate: text('start_date').notNull(), // YYYY-MM-DD
  dueDate: text('due_date').notNull(), // YYYY-MM-DD
  completedAt: timestamp('completed_at'),
  progress: integer('progress').notNull().default(0),
  dependsOnTaskId: integer('depends_on_task_id'),
  approvalStatus: text('approval_status').notNull().default('none'), // none | pending | approved | revision
  revisionNote: text('revision_note'),
  approvedBy: text('approved_by'),
  approvedAt: timestamp('approved_at'),
  evidenceUrl: text('evidence_url'),
  evidenceLabel: text('evidence_label'),
  evidenceType: text('evidence_type'), // gdrive | pdf | foto | tautan
  academicYear: text('academic_year').notNull().default('2026/2027'),
  createdBy: text('created_by').notNull().default('system'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const calendarEvents = pgTable('calendar_events', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  division: text('division').notNull(), // kurikulum | kesiswaan | umum
  eventType: text('event_type').notNull(), // ujian | kegiatan | rapat | pemeliharaan | supervisi
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  startTime: text('start_time').notNull().default('08:00'),
  endTime: text('end_time').notNull().default('10:00'),
  venue: text('venue').notNull(),
  picId: integer('pic_id').references(() => staffMembers.id),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const curriculumDocs = pgTable('curriculum_docs', {
  id: serial('id').primaryKey(),
  teacherId: integer('teacher_id')
    .references(() => staffMembers.id)
    .notNull(),
  subject: text('subject').notNull(),
  gradeLevel: text('grade_level').notNull(),
  docType: text('doc_type').notNull(), // Modul Ajar / RPP | ATP | Prota | Promes
  semester: text('semester').notNull().default('Ganjil 2026/2027'),
  status: text('status').notNull().default('belum'), // belum | draf | review | selesai
  driveUrl: text('drive_url'),
  submittedDate: text('submitted_date'),
  reviewerNote: text('reviewer_note').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const assessments = pgTable('assessments', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  assessmentType: text('assessment_type').notNull(), // Sumatif | PTS | PAS | Ujian Sekolah
  subject: text('subject').notNull(),
  gradeLevel: text('grade_level').notNull(),
  examDate: text('exam_date').notNull(),
  venue: text('venue').notNull(),
  coordinatorId: integer('coordinator_id').references(() => staffMembers.id),
  gradingStatus: text('grading_status').notNull().default('belum'), // belum | proses | terverifikasi
  inputProgress: integer('input_progress').notNull().default(0),
  evidenceUrl: text('evidence_url'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const supervisions = pgTable('supervisions', {
  id: serial('id').primaryKey(),
  teacherId: integer('teacher_id')
    .references(() => staffMembers.id)
    .notNull(),
  observerName: text('observer_name').notNull(),
  classRoom: text('class_room').notNull(),
  subject: text('subject').notNull(),
  scheduledDate: text('scheduled_date').notNull(),
  timeSlot: text('time_slot').notNull(),
  status: text('status').notNull().default('terjadwal'), // terjadwal | selesai | ditunda
  score: integer('score'),
  feedback: text('feedback').notNull().default(''),
  evidenceUrl: text('evidence_url'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const studentPrograms = pgTable('student_programs', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  programGroup: text('program_group').notNull(), // osis_mpk | ekskul
  picId: integer('pic_id').references(() => staffMembers.id),
  scheduleText: text('schedule_text').notNull(),
  nextEventDate: text('next_event_date'),
  status: text('status').notNull().default('berjalan'), // perencanaan | berjalan | selesai
  achievementNote: text('achievement_note').notNull().default(''),
  evidenceUrl: text('evidence_url'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const disciplineLogs = pgTable('discipline_logs', {
  id: serial('id').primaryKey(),
  activityTitle: text('activity_title').notNull(),
  category: text('category').notNull(), // Upacara | MPLS | Pembinaan Karakter | Ketertiban
  eventDate: text('event_date').notNull(),
  picId: integer('pic_id').references(() => staffMembers.id),
  attendanceRate: integer('attendance_rate'),
  notes: text('notes').notNull().default(''),
  status: text('status').notNull().default('selesai'), // terjadwal | berjalan | selesai
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const eventChecklists = pgTable('event_checklists', {
  id: serial('id').primaryKey(),
  eventName: text('event_name').notNull(),
  eventDate: text('event_date').notNull(),
  division: text('division').notNull().default('kesiswaan'),
  itemText: text('item_text').notNull(),
  picName: text('pic_name').notNull(),
  isDone: boolean('is_done').notNull().default(false),
  dueDate: text('due_date').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const facilityItems = pgTable('facility_items', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  area: text('area').notNull(),
  category: text('category').notNull(), // Renovasi | Pemeliharaan | Pengadaan | Ruang Bersama
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  picId: integer('pic_id').references(() => staffMembers.id),
  budgetText: text('budget_text').notNull().default(''),
  status: text('status').notNull().default('berjalan'), // rencana | berjalan | selesai
  evidenceUrl: text('evidence_url'),
  notes: text('notes').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const programTemplates = pgTable('program_templates', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  division: text('division').notNull(),
  description: text('description').notNull(),
  baseYear: text('base_year').notNull(),
  itemsJson: text('items_json').notNull(), // JSON array of { title, category, offsetDays, durationDays, priority }
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull(), // deadline | assignment | revision | approved | conflict
  isRead: boolean('is_read').notNull().default(false),
  relatedTaskId: integer('related_task_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorName: text('actor_name').notNull(),
  actorEmail: text('actor_email').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityLabel: text('entity_label').notNull(),
  division: text('division').notNull().default('sistem'),
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notificationSettings = pgTable('notification_settings', {
  id: serial('id').primaryKey(),
  inAppEnabled: boolean('in_app_enabled').notNull().default(true),
  emailReminderEnabled: boolean('email_reminder_enabled').notNull().default(true),
  whatsappEnabled: boolean('whatsapp_enabled').notNull().default(false),
  reminderDaysBefore: integer('reminder_days_before').notNull().default(3),
  whatsappNumber: text('whatsapp_number').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
