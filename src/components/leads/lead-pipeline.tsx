"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Phone,
  Send,
} from "lucide-react";
import { toast } from "sonner";

import {
  finalizeLeadRequirementsAction,
  recordLeadFollowUpAction,
} from "@/actions/lead-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { AppDialog, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { AppSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { FollowUpStatus, Lead } from "@/types/domain";

interface LeadPipelineProps {
  leads: Lead[];
  onSelectLead: (lead: Lead) => void;
  followUpLead: Lead | null;
  onFollowUpLeadChange: (lead: Lead | null) => void;
}

const COLUMNS = [
  {
    id: "lead_created",
    title: "New Leads",
    dotColor: "bg-indigo-500",
    badgeClass: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
  },
  {
    id: "requirement_gathering",
    title: "Follow Up",
    dotColor: "bg-blue-500",
    badgeClass: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  },
  {
    id: "payment_pending",
    title: "Send to Account",
    dotColor: "bg-emerald-500",
    badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  },
] as const;

const PRIORITY_CLASS: Record<Lead["priority"], string> = {
  Low: "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300",
  Medium:
    "border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-400",
  High: "border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-400",
  Urgent:
    "border-red-200 bg-red-50 text-red-600 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400",
};

export function LeadPipeline({
  leads,
  onSelectLead,
  followUpLead,
  onFollowUpLeadChange,
}: LeadPipelineProps) {
  const router = useRouter();
  const [sendingId, setSendingId] = React.useState<string | null>(null);
  const [visibleLimits, setVisibleLimits] = React.useState<Record<string, number>>({
    lead_created: 10,
    requirement_gathering: 10,
    payment_pending: 10,
  });

  // Follow-up modal state
  const [followUpDate, setFollowUpDate] = React.useState(() =>
    dayjs().format("YYYY-MM-DD")
  );
  const [followUpHour, setFollowUpHour] = React.useState("10");
  const [followUpMinute, setFollowUpMinute] = React.useState("00");
  const [followUpAmpm, setFollowUpAmpm] = React.useState<"AM" | "PM">("AM");
  const [followUpStatus, setFollowUpStatus] =
    React.useState<FollowUpStatus>("Call Back");
  const [outcome, setOutcome] = React.useState("");
  const [savingFollowUp, setSavingFollowUp] = React.useState(false);

  const [prevFollowUpLead, setPrevFollowUpLead] = React.useState(followUpLead);
  if (prevFollowUpLead !== followUpLead) {
    setPrevFollowUpLead(followUpLead);
    if (followUpLead) {
      setFollowUpDate(
        followUpLead.followUpDate
          ? dayjs(followUpLead.followUpDate).format("YYYY-MM-DD")
          : dayjs().format("YYYY-MM-DD")
      );
      setFollowUpStatus("Call Back");
      setOutcome("");
    }
  }

  const getDaysAgo = (iso: string) => {
    const diff = dayjs().startOf("day").diff(dayjs(iso).startOf("day"), "day");
    return diff <= 0 ? "Today" : `${diff}d ago`;
  };

  const handleSendToAccount = async (leadId: string) => {
    setSendingId(leadId);
    const res = await finalizeLeadRequirementsAction(leadId);
    setSendingId(null);
    if (!res.ok) {
      toast.error("Handover failed", { description: res.error });
      return;
    }
    toast.success("Sent to Account", {
      description: "Lead pushed to the Account queue.",
    });
    router.refresh();
  };

  const handleSaveFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUpLead) return;
    if (!followUpDate) {
      toast.error("Please select a follow-up date.");
      return;
    }
    if (outcome.trim().length < 2) {
      toast.error("Please enter call outcome notes.");
      return;
    }

    let hour24 = Number(followUpHour);
    if (followUpAmpm === "PM" && hour24 < 12) hour24 += 12;
    if (followUpAmpm === "AM" && hour24 === 12) hour24 = 0;

    const scheduledIso = dayjs(followUpDate)
      .hour(hour24)
      .minute(Number(followUpMinute))
      .second(0)
      .toISOString();

    setSavingFollowUp(true);
    const res = await recordLeadFollowUpAction({
      leadId: followUpLead.id,
      nextFollowUpDate: scheduledIso,
      status: followUpStatus,
      outcome: outcome.trim(),
    });
    setSavingFollowUp(false);

    if (!res.ok) {
      toast.error("Failed to record follow-up", { description: res.error });
      return;
    }

    toast.success("Follow-up scheduled", {
      description: `Next check-in set for ${dayjs(scheduledIso).format("DD MMM, h:mm A")}.`,
    });
    onFollowUpLeadChange(null);
    router.refresh();
  };

  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const colLeads = leads.filter((l) => l.status === col.id);
          const limit = visibleLimits[col.id] ?? 10;
          const visible = colLeads.slice(0, limit);

          return (
            <div
              key={col.id}
              className="flex flex-col rounded-2xl border border-border bg-muted/25 p-3.5"
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className={`size-2.5 rounded-full ${col.dotColor}`} />
                  <h3 className="text-sm font-bold">{col.title}</h3>
                </div>
                <Badge variant="secondary" className={col.badgeClass}>
                  {colLeads.length}
                </Badge>
              </div>

              <div className="space-y-3">
                {visible.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border py-10 text-center text-xs text-muted-foreground">
                    No leads in {col.title.toLowerCase()}.
                  </div>
                ) : (
                  visible.map((lead) => (
                    <Card
                      key={lead.id}
                      className="group relative cursor-pointer transition-all hover:-translate-y-0.5 hover:bg-accent/20"
                    >
                      <CardContent className="space-y-2.5 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectLead(lead)}
                            className="cursor-pointer text-left text-sm font-bold leading-snug after:absolute after:inset-0 after:content-[''] group-hover:text-primary group-hover:underline"
                          >
                            {lead.name}
                          </button>
                          <Badge
                            variant="outline"
                            className={`shrink-0 text-[10px] ${PRIORITY_CLASS[lead.priority]}`}
                          >
                            {lead.priority}
                          </Badge>
                        </div>

                        <div className="space-y-1 text-xs text-muted-foreground">
                          <p className="flex items-center gap-1.5">
                            <Phone className="size-3 shrink-0" />
                            <span className="truncate">{lead.phone}</span>
                          </p>
                          <p className="flex items-center gap-1.5">
                            <MapPin className="size-3 shrink-0" />
                            <span className="truncate">
                              {lead.city}, {lead.state}
                            </span>
                          </p>
                        </div>

                        {lead.followUpDate && (
                          <div className="flex items-center gap-1.5 rounded-lg bg-blue-500/10 px-2.5 py-1.5 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                            <Clock className="size-3 shrink-0" />
                            <span className="truncate">
                              {dayjs(lead.followUpDate).format(
                                "DD MMM, h:mm A"
                              )}
                              {lead.latestFollowUpStatus
                                ? ` • ${lead.latestFollowUpStatus}`
                                : ""}
                            </span>
                          </div>
                        )}

                        <div className="relative z-10 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                          <span className="text-[11px] text-muted-foreground">
                            {getDaysAgo(lead.createdAt)}
                          </span>

                          <div className="flex items-center gap-1.5">
                            {col.id !== "payment_pending" && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 gap-1 px-2 text-[11px]"
                                onClick={() => onFollowUpLeadChange(lead)}
                              >
                                <Calendar className="size-3" />
                                Follow Up
                              </Button>
                            )}
                            {col.id === "requirement_gathering" && (
                              <Button
                                type="button"
                                size="sm"
                                className="h-7 gap-1 px-2 text-[11px]"
                                disabled={sendingId === lead.id}
                                onClick={() =>
                                  void handleSendToAccount(lead.id)
                                }
                              >
                                {sendingId === lead.id ? (
                                  <Loader2 className="size-3 animate-spin" />
                                ) : (
                                  <Send className="size-3" />
                                )}
                                Account
                              </Button>
                            )}
                            {col.id === "payment_pending" && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="size-3.5" />
                                In Account Queue
                              </span>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}

                {colLeads.length > limit && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full text-xs"
                    onClick={() =>
                      setVisibleLimits((prev) => ({
                        ...prev,
                        [col.id]: (prev[col.id] ?? 10) + 10,
                      }))
                    }
                  >
                    Load More ({colLeads.length - limit} remaining)
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Record / Schedule Follow-Up Dialog */}
      <AppDialog
        open={Boolean(followUpLead)}
        onOpenChange={(next) => {
          if (!next) onFollowUpLeadChange(null);
        }}
        title="Schedule Follow-Up"
        maxWidthClassName="max-w-lg p-6"
      >
        {followUpLead && (
          <p className="mt-1 text-xs text-muted-foreground">
            {followUpLead.name} ({followUpLead.phone})
          </p>
        )}
        <form onSubmit={handleSaveFollowUp} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="fu-date">Next Follow-Up Date</Label>
              <DatePicker
                id="fu-date"
                value={followUpDate}
                onChange={setFollowUpDate}
              />
            </div>

            <div>
              <Label>Time</Label>
              <div className="flex items-center gap-1.5">
                <AppSelect
                  aria-label="Hour"
                  value={followUpHour}
                  onValueChange={setFollowUpHour}
                  options={Array.from({ length: 12 }, (_, i) => {
                    const h = String(i + 1).padStart(2, "0");
                    return { value: h, label: h };
                  })}
                />
                <AppSelect
                  aria-label="Minute"
                  value={followUpMinute}
                  onValueChange={setFollowUpMinute}
                  options={["00", "15", "30", "45"].map((m) => ({
                    value: m,
                    label: m,
                  }))}
                />
                <AppSelect
                  aria-label="AM or PM"
                  value={followUpAmpm}
                  onValueChange={(v) => setFollowUpAmpm(v as "AM" | "PM")}
                  options={[
                    { value: "AM", label: "AM" },
                    { value: "PM", label: "PM" },
                  ]}
                />
              </div>
            </div>
          </div>

          <div>
            <Label htmlFor="fu-status">Follow-Up Status</Label>
            <AppSelect
              id="fu-status"
              value={followUpStatus}
              onValueChange={(v) => setFollowUpStatus(v as FollowUpStatus)}
              options={[
                { value: "Call Back", label: "Call Back" },
                { value: "Interested", label: "Interested" },
                { value: "Not Reachable", label: "Not Reachable" },
                {
                  value: "Waiting for Documents",
                  label: "Waiting for Documents",
                },
                { value: "Quotation Pending", label: "Quotation Pending" },
                { value: "Negotiation", label: "Negotiation" },
                { value: "Closed", label: "Closed" },
              ]}
            />
          </div>

          <div>
            <Label htmlFor="fu-outcome">Call Outcome / Notes *</Label>
            <Textarea
              id="fu-outcome"
              rows={3}
              placeholder="Summarize discussion and next steps..."
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onFollowUpLeadChange(null)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={savingFollowUp}>
              {savingFollowUp && (
                <Loader2 className="size-3.5 animate-spin" />
              )}
              Save Follow-Up
            </Button>
          </DialogFooter>
        </form>
      </AppDialog>
    </>
  );
}
