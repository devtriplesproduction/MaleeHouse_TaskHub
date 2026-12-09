"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import {
  Activity,
  Calendar,
  Clock,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";

import {
  deleteLeadAction,
  finalizeLeadRequirementsAction,
  updateLeadStatusAction,
} from "@/actions/lead-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AppDialog, DialogFooter } from "@/components/ui/dialog";
import { AppSelect } from "@/components/ui/select";
import type { Lead, LeadActivity, LeadStatus } from "@/types/domain";

interface LeadDetailDialogProps {
  lead: Lead | null;
  activities: LeadActivity[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onScheduleFollowUp: (lead: Lead) => void;
}

const STAGE_BADGE_CLASS: Record<LeadStatus, string> = {
  lead_created: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
  requirement_gathering: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  payment_pending: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  won: "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300",
  lost: "bg-red-500/15 text-red-600 dark:text-red-400",
};

const STAGE_LABEL: Record<LeadStatus, string> = {
  lead_created: "New Lead",
  requirement_gathering: "Follow Up",
  payment_pending: "Sent to Account",
  won: "Won",
  lost: "Lost",
};

export function LeadDetailDialog({
  lead,
  activities,
  open,
  onOpenChange,
  onScheduleFollowUp,
}: LeadDetailDialogProps) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  if (!lead) return null;

  const leadActivities = activities
    .filter((a) => a.leadId === lead.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const handleStageChange = async (nextStatus: LeadStatus) => {
    setBusy(true);
    const res = await updateLeadStatusAction(lead.id, nextStatus);
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "Failed to update stage");
      return;
    }
    toast.success(`Moved to ${STAGE_LABEL[nextStatus]}`);
    router.refresh();
  };

  const handleSendToAccount = async () => {
    setBusy(true);
    const res = await finalizeLeadRequirementsAction(lead.id);
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "Handover failed");
      return;
    }
    toast.success("Sent to Account", {
      description: "Lead pushed to the Account queue.",
    });
    router.refresh();
  };

  const handleDelete = async () => {
    setBusy(true);
    const res = await deleteLeadAction(lead.id);
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error ?? "Failed to delete lead");
      return;
    }
    toast.success("Lead removed");
    onOpenChange(false);
    router.refresh();
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={lead.name}
      maxWidthClassName="max-w-2xl p-6 sm:p-7"
    >
      <p className="mt-1 text-xs text-muted-foreground">
        Client: {lead.clientName}
        {lead.companyName ? ` (${lead.companyName})` : ""}
      </p>
      <div className="mt-4 space-y-5">
        {/* Status & Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className={STAGE_BADGE_CLASS[lead.status]}>
              {STAGE_LABEL[lead.status]}
            </Badge>
            <Badge variant="outline">{lead.priority} Priority</Badge>
            {lead.followUpDate && (
              <Badge variant="outline" className="gap-1">
                <Calendar className="size-3" />
                {dayjs(lead.followUpDate).format("DD MMM YYYY, h:mm A")}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2">
            <AppSelect
              aria-label="Change lead stage"
              value={lead.status}
              disabled={busy}
              onValueChange={(val) => void handleStageChange(val as LeadStatus)}
              className="h-8 w-40 text-xs"
              options={[
                { value: "lead_created", label: "New Lead" },
                { value: "requirement_gathering", label: "Follow Up" },
                { value: "payment_pending", label: "Sent to Account" },
                { value: "won", label: "Won" },
                { value: "lost", label: "Lost" },
              ]}
            />
          </div>
        </div>

        {/* Client & Requirement Details */}
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-border p-4 text-xs sm:grid-cols-2">
          <div className="space-y-1">
            <p className="font-semibold text-muted-foreground">Contact</p>
            <p className="flex items-center gap-1.5 text-foreground">
              <Phone className="size-3.5 text-muted-foreground" />
              {lead.phone}
              {lead.whatsapp ? ` (WA: ${lead.whatsapp})` : ""}
            </p>
            {lead.email && <p className="text-muted-foreground">{lead.email}</p>}
          </div>

          <div className="space-y-1">
            <p className="font-semibold text-muted-foreground">Location</p>
            <p className="flex items-start gap-1.5 text-foreground">
              <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              <span>
                {lead.address}, {lead.city}, {lead.state}
              </span>
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-semibold text-muted-foreground">
              Project &amp; Service
            </p>
            <p className="text-foreground">
              {lead.projectType} — {lead.surveyType}
            </p>
            <p className="text-muted-foreground">Site: {lead.siteAddress}</p>
          </div>

          <div className="space-y-1">
            <p className="font-semibold text-muted-foreground">
              Scope &amp; Deadline
            </p>
            <p className="text-foreground">
              {lead.plotArea || "Scope not specified"}
            </p>
            <p className="text-muted-foreground">
              Deadline:{" "}
              {lead.deadline
                ? dayjs(lead.deadline).format("DD MMM YYYY")
                : "Not set"}
            </p>
          </div>

          {(lead.projectNotes || lead.specialInstructions) && (
            <div className="space-y-1 border-t border-border pt-2 sm:col-span-2">
              {lead.projectNotes && (
                <p className="text-foreground">
                  <span className="font-semibold text-muted-foreground">
                    Notes:{" "}
                  </span>
                  {lead.projectNotes}
                </p>
              )}
              {lead.specialInstructions && (
                <p className="text-foreground">
                  <span className="font-semibold text-muted-foreground">
                    Instructions:{" "}
                  </span>
                  {lead.specialInstructions}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Activity Timeline */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="flex items-center gap-1.5 text-sm font-semibold">
              <Activity className="size-4 text-primary" />
              Lead Activity Timeline
            </h4>
            <span className="text-xs text-muted-foreground">
              {leadActivities.length} event
              {leadActivities.length === 1 ? "" : "s"}
            </span>
          </div>

          <div className="max-h-56 space-y-3 overflow-y-auto pr-1">
            {leadActivities.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                No activity recorded yet.
              </p>
            ) : (
              leadActivities.map((act) => (
                <div
                  key={act.id}
                  className="flex items-start gap-3 rounded-lg border border-border/70 bg-muted/20 p-3 text-xs"
                >
                  <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    {act.type === "follow_up" ? (
                      <Clock className="size-3.5" />
                    ) : act.type === "stage_update" ? (
                      <Activity className="size-3.5" />
                    ) : (
                      <MessageSquare className="size-3.5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {act.title}
                      </span>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {dayjs(act.createdAt).format("DD MMM, h:mm A")}
                      </span>
                    </div>
                    <p className="text-muted-foreground">{act.description}</p>
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <User className="size-3" />
                        {act.actorName}
                      </span>
                      <span>•</span>
                      <span className="uppercase">{act.actorRole}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <DialogFooter className="mt-5 flex-wrap justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => void handleDelete()}
          className="border-red-200 bg-red-50/60 text-red-600 hover:bg-red-100/80 hover:text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-400"
        >
          <Trash2 className="size-3.5" />
          Delete Lead
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => {
              onOpenChange(false);
              onScheduleFollowUp(lead);
            }}
          >
            <Calendar className="size-3.5" />
            Record Follow-Up
          </Button>
          {lead.status !== "payment_pending" && (
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => void handleSendToAccount()}
            >
              <Send className="size-3.5" />
              Send to Account
            </Button>
          )}
        </div>
      </DialogFooter>
    </AppDialog>
  );
}
