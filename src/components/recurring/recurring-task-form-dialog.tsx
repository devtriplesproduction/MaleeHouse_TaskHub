"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import {
  createRecurringTaskAction,
  updateRecurringTaskAction,
} from "@/actions/recurring-actions";
import { Button } from "@/components/ui/button";
import { AppDialog, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppMultiSelect } from "@/components/ui/multi-select";
import { AppSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  formatResponsiblePersons,
  parseResponsiblePersons,
} from "@/lib/utils/task-helpers";
import { recurringTaskCreateSchema } from "@/lib/validations/schemas";
import type {
  Department,
  Employee,
  RecurrenceFrequency,
  RecurringTaskWithComputed,
  SafeUser,
  TaskPriority,
  TaskStatus,
} from "@/types/domain";

type RecurringFormValues = z.input<typeof recurringTaskCreateSchema>;

interface RecurringTaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  departments: Department[];
  users?: SafeUser[];
  employees?: Employee[];
  canAssign?: boolean;
  defaultFrequency?: RecurrenceFrequency;
  editingTask?: RecurringTaskWithComputed | null;
  onSaved?: () => void;
}

const FREQUENCY_OPTIONS = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

const PRIORITY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
  { value: "on_hold", label: "On Hold" },
];

export function RecurringTaskFormDialog({
  open,
  onOpenChange,
  departments,
  users = [],
  employees = [],
  canAssign = false,
  defaultFrequency = "daily",
  editingTask,
  onSaved,
}: RecurringTaskFormDialogProps) {
  const defaultDeptId = departments[0]?.id ?? "";

  const form = useForm<RecurringFormValues>({
    resolver: zodResolver(recurringTaskCreateSchema),
    defaultValues: {
      departmentId: defaultDeptId,
      title: "",
      description: "",
      frequency: defaultFrequency,
      priority: "medium",
      status: "pending",
      responsiblePerson: "",
      assigneeId: null,
    },
  });

  React.useEffect(() => {
    if (!open) return;
    if (editingTask) {
      form.reset({
        departmentId: editingTask.departmentId,
        title: editingTask.title,
        description: editingTask.description ?? "",
        frequency: editingTask.frequency,
        priority: editingTask.priority,
        status: editingTask.effectiveStatus,
        responsiblePerson: editingTask.responsiblePerson ?? "",
        assigneeId: editingTask.assigneeId ?? null,
      });
    } else {
      form.reset({
        departmentId: defaultDeptId,
        title: "",
        description: "",
        frequency: defaultFrequency,
        priority: "medium",
        status: "pending",
        responsiblePerson: "",
        assigneeId: null,
      });
    }
  }, [open, editingTask, defaultDeptId, defaultFrequency, form]);

  const departmentId = useWatch({ control: form.control, name: "departmentId" });
  const frequency = useWatch({ control: form.control, name: "frequency" });
  const priority = useWatch({ control: form.control, name: "priority" });
  const status = useWatch({ control: form.control, name: "status" });
  const responsiblePerson = useWatch({
    control: form.control,
    name: "responsiblePerson",
  });
  const assigneeId = useWatch({ control: form.control, name: "assigneeId" });

  const selectedResponsiblePersons = React.useMemo(
    () => parseResponsiblePersons(responsiblePerson),
    [responsiblePerson]
  );

  const responsiblePersonOptions = React.useMemo(() => {
    const opts = employees.map((e) => ({
      value: e.name,
      label: e.designation ? `${e.name} (${e.designation})` : e.name,
    }));
    for (const current of selectedResponsiblePersons) {
      if (
        !employees.some((e) => e.name.toLowerCase() === current.toLowerCase())
      ) {
        opts.push({ value: current, label: current });
      }
    }
    return opts;
  }, [employees, selectedResponsiblePersons]);

  const onSubmit = async (values: RecurringFormValues) => {
    const res = editingTask
      ? await updateRecurringTaskAction({ ...values, id: editingTask.id })
      : await createRecurringTaskAction(values);

    if (!res.ok) {
      toast.error("Failed to save recurring task", { description: res.error });
      return;
    }

    toast.success(
      editingTask ? "Recurring task updated" : "Recurring task created"
    );
    onOpenChange(false);
    onSaved?.();
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editingTask ? "Edit Recurring Task" : "New Recurring Task"}
      maxWidthClassName="max-w-lg"
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="mt-4 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="rec-title">Task Title</Label>
          <Input
            id="rec-title"
            placeholder="e.g. Daily morning standup checklist"
            {...form.register("title")}
          />
          {form.formState.errors.title && (
            <p className="text-xs text-destructive">
              {form.formState.errors.title.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Frequency</Label>
            <AppSelect
              value={frequency}
              onValueChange={(val) =>
                form.setValue("frequency", val as RecurrenceFrequency)
              }
              options={FREQUENCY_OPTIONS}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Department</Label>
            <AppSelect
              value={departmentId}
              onValueChange={(val) => form.setValue("departmentId", val)}
              options={departments.map((d) => ({
                value: d.id,
                label: d.name,
              }))}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Priority</Label>
            <AppSelect
              value={priority}
              onValueChange={(val) =>
                form.setValue("priority", val as TaskPriority)
              }
              options={PRIORITY_OPTIONS}
            />
          </div>

          {editingTask && (
            <div className="space-y-1.5">
              <Label>Current Period Status</Label>
              <AppSelect
                value={status ?? "pending"}
                onValueChange={(val) =>
                  form.setValue("status", val as TaskStatus)
                }
                options={STATUS_OPTIONS}
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Responsible Person(s)</Label>
            {employees.length > 0 ? (
              <AppMultiSelect
                values={selectedResponsiblePersons}
                onValuesChange={(vals) =>
                  form.setValue(
                    "responsiblePerson",
                    formatResponsiblePersons(vals),
                    { shouldValidate: true }
                  )
                }
                options={responsiblePersonOptions}
                placeholder="Select responsible person(s)..."
                searchPlaceholder="Search employees..."
              />
            ) : (
              <Input
                placeholder="Person name(s), comma-separated"
                {...form.register("responsiblePerson")}
              />
            )}
          </div>

          {canAssign && users.length > 0 && (
            <div className="space-y-1.5">
              <Label>Assign to User</Label>
              <AppSelect
                value={assigneeId || "__self__"}
                onValueChange={(val) =>
                  form.setValue("assigneeId", val === "__self__" ? null : val)
                }
                options={[
                  { value: "__self__", label: "Current User" },
                  ...users.map((u) => ({
                    value: u.id,
                    label: u.name,
                  })),
                ]}
              />
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="rec-desc">Description / Notes</Label>
          <Textarea
            id="rec-desc"
            rows={3}
            placeholder="Optional instructions or checklist details..."
            {...form.register("description")}
          />
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting
              ? "Saving..."
              : editingTask
                ? "Save Changes"
                : "Create Recurring Task"}
          </Button>
        </DialogFooter>
      </form>
    </AppDialog>
  );
}
