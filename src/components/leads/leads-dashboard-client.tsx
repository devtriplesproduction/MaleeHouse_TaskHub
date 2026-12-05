"use client";

import * as React from "react";
import Link from "next/link";
import dayjs from "dayjs";
import {
  ArrowLeft,
  Calendar,
  CalendarDays,
  Clock,
  LayoutGrid,
  ListTodo,
  Phone,
  Search,
  Users,
} from "lucide-react";

import { CreateLeadModal } from "@/components/leads/create-lead-modal";
import { FollowUpCalendar } from "@/components/leads/follow-up-calendar";
import { LeadDetailDialog } from "@/components/leads/lead-detail-dialog";
import { LeadPipeline } from "@/components/leads/lead-pipeline";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AppSelect } from "@/components/ui/select";
import type { Company, Department, Lead, LeadActivity, LeadStatus } from "@/types/domain";

interface LeadsDashboardClientProps {
  department: Department;
  leads: Lead[];
  activities: LeadActivity[];
  companies?: Company[];
}

const STAGE_LABEL: Record<LeadStatus, string> = {
  lead_created: "New Lead",
  requirement_gathering: "Follow Up",
  payment_pending: "Sent to Account",
  won: "Won",
  lost: "Lost",
};

export function LeadsDashboardClient({
  department,
  leads,
  activities,
  companies = [],
}: LeadsDashboardClientProps) {
  const [activeTab, setActiveTab] = React.useState<
    "pipeline" | "followups" | "all"
  >("pipeline");
  const [selectedCompanyId, setSelectedCompanyId] = React.useState("all");
  const [selectedLeadId, setSelectedLeadId] = React.useState<string | null>(
    null
  );
  const [followUpLead, setFollowUpLead] = React.useState<Lead | null>(null);
  const [search, setSearch] = React.useState("");
  const [stageFilter, setStageFilter] = React.useState<"all" | LeadStatus>("all");

  const selectedLead = React.useMemo(
    () => leads.find((l) => l.id === selectedLeadId) ?? null,
    [leads, selectedLeadId]
  );

  const companyLeads = React.useMemo(() => {
    if (selectedCompanyId === "all") return leads;
    return leads.filter((l) => l.companyId === selectedCompanyId);
  }, [leads, selectedCompanyId]);

  const todayStr = dayjs().format("YYYY-MM-DD");
  const newLeadsCount = companyLeads.filter((l) => l.status === "lead_created").length;
  const followUpsTodayCount = companyLeads.filter(
    (l) =>
      l.followUpDate && dayjs(l.followUpDate).format("YYYY-MM-DD") === todayStr
  ).length;
  const sentToAccountCount = companyLeads.filter(
    (l) => l.status === "payment_pending"
  ).length;

  const filteredLeads = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return companyLeads.filter((l) => {
      if (stageFilter !== "all" && l.status !== stageFilter) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.clientName.toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q) ||
        l.city.toLowerCase().includes(q) ||
        (l.companyName ?? "").toLowerCase().includes(q)
      );
    });
  }, [companyLeads, search, stageFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Link href={`/${department.slug}`} className="shrink-0">
            <Button
              variant="outline"
              size="icon"
              className="size-10 rounded-xl"
              aria-label={`Back to ${department.name}`}
            >
              <ArrowLeft className="size-4" />
            </Button>
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl">
              {department.name} — Leads
            </h1>
            <p className="truncate text-xs text-muted-foreground sm:text-sm">
              Lead pipeline &amp; follow-ups
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
          <div
            role="group"
            aria-label="Leads view"
            className="inline-flex h-9 items-center gap-0.5 rounded-xl border border-border/70 bg-muted/60 p-1 shadow-xs"
          >
            {(
              [
                { value: "pipeline", label: "Pipeline", icon: LayoutGrid },
                { value: "followups", label: "Follow Ups", icon: Calendar },
                { value: "all", label: "All Leads", icon: ListTodo },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.value;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveTab(tab.value)}
                  className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs transition-all ${
                    active
                      ? "bg-background font-semibold text-foreground shadow-sm"
                      : "font-medium text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="size-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {companies.length > 0 && (
            <AppSelect
              aria-label="Filter by Company"
              value={selectedCompanyId}
              onValueChange={setSelectedCompanyId}
              className="h-9 w-44 rounded-xl text-xs"
              options={[
                { value: "all", label: "All Companies" },
                ...companies.map((c) => ({
                  value: c.id,
                  label: c.code ? `${c.name} (${c.code})` : c.name,
                })),
              ]}
            />
          )}

          <CreateLeadModal
            departmentId={department.id}
            companies={companies}
            defaultCompanyId={selectedCompanyId}
          />
        </div>
      </div>

      {/* KPI Overview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-start justify-between p-5">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                New Leads
              </p>
              <p className="text-3xl font-bold">{newLeadsCount}</p>
              <p className="text-xs text-muted-foreground">
                Incoming enquiries
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-500">
                <Users className="size-5" />
              </div>
              {newLeadsCount > 0 && (
                <Badge
                  variant="secondary"
                  className="bg-emerald-500/15 text-[10px] text-emerald-600 dark:text-emerald-400"
                >
                  Active
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between p-5">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Follow-ups Today
              </p>
              <p className="text-3xl font-bold">{followUpsTodayCount}</p>
              <p className="text-xs text-muted-foreground">
                Scheduled reminders
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
                <CalendarDays className="size-5" />
              </div>
              <Badge
                variant="secondary"
                className={`text-[10px] ${
                  followUpsTodayCount > 0
                    ? "bg-red-500/15 text-red-600 dark:text-red-400"
                    : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {followUpsTodayCount > 0 ? "High Priority" : "All Clear"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between p-5">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Sent to Account
              </p>
              <p className="text-3xl font-bold">{sentToAccountCount}</p>
              <p className="text-xs text-muted-foreground">
                Awaiting quotation / billing
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <div className="flex size-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-500">
                <Clock className="size-5" />
              </div>
              {sentToAccountCount > 0 && (
                <Badge
                  variant="secondary"
                  className="bg-blue-500/15 text-[10px] text-blue-600 dark:text-blue-400"
                >
                  Action Needed
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tab Content */}
      {activeTab === "pipeline" && (
        <LeadPipeline
          leads={companyLeads}
          onSelectLead={(lead) => setSelectedLeadId(lead.id)}
          followUpLead={followUpLead}
          onFollowUpLeadChange={setFollowUpLead}
        />
      )}

      {activeTab === "followups" && (
        <FollowUpCalendar
          leads={companyLeads}
          onSelectLead={(lead) => setSelectedLeadId(lead.id)}
        />
      )}

      {activeTab === "all" && (
        <div className="space-y-4">
          <Card>
            <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
              <div className="relative sm:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by client, project, phone, or city..."
                  className="pl-9"
                />
              </div>
              <AppSelect
                aria-label="Filter by stage"
                value={stageFilter}
                onValueChange={(v) => setStageFilter(v as "all" | LeadStatus)}
                options={[
                  { value: "all", label: "All Stages" },
                  { value: "lead_created", label: "New Lead" },
                  { value: "requirement_gathering", label: "Follow Up" },
                  { value: "payment_pending", label: "Sent to Account" },
                  { value: "won", label: "Won" },
                  { value: "lost", label: "Lost" },
                ]}
              />
            </CardContent>
          </Card>

          {filteredLeads.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                No leads match your filter.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {filteredLeads.map((lead) => (
                <Card
                  key={lead.id}
                  className="group relative cursor-pointer transition-colors hover:bg-accent/20"
                >
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedLeadId(lead.id)}
                          className="cursor-pointer text-left font-semibold after:absolute after:inset-0 after:content-[''] group-hover:text-primary group-hover:underline"
                        >
                          {lead.name}
                        </button>
                        <Badge variant="outline" className="text-[11px]">
                          {STAGE_LABEL[lead.status]}
                        </Badge>
                        <Badge variant="secondary" className="text-[11px]">
                          {lead.priority}
                        </Badge>
                      </div>
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="size-3" />
                          {lead.phone}
                        </span>
                        <span>
                          {lead.city}, {lead.state}
                        </span>
                        {lead.followUpDate && (
                          <span>
                            Follow-up:{" "}
                            {dayjs(lead.followUpDate).format("DD MMM, h:mm A")}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="shrink-0 text-xs text-muted-foreground">
                      {dayjs(lead.createdAt).format("DD MMM YYYY")}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <LeadDetailDialog
        lead={selectedLead}
        activities={activities}
        open={Boolean(selectedLead)}
        onOpenChange={(next) => {
          if (!next) setSelectedLeadId(null);
        }}
        onScheduleFollowUp={(lead) => {
          setActiveTab("pipeline");
          setFollowUpLead(lead);
        }}
      />
    </div>
  );
}
