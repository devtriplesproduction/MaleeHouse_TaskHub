"use client";

import * as React from "react";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { UpdaterStatusPayload } from "@/types/electron-updater";

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "0 MB";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatError(raw?: string): string {
  if (!raw) return "Unable to download update. Please check your connection.";
  if (
    raw.includes("ERR_INTERNET_DISCONNECTED") ||
    raw.includes("ENOTFOUND") ||
    raw.includes("ETIMEDOUT")
  ) {
    return "Could not connect to GitHub. Please check your internet connection and retry.";
  }
  if (raw.includes("ERR_HTTP2_PROTOCOL_ERROR")) {
    return "Download connection to GitHub was interrupted (HTTP/2 error). Please click Retry Update.";
  }
  if (raw.includes("ERR_CONTENT_LENGTH_MISMATCH")) {
    return "Download was interrupted before completing. Please click Retry Update or Download manually.";
  }
  const firstLine = raw.split(/\r?\n/)[0] ?? raw;
  return firstLine.length > 160 ? `${firstLine.slice(0, 160)}...` : firstLine;
}

interface CompulsoryUpdateDialogProps {
  updaterState: UpdaterStatusPayload;
  currentVersion: string;
}

export function CompulsoryUpdateDialog({
  updaterState,
  currentVersion,
}: CompulsoryUpdateDialogProps) {
  const [hadUpdatePrompt, setHadUpdatePrompt] = React.useState(false);
  const [isStartingDownload, setIsStartingDownload] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const [dismissed, setDismissed] = React.useState(false);

  React.useEffect(() => {
    if (
      updaterState.status === "available" ||
      updaterState.status === "downloading" ||
      updaterState.status === "downloaded"
    ) {
      setHadUpdatePrompt(true);
    }
    if (
      updaterState.status === "downloading" ||
      updaterState.status === "downloaded" ||
      updaterState.status === "error"
    ) {
      setIsStartingDownload(false);
    }
    if (updaterState.status === "downloading" || updaterState.status === "downloaded") {
      setLocalError(null);
    }
  }, [updaterState.status]);

  const isOpen =
    !dismissed &&
    (updaterState.status === "available" ||
      updaterState.status === "downloading" ||
      updaterState.status === "downloaded" ||
      (hadUpdatePrompt && updaterState.status === "error"));

  if (!isOpen) return null;

  const progress = Math.min(100, Math.max(0, updaterState.progress ?? 0));

  const handleDownload = async () => {
    const bridge = window.electronUpdater;
    if (!bridge || isStartingDownload) return;
    setIsStartingDownload(true);
    setLocalError(null);
    try {
      const res = await bridge.downloadUpdate();
      if (res && !res.ok) {
        setLocalError(res.error ?? "Unable to start update download.");
      }
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Unable to start update download."
      );
    } finally {
      setIsStartingDownload(false);
    }
  };

  const handleInstall = async () => {
    const bridge = window.electronUpdater;
    if (!bridge) return;
    await bridge.installUpdate();
  };

  return (
    <BaseDialog.Root open={isOpen} onOpenChange={() => {}} disablePointerDismissal>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm" />
        <BaseDialog.Popup
          className="glass-popover fixed left-1/2 top-1/2 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border p-6 shadow-2xl outline-none"
        >
          <div className="flex flex-col items-center space-y-4 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              {updaterState.status === "downloaded" ? (
                <CheckCircle2 className="size-6 text-emerald-600 dark:text-emerald-400" />
              ) : updaterState.status === "error" ? (
                <AlertCircle className="size-6 text-destructive" />
              ) : (
                <ShieldAlert className="size-6" />
              )}
            </div>

            <div className="space-y-1.5">
              <BaseDialog.Title className="text-lg font-semibold tracking-tight">
                {updaterState.status === "downloaded"
                  ? "Update Ready to Install"
                  : "Software Update Required"}
              </BaseDialog.Title>
              <BaseDialog.Description className="text-xs text-muted-foreground">
                {updaterState.status === "downloaded"
                  ? `Version v${updaterState.version ?? ""} has finished downloading. Restart now to apply the update.`
                  : `A new version${updaterState.version ? ` (v${updaterState.version})` : ""} is available${currentVersion ? ` (current: v${currentVersion})` : ""}. Please update the software to continue using MaleeHouse TaskHub.`}
              </BaseDialog.Description>
            </div>

            {updaterState.status === "downloading" && (
              <div className="w-full space-y-2 rounded-lg border border-border/60 bg-muted/20 p-3.5 text-left">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="size-3.5 animate-spin text-primary" />
                    Downloading update...
                  </span>
                  <span>
                    {progress}%
                    {updaterState.total
                      ? ` (${formatBytes(updaterState.transferred)} / ${formatBytes(updaterState.total)})`
                      : ""}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-primary transition-all duration-200"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {(updaterState.status === "error" || localError) && (
              <div className="flex w-full items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-left text-xs text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  {formatError(localError ?? updaterState.error)}
                </span>
              </div>
            )}

            <div className="flex w-full justify-center pt-1">
              {(updaterState.status === "available" ||
                updaterState.status === "error") && (
                <Button
                  type="button"
                  className="w-full"
                  disabled={isStartingDownload}
                  onClick={() => void handleDownload()}
                >
                  {isStartingDownload ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Starting Download...
                    </>
                  ) : (
                    <>
                      <Download className="size-4" />
                      {updaterState.status === "error" || localError
                        ? "Retry Update"
                        : "Update Software"}
                    </>
                  )}
                </Button>
              )}

              {updaterState.status === "downloading" && (
                <Button type="button" className="w-full" disabled>
                  <Loader2 className="size-4 animate-spin" />
                  Downloading Update ({progress}%)...
                </Button>
              )}

              {updaterState.status === "downloaded" && (
                <Button
                  type="button"
                  className="w-full"
                  onClick={() => void handleInstall()}
                >
                  <RotateCcw className="size-4" />
                  Restart &amp; Install
                </Button>
              )}
            </div>

            {updaterState.status !== "downloading" && (
              <div className="flex w-full items-center justify-between gap-2 text-xs">
                <a
                  href="https://github.com/devtriplesproduction/MaleeHouse_TaskHub/releases/latest"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:underline"
                >
                  Download manually
                </a>
                <button
                  type="button"
                  onClick={() => setDismissed(true)}
                  className="text-muted-foreground hover:text-foreground hover:underline"
                >
                  Remind me later
                </button>
              </div>
            )}

            <p className="text-[11px] text-muted-foreground">
              Your local tasks, leads, meetings, and files are preserved
              automatically.
            </p>
          </div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
