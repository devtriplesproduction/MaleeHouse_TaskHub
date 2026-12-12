import { z } from "zod";

export const userRoleSchema = z.enum(["admin", "department_head", "employee"]);
export const taskStatusSchema = z.enum([
  "pending",
  "in_progress",
  "completed",
  "on_hold",
]);
export const taskPrioritySchema = z.enum(["low", "medium", "high", "urgent"]);
export const recurrenceFrequencySchema = z.enum([
  "daily",
  "weekly",
  "monthly",
  "yearly",
]);

export const recurringTaskCreateSchema = z.object({
  departmentId: z.string().min(1, "Department is required."),
  title: z
    .string()
    .trim()
    .min(2, "Task title must be at least 2 characters.")
    .max(160, "Task title cannot exceed 160 characters."),
  description: z.string().trim().max(2000).optional(),
  frequency: recurrenceFrequencySchema,
  priority: taskPrioritySchema,
  status: taskStatusSchema.default("pending"),
  responsiblePerson: z.string().trim().max(500).optional(),
  assigneeId: z.string().nullable().optional(),
});

export const recurringTaskUpdateSchema = recurringTaskCreateSchema
  .partial()
  .extend({
    id: z.string().min(1),
  });

export const recurringTaskStatusSchema = z.object({
  id: z.string().min(1),
  status: taskStatusSchema,
});

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(2, "User ID or email must be at least 2 characters."),
  password: z.string().min(4, "Password must be at least 4 characters."),
});

export const setupAccountSchema = z
  .object({
    name: z.string().trim().min(2, "Name is required.").max(80),
    identifier: z
      .string()
      .trim()
      .min(2, "User ID or email must be at least 2 characters.")
      .max(80),
    password: z
      .string()
      .min(4, "Password must be at least 4 characters.")
      .max(100),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const updateCredentialsSchema = z
  .object({
    name: z.string().trim().min(2, "Name is required.").max(80),
    identifier: z
      .string()
      .trim()
      .min(2, "User ID or email must be at least 2 characters.")
      .max(80),
    newPassword: z.string().optional(),
    confirmNewPassword: z.string().optional(),
  })
  .refine((data) => !data.newPassword || data.newPassword.length >= 4, {
    message: "New password must be at least 4 characters.",
    path: ["newPassword"],
  })
  .refine(
    (data) => !data.newPassword || data.newPassword === data.confirmNewPassword,
    {
      message: "New passwords do not match.",
      path: ["confirmNewPassword"],
    }
  );

export const taskCreateSchema = z.object({
  departmentId: z.string().min(1, "Department is required."),
  categoryId: z.string(),
  companyId: z.string().nullable().optional(),
  title: z
    .string()
    .trim()
    .min(2, "Task must be at least 2 characters.")
    .max(160, "Task cannot exceed 160 characters."),
  description: z.string().trim().max(2000).optional(),
  responsiblePerson: z.string().trim().max(500).optional(),
  priority: taskPrioritySchema,
  status: taskStatusSchema,
  startDate: z.string().optional(),
  dueDate: z.string().optional(),
  followUpDate: z.string().optional(),
  assigneeId: z.string().nullable().optional(),
  projectName: z.string().trim().max(120).optional(),
  meetingId: z.string().nullable().optional(),
  actionItemId: z.string().nullable().optional(),
});

export const taskUpdateSchema = taskCreateSchema.partial().extend({
  id: z.string().min(1),
});

export const subtaskCreateSchema = z.object({
  taskId: z.string().min(1),
  title: z.string().trim().min(1, "Subtask title is required.").max(200),
});

export const taskNoteCreateSchema = z.object({
  taskId: z.string().min(1),
  content: z
    .string()
    .trim()
    .min(1, "Progress note cannot be empty.")
    .max(1500),
  statusSnapshot: taskStatusSchema.optional(),
});

export const meetingCreateSchema = z.object({
  departmentId: z.string().min(1, "Department is required."),
  title: z.string().trim().min(2, "Meeting title is required.").max(180),
  date: z.string().min(1, "Meeting date is required."),
  attendees: z.array(z.string().trim().min(1)).default([]),
  agenda: z.string().trim().max(2000).default(""),
  discussionNotes: z.string().trim().max(4000).default(""),
  decisions: z.string().trim().max(2000).default(""),
});

export const actionItemCreateSchema = z.object({
  meetingId: z.string().min(1),
  departmentId: z.string().min(1),
  description: z
    .string()
    .trim()
    .min(2, "Action item description is required.")
    .max(500),
  ownerId: z.string().nullable().optional(),
  dueDate: z.string().optional(),
});

export const convertActionItemSchema = z.object({
  actionItemId: z.string().min(1),
  categoryId: z.string().default(""),
  ownerId: z.string().nullable().optional(),
  responsiblePerson: z.string().trim().max(240).optional(),
  dueDate: z.string().optional(),
  status: taskStatusSchema.default("pending"),
  priority: taskPrioritySchema.default("medium"),
});

export const categoryUpsertSchema = z.object({
  id: z.string().optional(),
  departmentId: z.string().min(1, "Department is required."),
  companyId: z.string().nullable().optional(),
  name: z.string().trim().min(2, "Category name is required.").max(80),
  description: z.string().trim().max(300).optional(),
  isActive: z.boolean().default(true),
});

export const companyUpsertSchema = z.object({
  id: z.string().optional(),
  name: z
    .string()
    .trim()
    .min(2, "Company name must be at least 2 characters.")
    .max(120, "Company name cannot exceed 120 characters."),
  code: z.string().trim().max(40).optional(),
  isActive: z.boolean().default(true),
});

export const employeeUpsertSchema = z.object({
  id: z.string().optional(),
  name: z
    .string()
    .trim()
    .min(2, "Employee name must be at least 2 characters.")
    .max(120, "Employee name cannot exceed 120 characters."),
  designation: z.string().trim().max(120).optional(),
  isActive: z.boolean().default(true),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(80),
  email: z.string().trim().email("Valid email is required."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  role: userRoleSchema,
  departmentId: z.string().nullable().optional(),
});

export const settingsUpdateSchema = z.object({
  financialYearStartMonth: z.number().int().min(1).max(12),
  allowAllDepartmentsVisible: z.boolean(),
  whoCanAssign: z.enum([
    "all_in_department",
    "department_head_and_admin",
    "admin_only",
  ]),
  requireMeetingApproval: z.boolean(),
});

export const leadPrioritySchema = z.enum(["Low", "Medium", "High", "Urgent"]);

export const leadStatusSchema = z.enum([
  "lead_created",
  "requirement_gathering",
  "payment_pending",
  "won",
  "lost",
]);

export const followUpStatusSchema = z.enum([
  "Call Back",
  "Interested",
  "Not Reachable",
  "Waiting for Documents",
  "Quotation Pending",
  "Negotiation",
  "Closed",
]);

export const leadCreateSchema = z.object({
  departmentId: z.string().min(1, "Department is required."),
  companyId: z.string().trim().optional().nullable(),
  clientName: z.string().trim().min(2, "Client name is required."),
  companyName: z.string().trim().optional(),
  phone: z.string().trim().min(7, "Valid phone number is required."),
  whatsapp: z.string().trim().optional(),
  email: z.string().trim().email("Invalid email address.").optional().or(z.literal("")),
  address: z.string().trim().min(3, "Address is required."),
  city: z.string().trim().optional(),
  state: z.string().trim().min(2, "State is required."),
  leadSource: z.string().trim().optional(),
  priority: leadPrioritySchema.optional(),
  projectType: z.string().trim().min(2, "Project type is required."),
  siteAddress: z.string().trim().optional(),
  surveyType: z.string().trim().optional(),
  plotArea: z.string().trim().optional(),
  deadline: z.string().trim().optional(),
  projectNotes: z.string().trim().optional(),
  specialInstructions: z.string().trim().optional(),
});

export const leadFollowUpSchema = z.object({
  leadId: z.string().min(1),
  nextFollowUpDate: z.string().min(1, "Follow-up date is required."),
  status: followUpStatusSchema,
  outcome: z.string().trim().min(2, "Outcome notes are required."),
});

export type LeadCreateInput = z.infer<typeof leadCreateSchema>;
export type LeadFollowUpInput = z.infer<typeof leadFollowUpSchema>;
