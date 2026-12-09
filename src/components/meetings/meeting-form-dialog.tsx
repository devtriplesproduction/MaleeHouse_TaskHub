"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import dayjs from "dayjs";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { createMeetingAction } from "@/actions/meeting-actions";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { AppDialog, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Department } from "@/types/domain";

const meetingFormSchema = z.object({
  departmentId: z.string().min(1, "Department is required."),
  title: z.string().trim().min(2, "Meeting title is required.").max(180),
  date: z.string().min(1, "Meeting date is required."),
  attendeesText: z.string().optional(),
  agenda: z.string().trim().max(2000).optional(),
  discussionNotes: z.string().trim().max(4000).optional(),
  decisions: z.string().trim().max(2000).optional(),
});

type MeetingFormValues = z.infer<typeof meetingFormSchema>;

interface MeetingFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  departments: Department[];
  defaultDepartmentId?: string;
  onSaved?: () => void;
}

export function MeetingFormDialog({
  open,
  onOpenChange,
  departments,
  defaultDepartmentId,
  onSaved,
}: MeetingFormDialogProps) {
  const initialDeptId = defaultDepartmentId ?? departments[0]?.id ?? "";

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<MeetingFormValues>({
    resolver: zodResolver(meetingFormSchema),
    defaultValues: {
      departmentId: initialDeptId,
      title: "",
      date: dayjs().format("YYYY-MM-DD"),
      attendeesText: "",
      agenda: "",
      discussionNotes: "",
      decisions: "",
    },
  });

  const selectedDeptId = useWatch({ control, name: "departmentId" });
  const meetingDate = useWatch({ control, name: "date" });

  React.useEffect(() => {
    if (open) {
      reset({
        departmentId: initialDeptId,
        title: "",
        date: dayjs().format("YYYY-MM-DD"),
        attendeesText: "",
        agenda: "",
        discussionNotes: "",
        decisions: "",
      });
    }
  }, [open, initialDeptId, reset]);

  const onSubmit = async (values: MeetingFormValues) => {
    const attendees = (values.attendeesText ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await createMeetingAction({
      departmentId: values.departmentId,
      title: values.title,
      date: values.date,
      attendees,
      agenda: values.agenda ?? "",
      discussionNotes: values.discussionNotes ?? "",
      decisions: values.decisions ?? "",
    });

    if (!res.ok) {
      toast.error("Failed to create meeting", { description: res.error });
      return;
    }

    toast.success("Meeting recorded");
    onOpenChange(false);
    onSaved?.();
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Record Meeting"
      maxWidthClassName="max-w-xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="mtg-dept">Department</Label>
            {departments.length <= 1 ? (
              <>
                <input type="hidden" {...register("departmentId")} />
                <Input
                  id="mtg-dept"
                  readOnly
                  disabled
                  tabIndex={-1}
                  value={
                    departments.find((d) => d.id === selectedDeptId)?.name ??
                    departments[0]?.name ??
                    ""
                  }
                  className="bg-muted/60 text-muted-foreground cursor-not-allowed select-none"
                />
              </>
            ) : (
              <AppSelect
                id="mtg-dept"
                value={selectedDeptId}
                onValueChange={(val) =>
                  setValue("departmentId", val, { shouldValidate: true })
                }
                options={departments.map((d) => ({
                  value: d.id,
                  label: d.name,
                }))}
              />
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mtg-date">Meeting Date</Label>
            <DatePicker
              id="mtg-date"
              value={meetingDate}
              clearable={false}
              onChange={(val) =>
                setValue("date", val, { shouldValidate: true })
              }
            />
            {errors.date && (
              <p className="text-xs text-destructive">{errors.date.message}</p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mtg-title">Meeting Title</Label>
          <Input
            id="mtg-title"
            placeholder="e.g., Weekly Project Review"
            {...register("title")}
          />
          {errors.title && (
            <p className="text-xs text-destructive">{errors.title.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mtg-attendees">Attendees (comma-separated)</Label>
          <Input
            id="mtg-attendees"
            placeholder="Arjun Mehta, Priya Nair, Vikram Joshi"
            {...register("attendeesText")}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mtg-agenda">Agenda</Label>
          <Textarea
            id="mtg-agenda"
            placeholder="Key topics to cover..."
            {...register("agenda")}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mtg-notes">Discussion Notes</Label>
          <Textarea
            id="mtg-notes"
            placeholder="Summary of points discussed..."
            {...register("discussionNotes")}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mtg-decisions">Decisions</Label>
          <Textarea
            id="mtg-decisions"
            placeholder="Agreed outcomes and next steps..."
            {...register("decisions")}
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
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save Meeting"}
          </Button>
        </DialogFooter>
      </form>
    </AppDialog>
  );
}
