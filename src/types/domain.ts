export type UserRole = "admin" | "department_head" | "employee";

export type TaskStatus = "pending" | "in_progress" | "completed" | "on_hold";
export type DisplayTaskStatus = TaskStatus | "overdue";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export type DepartmentSlug =
  | "account"
  | "hr"
  | "marketing"
  | "project-management"
  | "rnd"
  | "business-development";

export interface BaseRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  isActive?: boolean;
}

export interface User extends BaseRecord {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  departmentId: string | null;
  isActive: boolean;
}

export type SafeUser = Omit<User, "passwordHash">;

export interface Department extends BaseRecord {
  slug: DepartmentSlug;
  name: string;
  subtitle: string;
  accentColor: string;
  icon: string;
  order: number;
  isActive: boolean;
}

export interface Category extends BaseRecord {
  departmentId: string;
  companyId?: string | null;
  name: string;
  description?: string;
  isActive: boolean;
}

export interface Task extends BaseRecord {
  departmentId: string;
  categoryId: string;
  companyId?: string | null;
  title: string;
  description?: string;
  responsiblePerson?: string;
  priority: TaskPriority;
  status: TaskStatus;
  startDate?: string;
  dueDate?: string;
  followUpDate?: string;
  assigneeId?: string | null;
  createdById: string;
  projectName?: string;
  meetingId?: string | null;
  actionItemId?: string | null;
  isActive: boolean;
}

export interface TaskWithComputed extends Task {
  isOverdue: boolean;
  displayStatus: DisplayTaskStatus;
}

export interface Subtask extends BaseRecord {
  taskId: string;
  title: string;
  isCompleted: boolean;
  isActive: boolean;
}

export interface TaskNote extends BaseRecord {
  taskId: string;
  authorId: string;
  content: string;
  statusSnapshot?: TaskStatus;
  isActive: boolean;
}

export interface TaskHistory extends BaseRecord {
  taskId: string;
  actorId: string;
  action: string;
  details: string;
}

export interface Meeting extends BaseRecord {
  departmentId: string;
  title: string;
  date: string;
  attendees: string[];
  agenda: string;
  discussionNotes: string;
  decisions: string;
  createdById: string;
  isActive: boolean;
}

export interface ActionItem extends BaseRecord {
  meetingId: string;
  departmentId: string;
  description: string;
  ownerId?: string | null;
  dueDate?: string;
  status: "open" | "pending_approval" | "converted";
  convertedTaskId?: string | null;
  isActive: boolean;
}

export interface Attachment extends BaseRecord {
  taskId: string;
  fileName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedById: string;
  isActive: boolean;
}

export interface AppSettings {
  id: string;
  financialYearStartMonth: number; // 1 = Jan ... 4 = April (default)
  allowAllDepartmentsVisible: boolean;
  whoCanAssign: "all_in_department" | "department_head_and_admin" | "admin_only";
  requireMeetingApproval: boolean;
  updatedAt: string;
}

export type LeadStatus =
  | "lead_created"
  | "requirement_gathering"
  | "payment_pending"
  | "won"
  | "lost";

export type LeadPriority = "Low" | "Medium" | "High" | "Urgent";

export type FollowUpStatus =
  | "Call Back"
  | "Interested"
  | "Not Reachable"
  | "Waiting for Documents"
  | "Quotation Pending"
  | "Negotiation"
  | "Closed";

export interface Lead extends BaseRecord {
  departmentId: string;
  companyId?: string | null;
  name: string;
  clientName: string;
  companyName?: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  address: string;
  city: string;
  state: string;
  leadSource?: string;
  priority: LeadPriority;
  projectType: string;
  siteAddress: string;
  surveyType: string;
  plotArea?: string;
  deadline?: string;
  projectNotes?: string;
  specialInstructions?: string;
  status: LeadStatus;
  followUpDate?: string | null;
  latestFollowUpStatus?: FollowUpStatus | string;
  latestOutcome?: string;
  createdById: string;
  isActive: boolean;
}

export interface Employee extends BaseRecord {
  name: string;
  designation?: string;
  isActive: boolean;
}

export interface Company extends BaseRecord {
  name: string;
  code?: string;
  isActive: boolean;
}

export interface LeadActivity extends BaseRecord {
  leadId: string;
  type: "stage_update" | "follow_up" | "note" | "created";
  title: string;
  description: string;
  followUpStatus?: string;
  nextFollowUpDate?: string;
  actorId: string;
  actorName: string;
  actorRole: string;
}

export type RecurrenceFrequency = "daily" | "weekly" | "monthly" | "yearly";

export interface RecurringTask extends BaseRecord {
  departmentId: string;
  title: string;
  description?: string;
  frequency: RecurrenceFrequency;
  priority: TaskPriority;
  status: TaskStatus;
  currentPeriodKey: string;
  responsiblePerson?: string;
  assigneeId?: string | null;
  lastCompletedAt?: string | null;
  isPaused: boolean;
  createdById: string;
  isActive: boolean;
}

export interface RecurringTaskWithComputed extends RecurringTask {
  effectiveStatus: TaskStatus;
  activePeriodKey: string;
  periodLabel: string;
}
