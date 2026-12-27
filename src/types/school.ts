export type Division = 'kurikulum' | 'kesiswaan' | 'umum';

export type UserRole =
  | 'superadmin'
  | 'kepala_sekolah'
  | 'wakasek_kurikulum'
  | 'wakasek_kesiswaan'
  | 'pic_kegiatan'
  | 'viewer';

export type TaskStatus = 'todo' | 'in_progress' | 'need_review' | 'done';
export type Priority = 'tinggi' | 'sedang' | 'rendah';
export type ApprovalStatus = 'none' | 'pending' | 'approved' | 'revision';

export interface AppUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string | null;
  role: UserRole;
  division: Division;
  isPending?: boolean;
  createdAt?: string;
}

export interface SchoolSettings {
  id: number;
  schoolName: string;
  appTagline: string;
  npsn: string;
  address: string;
  headmasterName: string;
  academicYear: string;
  logoDataUrl: string | null;
  loginBgDataUrl: string | null;
  dashboardBgDataUrl: string | null;
}

export interface PublicSchoolIdentity {
  schoolName: string;
  appTagline: string;
  academicYear: string;
  logoDataUrl: string | null;
  loginBgDataUrl: string | null;
}

export interface BackupSnapshotMeta {
  id: number;
  label: string;
  createdBy: string;
  recordCount: number;
  createdAt: string;
}

export interface StaffMember {
  id: number;
  fullName: string;
  roleTitle: string;
  subjectOrUnit: string;
  division: Division;
  email: string;
  phone: string;
  isPicKegiatan: boolean;
  userId: number | null;
}

export interface TaskItem {
  id: number;
  code: string;
  title: string;
  description: string;
  division: Division;
  category: string;
  status: TaskStatus;
  priority: Priority;
  picId: number | null;
  picName?: string;
  startDate: string;
  dueDate: string;
  completedAt: string | null;
  progress: number;
  dependsOnTaskId: number | null;
  approvalStatus: ApprovalStatus;
  revisionNote: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  evidenceUrl: string | null;
  evidenceLabel: string | null;
  evidenceType: string | null;
  academicYear: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEvent {
  id: number;
  title: string;
  division: Division;
  eventType: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  venue: string;
  picId: number | null;
  picName?: string;
  notes: string;
}

export interface CalendarConflict {
  date: string;
  venue: string;
  events: { id: number; title: string; division: Division; time: string }[];
}

export interface CurriculumDoc {
  id: number;
  teacherId: number;
  teacherName?: string;
  subject: string;
  gradeLevel: string;
  docType: string;
  semester: string;
  status: 'belum' | 'draf' | 'review' | 'selesai';
  driveUrl: string | null;
  submittedDate: string | null;
  reviewerNote: string;
}

export interface AssessmentItem {
  id: number;
  title: string;
  assessmentType: string;
  subject: string;
  gradeLevel: string;
  examDate: string;
  venue: string;
  coordinatorId: number | null;
  coordinatorName?: string;
  gradingStatus: 'belum' | 'proses' | 'terverifikasi';
  inputProgress: number;
  evidenceUrl: string | null;
}

export interface SupervisionItem {
  id: number;
  teacherId: number;
  teacherName?: string;
  observerName: string;
  classRoom: string;
  subject: string;
  scheduledDate: string;
  timeSlot: string;
  status: 'terjadwal' | 'selesai' | 'ditunda';
  score: number | null;
  feedback: string;
  evidenceUrl: string | null;
}

export interface StudentProgram {
  id: number;
  name: string;
  programGroup: 'osis_mpk' | 'ekskul';
  picId: number | null;
  picName?: string;
  scheduleText: string;
  nextEventDate: string | null;
  status: 'perencanaan' | 'berjalan' | 'selesai';
  achievementNote: string;
  evidenceUrl: string | null;
}

export interface DisciplineLog {
  id: number;
  activityTitle: string;
  category: string;
  eventDate: string;
  picId: number | null;
  picName?: string;
  attendanceRate: number | null;
  notes: string;
  status: 'terjadwal' | 'berjalan' | 'selesai';
}

export interface EventChecklistItem {
  id: number;
  eventName: string;
  eventDate: string;
  division: Division;
  itemText: string;
  picName: string;
  isDone: boolean;
  dueDate: string;
}

export interface FacilityItem {
  id: number;
  title: string;
  area: string;
  category: string;
  startDate: string;
  endDate: string;
  picId: number | null;
  picName?: string;
  budgetText: string;
  status: 'rencana' | 'berjalan' | 'selesai';
  evidenceUrl: string | null;
  notes: string;
}

export interface TemplateTaskSpec {
  title: string;
  category: string;
  offsetDays: number;
  durationDays: number;
  priority: Priority;
}

export interface ProgramTemplate {
  id: number;
  name: string;
  category: string;
  division: Division;
  description: string;
  baseYear: string;
  itemsJson: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: 'deadline' | 'assignment' | 'revision' | 'approved' | 'conflict';
  isRead: boolean;
  relatedTaskId: number | null;
  createdAt: string;
}

export interface AuditLogItem {
  id: number;
  actorName: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityLabel: string;
  division: string;
  details: string;
  createdAt: string;
}

export interface NotificationSettings {
  id: number;
  inAppEnabled: boolean;
  emailReminderEnabled: boolean;
  whatsappEnabled: boolean;
  reminderDaysBefore: number;
  whatsappNumber: string;
}

export interface BootstrapPayload {
  user: AppUser;
  usersList: AppUser[];
  schoolSettings: SchoolSettings;
  backupSnapshots: BackupSnapshotMeta[];
  staff: StaffMember[];
  tasks: TaskItem[];
  calendarEvents: CalendarEvent[];
  curriculumDocs: CurriculumDoc[];
  assessments: AssessmentItem[];
  supervisions: SupervisionItem[];
  studentPrograms: StudentProgram[];
  disciplineLogs: DisciplineLog[];
  eventChecklists: EventChecklistItem[];
  facilityItems: FacilityItem[];
  programTemplates: ProgramTemplate[];
  notifications: NotificationItem[];
  auditLogs: AuditLogItem[];
  notificationSettings: NotificationSettings;
}

export type NavPage =
  | 'overview'
  | 'kurikulum'
  | 'kesiswaan'
  | 'guru_pic'
  | 'tracker'
  | 'analytics'
  | 'templates'
  | 'audit'
  | 'backup'
  | 'settings'
  | 'users';
