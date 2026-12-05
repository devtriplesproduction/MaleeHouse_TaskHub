"use server";

import { revalidatePath } from "next/cache";
import { requireSessionUser } from "@/lib/auth/server";
import { canAccessDepartment } from "@/lib/auth/session";
import {
  createRecord,
  getById,
  readSettings,
  softDeleteRecord,
  updateRecord,
} from "@/lib/db/json-db";
import {
  leadCreateSchema,
  leadFollowUpSchema,
  leadStatusSchema,
} from "@/lib/validations/schemas";
import type { Lead, LeadActivity, LeadStatus } from "@/types/domain";

export interface LeadActionResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

const LEAD_STAGE_LABELS: Record<LeadStatus, string> = {
  lead_created: "New Lead",
  requirement_gathering: "Follow Up",
  payment_pending: "Sent to Account",
  won: "Won",
  lost: "Lost",
};

export async function createLeadAction(
  input: unknown
): Promise<LeadActionResponse<Lead>> {
  const session = await requireSessionUser();
  const parsed = leadCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid lead details.",
    };
  }

  const settings = await readSettings();
  if (!canAccessDepartment(session, parsed.data.departmentId, settings)) {
    return { ok: false, error: "You do not have access to this department." };
  }

  const data = parsed.data;
  const lead = await createRecord<Lead>("leads", {
    departmentId: data.departmentId,
    companyId: data.companyId || null,
    name: `${data.clientName} - ${data.projectType}`,
    clientName: data.clientName,
    companyName: data.companyName || undefined,
    phone: data.phone,
    whatsapp: data.whatsapp || undefined,
    email: data.email || undefined,
    address: data.address,
    city: data.city || "",
    state: data.state,
    leadSource: data.leadSource || undefined,
    priority: data.priority ?? "Medium",
    projectType: data.projectType,
    siteAddress: data.siteAddress || "",
    surveyType: data.surveyType || "",
    plotArea: data.plotArea || undefined,
    deadline: data.deadline || undefined,
    projectNotes: data.projectNotes || undefined,
    specialInstructions: data.specialInstructions || undefined,
    status: "lead_created",
    followUpDate: null,
    createdById: session.userId,
    isActive: true,
  });

  await createRecord<LeadActivity>("lead_activities", {
    leadId: lead.id,
    type: "created",
    title: "Lead Captured",
    description: `New enquiry registered for ${data.clientName} (${data.projectType}).`,
    actorId: session.userId,
    actorName: session.name,
    actorRole: session.role,
  });

  revalidatePath("/dashboard");
  revalidatePath("/marketing");
  revalidatePath("/marketing/leads");
  return { ok: true, data: lead };
}

export async function recordLeadFollowUpAction(
  input: unknown
): Promise<LeadActionResponse<Lead>> {
  const session = await requireSessionUser();
  const parsed = leadFollowUpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid follow-up details.",
    };
  }

  const lead = await getById<Lead>("leads", parsed.data.leadId);
  if (!lead || lead.isActive === false) {
    return { ok: false, error: "Lead not found." };
  }

  const settings = await readSettings();
  if (!canAccessDepartment(session, lead.departmentId, settings)) {
    return { ok: false, error: "Access denied." };
  }

  const updated = await updateRecord<Lead>("leads", lead.id, {
    status: "requirement_gathering",
    followUpDate: parsed.data.nextFollowUpDate,
    latestFollowUpStatus: parsed.data.status,
    latestOutcome: parsed.data.outcome,
  });

  await createRecord<LeadActivity>("lead_activities", {
    leadId: lead.id,
    type: "follow_up",
    title: `Follow-up: ${parsed.data.status}`,
    description: parsed.data.outcome,
    followUpStatus: parsed.data.status,
    nextFollowUpDate: parsed.data.nextFollowUpDate,
    actorId: session.userId,
    actorName: session.name,
    actorRole: session.role,
  });

  revalidatePath("/dashboard");
  revalidatePath("/marketing");
  revalidatePath("/marketing/leads");
  return { ok: true, data: updated ?? lead };
}

export async function finalizeLeadRequirementsAction(
  leadId: string
): Promise<LeadActionResponse<Lead>> {
  const session = await requireSessionUser();
  const lead = await getById<Lead>("leads", leadId);
  if (!lead || lead.isActive === false) {
    return { ok: false, error: "Lead not found." };
  }

  const settings = await readSettings();
  if (!canAccessDepartment(session, lead.departmentId, settings)) {
    return { ok: false, error: "Access denied." };
  }

  const updated = await updateRecord<Lead>("leads", lead.id, {
    status: "payment_pending",
  });

  await createRecord<LeadActivity>("lead_activities", {
    leadId: lead.id,
    type: "stage_update",
    title: "Sent to Account",
    description:
      "Requirements finalized and lead pushed to the Account queue.",
    actorId: session.userId,
    actorName: session.name,
    actorRole: session.role,
  });

  revalidatePath("/dashboard");
  revalidatePath("/marketing");
  revalidatePath("/marketing/leads");
  return { ok: true, data: updated ?? lead };
}

export async function updateLeadStatusAction(
  leadId: string,
  status: LeadStatus
): Promise<LeadActionResponse<Lead>> {
  const session = await requireSessionUser();
  const parsedStatus = leadStatusSchema.safeParse(status);
  if (!parsedStatus.success) {
    return { ok: false, error: "Invalid lead status." };
  }

  const lead = await getById<Lead>("leads", leadId);
  if (!lead || lead.isActive === false) {
    return { ok: false, error: "Lead not found." };
  }

  const settings = await readSettings();
  if (!canAccessDepartment(session, lead.departmentId, settings)) {
    return { ok: false, error: "Access denied." };
  }

  const updated = await updateRecord<Lead>("leads", lead.id, {
    status: parsedStatus.data,
  });

  await createRecord<LeadActivity>("lead_activities", {
    leadId: lead.id,
    type: "stage_update",
    title: "Stage Updated",
    description: `Lead moved to ${LEAD_STAGE_LABELS[parsedStatus.data]}.`,
    actorId: session.userId,
    actorName: session.name,
    actorRole: session.role,
  });

  revalidatePath("/dashboard");
  revalidatePath("/marketing");
  revalidatePath("/marketing/leads");
  return { ok: true, data: updated ?? lead };
}

export async function deleteLeadAction(
  leadId: string
): Promise<LeadActionResponse> {
  const session = await requireSessionUser();
  const lead = await getById<Lead>("leads", leadId);
  if (!lead || lead.isActive === false) {
    return { ok: false, error: "Lead not found." };
  }

  const settings = await readSettings();
  if (!canAccessDepartment(session, lead.departmentId, settings)) {
    return { ok: false, error: "Access denied." };
  }

  await softDeleteRecord<Lead>("leads", lead.id);
  revalidatePath("/dashboard");
  revalidatePath("/marketing");
  revalidatePath("/marketing/leads");
  return { ok: true };
}
