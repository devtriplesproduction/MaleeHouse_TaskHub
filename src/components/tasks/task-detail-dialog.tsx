"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import {
  Calendar,
  CalendarClock,
  Download,
  Eye,
  Paperclip,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { toast } from "sonner";

import { updateTaskAction } from "@/actions/task-actions";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/tasks/task-badges";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AppSelect } from "@/components/ui/select";
import { parseResponsiblePersons } from "@/lib/utils/task-helpers";
import type {
  Attachment,
  Meeting,
  SafeUser,
  Subtask,
  TaskHistory,
  TaskNote,
  TaskStatus,
  TaskWithComputed,
} from "@/types/domain";

interface TaskDetailDialogProps {
  task: TaskWithComputed | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  departmentSlug: string;
  categoryName: string;
  assigneeName?: string;
  subtasks: Subtask[];
  notes: TaskNote[];
  history: TaskHistory[];
  meetings: Meeting[];
  users: SafeUser[];
}

export function TaskDetailDialog({
  task,
  open,
  onOpenChange,
  departmentSlug,
  categoryName,
  meetings,
}: TaskDetailDialogProps) {
  const router = useRouter();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [attachments, setAttachments] = React.useState<Attachment[]>([]);
  const [loadingAttachments, setLoadingAttachments] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [deletingAttId, setDeletingAttId] = React.useState<string | null>(null);
  const [previewAtt, setPreviewAtt] = React.useState<Attachment | null>(null);

  const taskId = task?.id ?? "";

  React.useEffect(() => {
    if (!open || !taskId) return;
    let cancelled = false;
    const loadAttachments = async () => {
      setLoadingAttachments(true);
      try {
        const res = await fetch(
          `/api/attachments?taskId=${encodeURIComponent(taskId)}`
        );
        if (!res.ok) return;
        const json = (await res.json()) as { attachments?: Attachment[] };
        if (!cancelled && Array.isArray(json.attachments)) {
          setAttachments(json.attachments);
        }
      } finally {
        if (!cancelled) setLoadingAttachments(false);
      }
    };
    void loadAttachments();
    return () => {
      cancelled = true;
    };
  }, [open, taskId]);

  if (!task) return null;

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("taskId", task.id);

      const res = await fetch("/api/attachments", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        ok?: boolean;
        attachment?: Attachment;
        error?: string;
      };

      if (!res.ok || !json.attachment) {
        toast.error("Upload failed", { description: json.error });
        return;
      }

      setAttachments((prev) => [json.attachment!, ...prev]);
      toast.success(`Uploaded "${file.name}"`);
      router.refresh();
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteAttachment = async (att: Attachment) => {
    setDeletingAttId(att.id);
    try {
      const res = await fetch(
        `/api/attachments?id=${encodeURIComponent(att.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        toast.error("Could not remove attachment");
        return;
      }
      setAttachments((prev) => prev.filter((a) => a.id !== att.id));
      toast.success(`Removed "${att.fileName}"`);
      router.refresh();
    } finally {
      setDeletingAttId(null);
    }
  };

  const linkedMeeting = task.meetingId
    ? meetings.find((m) => m.id === task.meetingId)
    : undefined;

  const handleStatusChange = async (status: TaskStatus) => {
    const res = await updateTaskAction({ id: task.id, status });
    if (res.ok) {
      toast.success("Status updated");
      router.refresh();
    } else {
      toast.error(res.error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-6">
            <TaskStatusBadge status={task.displayStatus} />
            <TaskPriorityBadge priority={task.priority} />
            <span className="rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              {categoryName}
            </span>
            {task.projectName && (
              <span className="rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                Project: {task.projectName}
              </span>
            )}
          </div>
          <div className="pt-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Task
            </p>
            <DialogTitle
              className={`mt-0.5 text-xl ${
                task.status === "completed"
                  ? "text-muted-foreground line-through"
                  : ""
              }`}
            >
              {task.title}
            </DialogTitle>
          </div>
        </DialogHeader>

        <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/30 p-3.5 text-xs sm:grid-cols-2">
          <div className="flex items-start gap-2.5 rounded-lg bg-background/60 p-2.5">
            <User className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <p className="text-[11px] text-muted-foreground">
                Responsible Person(s)
              </p>
              {(() => {
                const persons = parseResponsiblePersons(task.responsiblePerson);
                if (persons.length === 0) {
                  return (
                    <p className="mt-0.5 text-sm font-semibold text-foreground">
                      Not specified
                    </p>
                  );
                }
                return (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {persons.map((person) => (
                      <span
                        key={person}
                        className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary"
                      >
                        {person}
                      </span>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg bg-background/60 p-2.5">
            <div>
              <p className="text-[11px] text-muted-foreground">Status</p>
              <p className="mt-0.5 text-xs font-medium text-foreground">
                Quick update
              </p>
            </div>
            <AppSelect
              aria-label="Quick status"
              value={task.status}
              onValueChange={(val) => handleStatusChange(val as TaskStatus)}
              className="h-8 w-36 px-2.5 text-xs"
              options={[
                { value: "pending", label: "Pending" },
                { value: "in_progress", label: "In Progress" },
                { value: "completed", label: "Completed" },
                { value: "on_hold", label: "On Hold" },
              ]}
            />
          </div>

          <div className="flex items-start gap-2.5 rounded-lg bg-background/60 p-2.5">
            <Calendar className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <p className="text-[11px] text-muted-foreground">Due Date</p>
              <p className="mt-0.5 text-sm font-semibold text-foreground">
                {task.dueDate
                  ? dayjs(task.dueDate).format("DD/MM/YYYY")
                  : "Not set"}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg bg-background/60 p-2.5">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <p className="text-[11px] text-muted-foreground">
                Follow-up Date
              </p>
              <p className="mt-0.5 text-sm font-semibold text-foreground">
                {task.followUpDate
                  ? dayjs(task.followUpDate).format("DD/MM/YYYY")
                  : "Not set"}
              </p>
            </div>
          </div>
        </div>

        {linkedMeeting && (
          <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2 text-xs dark:border-blue-900 dark:bg-blue-950/40">
            Origin Meeting:{" "}
            <Link
              href={`/${departmentSlug}/meetings`}
              className="font-semibold text-primary underline"
            >
              {linkedMeeting.title} ({linkedMeeting.date})
            </Link>
          </div>
        )}

        {/* Attachments */}
        <div className="mt-4 space-y-2.5 rounded-xl border border-border bg-muted/20 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Paperclip className="size-3.5 text-muted-foreground" />
              <span>Attachments ({attachments.length})</span>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => void handleUpload(e)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="h-7 gap-1.5 px-2.5 text-xs"
              >
                <Upload className="size-3" />
                <span>{uploading ? "Uploading..." : "Upload File"}</span>
              </Button>
            </div>
          </div>

          {loadingAttachments ? (
            <p className="text-xs text-muted-foreground">
              Loading attachments...
            </p>
          ) : attachments.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No supporting documents attached yet (max 10 MB).
            </p>
          ) : (
            <div className="divide-y divide-border/70 rounded-lg border border-border/70 bg-background/70">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground">
                      {att.fileName}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatBytes(att.sizeBytes)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPreviewAtt(att)}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                      title="View"
                      aria-label={`View ${att.fileName}`}
                    >
                      <Eye className="size-3.5" />
                    </button>
                    <a
                      href={`/api/attachments?id=${encodeURIComponent(att.id)}`}
                      className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                      title="Download"
                      aria-label={`Download ${att.fileName}`}
                    >
                      <Download className="size-3.5" />
                    </a>
                    <button
                      type="button"
                      disabled={deletingAttId === att.id}
                      onClick={() => void handleDeleteAttachment(att)}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                      title="Remove attachment"
                      aria-label={`Remove ${att.fileName}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>

      <Dialog
        open={Boolean(previewAtt)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setPreviewAtt(null);
        }}
      >
        <DialogContent className="flex h-[94vh] max-h-[94vh] w-[92vw] max-w-5xl flex-col gap-3 overflow-hidden p-4 sm:p-5">
          {previewAtt && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3 pr-8">
                <DialogTitle className="truncate text-base font-semibold">
                  {previewAtt.fileName}
                </DialogTitle>
                <div className="flex items-center gap-2">
                  <a
                    href={`/api/attachments?id=${encodeURIComponent(previewAtt.id)}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-input bg-background px-3 text-xs font-medium hover:bg-accent"
                  >
                    <Download className="size-3.5" />
                    <span>Download</span>
                  </a>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setPreviewAtt(null)}
                  >
                    Close
                  </Button>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-border bg-muted/20">
                {previewAtt.mimeType.startsWith("image/") ? (
                  <div className="flex h-full w-full items-center justify-center overflow-auto p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/attachments?id=${encodeURIComponent(previewAtt.id)}&inline=1`}
                      alt={previewAtt.fileName}
                      className="max-h-full max-w-full rounded-md object-contain"
                    />
                  </div>
                ) : (
                  <iframe
                    src={`/api/attachments?id=${encodeURIComponent(previewAtt.id)}&inline=1${
                      previewAtt.mimeType === "application/pdf" ||
                      previewAtt.fileName.toLowerCase().endsWith(".pdf")
                        ? "#navpanes=0&view=FitH"
                        : ""
                    }`}
                    title={previewAtt.fileName}
                    className="h-full w-full bg-background"
                  />
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}
