"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import {
  ArrowLeft,
  ArrowRightCircle,
  CalendarDays,
  CheckCircle2,
  Plus,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import {
  addActionItemAction,
  convertActionItemToTaskAction,
} from "@/actions/meeting-actions";
import { MeetingFormDialog } from "@/components/meetings/meeting-form-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { AppDialog, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppMultiSelect } from "@/components/ui/multi-select";
import { AppSelect } from "@/components/ui/select";
import type {
  ActionItem,
  Category,
  Department,
  Employee,
  Meeting,
  SafeUser,
  TaskPriority,
  TaskStatus,
} from "@/types/domain";

interface DepartmentMeetingsClientProps {
  department: Department;
  categories: Category[];
  meetings: Meeting[];
  actionItems: ActionItem[];
  users: SafeUser[];
  employees?: Employee[];
  userRole: "admin" | "department_head" | "employee";
}

export function DepartmentMeetingsClient({
  department,
  categories,
  meetings,
  actionItems,
  users,
  employees = [],
  userRole,
}: DepartmentMeetingsClientProps) {
  const router = useRouter();
  const [meetingDialogOpen, setMeetingDialogOpen] = React.useState(false);
  const [newActionDesc, setNewActionDesc] = React.useState<Record<string, string>>({});
  const [convertingItem, setConvertingItem] = React.useState<ActionItem | null>(null);
  const [convTaskType, setConvTaskType] = React.useState<"normal" | "category">("normal");
  const departmentCategories = React.useMemo(
    () =>
      categories.filter(
        (c) => c.departmentId === department.id && c.isActive !== false
      ),
    [categories, department.id]
  );
  const [convCategoryId, setConvCategoryId] = React.useState(
    departmentCategories[0]?.id ?? ""
  );
  const [convDueDate, setConvDueDate] = React.useState(() =>
    dayjs().format("YYYY-MM-DD")
  );
  const [convStatus, setConvStatus] = React.useState<TaskStatus>("pending");
  const [convPriority, setConvPriority] = React.useState<TaskPriority>("medium");
  const [convResponsiblePersons, setConvResponsiblePersons] = React.useState<
    string[]
  >([]);

  const employeeOptions = React.useMemo(
    () =>
      employees
        .filter((emp) => emp.isActive !== false)
        .map((emp) => ({
          value: emp.name,
          label: emp.designation ? `${emp.name} (${emp.designation})` : emp.name,
        })),
    [employees]
  );

  const userMap = new Map(users.map((u) => [u.id, u.name]));

  const handleAddActionItem = async (meetingId: string, e: React.FormEvent) => {
    e.preventDefault();
    const desc = (newActionDesc[meetingId] ?? "").trim();
    if (!desc) return;

    const res = await addActionItemAction({
      meetingId,
      departmentId: department.id,
      description: desc,
    });
    if (res.ok) {
      setNewActionDesc((prev) => ({ ...prev, [meetingId]: "" }));
      toast.success("Meeting note added");
      router.refresh();
    } else {
      toast.error(res.error ?? "Failed to add meeting note");
    }
  };

  const openConvertDialog = (item: ActionItem) => {
    setConvertingItem(item);
    setConvTaskType("normal");
    setConvCategoryId(departmentCategories[0]?.id ?? "");
    setConvDueDate(item.dueDate || dayjs().format("YYYY-MM-DD"));
    setConvStatus("pending");
    setConvPriority("medium");
    setConvResponsiblePersons([]);
  };

  const handleConvertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertingItem) return;
    if (convTaskType === "category" && !convCategoryId) {
      toast.error("Please select a category.");
      return;
    }
    const res = await convertActionItemToTaskAction({
      actionItemId: convertingItem.id,
      categoryId: convTaskType === "category" ? convCategoryId : "",
      ownerId: null,
      responsiblePerson:
        convResponsiblePersons.length > 0
          ? convResponsiblePersons.join(", ")
          : undefined,
      dueDate: convDueDate || undefined,
      status: convStatus,
      priority: convPriority,
    });

    if (!res.ok) {
      toast.error("Conversion failed", { description: res.error });
      return;
    }

    if (res.data?.actionItem.status === "pending_approval") {
      toast.success("Submitted for approval", {
        description:
          "An admin or department head must approve before creating the task.",
      });
    } else {
      toast.success("Converted to task", {
        description: "The task is now linked to this meeting.",
      });
    }

    setConvertingItem(null);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="glass-card flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground">
            <CalendarDays className="size-5" />
          </div>
          <div>
            <Link
              href={`/${department.slug}`}
              className="mb-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              Back to {department.name}
            </Link>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              {department.name} — Meetings &amp; Meeting Notes
            </h1>
          </div>
        </div>

        <Button size="sm" onClick={() => setMeetingDialogOpen(true)}>
          <Plus className="size-4" />
          Record Meeting
        </Button>
      </div>

      {meetings.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No meetings recorded for {department.name} yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {meetings.map((mtg) => {
            const items = actionItems.filter((ai) => ai.meetingId === mtg.id);
            return (
              <Card key={mtg.id}>
                <CardHeader className="border-b pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-lg">{mtg.title}</CardTitle>
                    <Badge variant="outline" className="gap-1">
                      <CalendarDays className="size-3.5" />
                      {dayjs(mtg.date).format("DD/MM/YYYY")}
                    </Badge>
                  </div>
                  {mtg.attendees.length > 0 && (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Users className="size-3.5" />
                      Attendees: {mtg.attendees.join(", ")}
                    </p>
                  )}
                </CardHeader>

                <CardContent className="space-y-4 pt-4">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-lg bg-muted/40 p-3 text-xs">
                      <p className="mb-1 font-semibold text-foreground">Agenda</p>
                      <p className="text-muted-foreground">
                        {mtg.agenda || "No agenda recorded."}
                      </p>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-3 text-xs">
                      <p className="mb-1 font-semibold text-foreground">
                        Discussion Notes
                      </p>
                      <p className="text-muted-foreground">
                        {mtg.discussionNotes || "No notes recorded."}
                      </p>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-3 text-xs">
                      <p className="mb-1 font-semibold text-foreground">
                        Decisions
                      </p>
                      <p className="text-muted-foreground">
                        {mtg.decisions || "No decisions recorded."}
                      </p>
                    </div>
                  </div>

                  {/* Meeting Notes */}
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold">
                      Meeting Notes ({items.length})
                    </h4>

                    {items.length > 0 && (
                      <div className="divide-y rounded-lg border">
                        {items.map((item) => (
                          <div
                            key={item.id}
                            className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="space-y-0.5">
                              <p className="text-sm font-medium">
                                {item.description}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {item.ownerId
                                  ? `Owner: ${userMap.get(item.ownerId) ?? "Member"}`
                                  : "No owner assigned"}
                                {item.dueDate &&
                                  ` • Due ${dayjs(item.dueDate).format("DD/MM/YYYY")}`}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              {item.status === "converted" ? (
                                <Link href={`/${department.slug}/tasks`}>
                                  <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-700">
                                    <CheckCircle2 className="size-3" />
                                    Converted → View Tasks
                                  </Badge>
                                </Link>
                              ) : item.status === "pending_approval" ? (
                                userRole === "employee" ? (
                                  <Badge variant="secondary">
                                    Pending Approval
                                  </Badge>
                                ) : (
                                  <Button
                                    size="sm"
                                    onClick={() => openConvertDialog(item)}
                                  >
                                    Approve &amp; Convert
                                  </Button>
                                )
                              ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openConvertDialog(item)}
                                >
                                  <ArrowRightCircle className="size-4" />
                                  Convert to Task
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => handleAddActionItem(mtg.id, e)}
                      className="flex gap-2"
                    >
                      <Input
                        value={newActionDesc[mtg.id] ?? ""}
                        onChange={(e) =>
                          setNewActionDesc((prev) => ({
                            ...prev,
                            [mtg.id]: e.target.value,
                          }))
                        }
                        placeholder="Add a meeting note..."
                      />
                      <Button type="submit" size="sm" variant="secondary">
                        <Plus className="size-4" />
                        Add
                      </Button>
                    </form>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <MeetingFormDialog
        open={meetingDialogOpen}
        onOpenChange={setMeetingDialogOpen}
        departments={[department]}
        employees={employees}
        defaultDepartmentId={department.id}
        onSaved={() => router.refresh()}
      />

      {/* Convert Meeting Note to Task Dialog */}
      <AppDialog
        open={Boolean(convertingItem)}
        onOpenChange={(open) => {
          if (!open) setConvertingItem(null);
        }}
        title="Convert Meeting Note to Task"
      >
        <form onSubmit={handleConvertSubmit} className="mt-4 space-y-4">
          <div className="rounded-md border bg-muted/40 p-3 text-sm font-medium">
            {convertingItem?.description}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="conv-task-type">Task Type</Label>
              <AppSelect
                id="conv-task-type"
                value={convTaskType}
                onValueChange={(val) => {
                  const nextType = val as "normal" | "category";
                  setConvTaskType(nextType);
                  if (nextType === "category" && !convCategoryId) {
                    setConvCategoryId(departmentCategories[0]?.id ?? "");
                  }
                }}
                options={[
                  { value: "normal", label: "Normal Task" },
                  { value: "category", label: "Category Task" },
                ]}
              />
            </div>

            <div>
              <Label htmlFor="conv-due">Due Date</Label>
              <DatePicker
                id="conv-due"
                value={convDueDate}
                onChange={setConvDueDate}
              />
            </div>
          </div>

          {convTaskType === "category" && (
            <div>
              <Label htmlFor="conv-cat">
                Category ({department.name})
              </Label>
              <AppSelect
                id="conv-cat"
                value={convCategoryId}
                onValueChange={setConvCategoryId}
                options={departmentCategories.map((c) => ({
                  value: c.id,
                  label: c.name,
                }))}
                placeholder={
                  departmentCategories.length === 0
                    ? "No categories in this department"
                    : "Select category"
                }
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="conv-status">Status</Label>
              <AppSelect
                id="conv-status"
                value={convStatus}
                onValueChange={(val) => setConvStatus(val as TaskStatus)}
                options={[
                  { value: "pending", label: "Pending" },
                  { value: "in_progress", label: "In Progress" },
                  { value: "on_hold", label: "On Hold" },
                ]}
              />
            </div>
            <div>
              <Label htmlFor="conv-prio">Priority</Label>
              <AppSelect
                id="conv-prio"
                value={convPriority}
                onValueChange={(val) => setConvPriority(val as TaskPriority)}
                options={[
                  { value: "low", label: "Low" },
                  { value: "medium", label: "Medium" },
                  { value: "high", label: "High" },
                  { value: "urgent", label: "Urgent" },
                ]}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="conv-responsible">Responsible Person(s)</Label>
            <AppMultiSelect
              id="conv-responsible"
              side="top"
              values={convResponsiblePersons}
              onValuesChange={setConvResponsiblePersons}
              options={employeeOptions}
              placeholder="Select responsible person(s)..."
              searchPlaceholder="Search employees..."
              emptyText="No employees added in Settings yet"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConvertingItem(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Convert to Task</Button>
          </DialogFooter>
        </form>
      </AppDialog>
    </div>
  );
}
