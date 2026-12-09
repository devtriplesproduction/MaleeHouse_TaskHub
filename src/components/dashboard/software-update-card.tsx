"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { UpdaterStatusPayload } from "@/types/electron-updater";

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "0 MB";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatUpdaterError(raw?: string): string {
  if (!raw) return "Unable to check for updates.";
  if (raw.includes("404") || raw.includes("No published versions")) {
    return "No update release found on GitHub yet. Publish a release first, or try again later.";
  }
  if (
    raw.includes("ERR_INTERNET_DISCONNECTED") ||
    raw.includes("ENOTFOUND") ||
    raw.includes("ETIMEDOUT")
  ) {
    return "Could not connect to GitHub. Please check your internet connection.";
  }
  if (raw.includes("ERR_HTTP2_PROTOCOL_ERROR")) {
    return "Download connection to GitHub was interrupted (HTTP/2 error). Please try again.";
  }
  if (raw.includes("ERR_CONTENT_LENGTH_MISMATCH")) {
    return "Download was interrupted before completing. Please click Check for Updates and try again.";
  }
  // Strip verbose HTTP response headers/cookies if present
  const withoutHeaders = raw.split(/\s*Headers:\s*\{/i)[0] ?? raw;
  const firstLine = (withoutHeaders.split(/\r?\n/)[0] ?? withoutHeaders).trim();
  if (!firstLine) return "Unable to check for updates.";
  return firstLine.length > 180 ? `${firstLine.slice(0, 180)}...` : firstLine;
}

// Software update card for checking, downloading, and installing desktop releases
export function SoftwareUpdateCard() {
  const [isDesktop, setIsDesktop] = React.useState(false);
  const [currentVersion, setCurrentVersion] = React.useState<string>("");
  const [updaterState, setUpdaterState] = React.useState<UpdaterStatusPayload>({
    status: "idle",
  });

  React.useEffect(() => {
    const bridge = window.electronUpdater;
    if (!bridge?.isDesktopApp) {
      setIsDesktop(false);
      return;
    }

    setIsDesktop(true);
    bridge.getAppVersion().then(setCurrentVersion).catch(() => {});
    bridge.getStatus().then((s) => {
      if (s && s.status) setUpdaterState(s);
    }).catch(() => {});

    const unsubscribe = bridge.onStatus((payload) => {
      setUpdaterState(payload);
      if (payload.status === "not-available") {
        toast.success("Software is up to date.");
      } else if (payload.status === "downloaded") {
        toast.success(
          `Update v${payload.version ?? ""} downloaded. Ready to install.`
        );
      } else if (payload.status === "error" && payload.error) {
        toast.error("Update check failed", {
          description: formatUpdaterError(payload.error),
        });
      }
    });

    return unsubscribe;
  }, []);

  const handleCheck = async () => {
    const bridge = window.electronUpdater;
    if (!bridge) return;
    setUpdaterState({ status: "checking" });
    await bridge.checkForUpdates();
  };

  const handleDownload = async () => {
    const bridge = window.electronUpdater;
    if (!bridge) return;
    setUpdaterState((prev) => ({
      ...prev,
      status: "downloading",
      progress: 0,
    }));
    await bridge.downloadUpdate();
  };

  const handleInstall = async () => {
    const bridge = window.electronUpdater;
    if (!bridge) return;
    await bridge.installUpdate();
  };

  const progress = Math.min(100, Math.max(0, updaterState.progress ?? 0));

  return (
    <Card className="border-border/70">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Download className="size-4 text-primary" />
            Software Updates
          </CardTitle>
          {isDesktop && currentVersion ? (
            <Badge variant="secondary" className="text-xs">
              Current Version: v{currentVersion}
            </Badge>
          ) : (
            <Badge variant="outline" className="text-xs">
              Web / Dev Mode
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Keep MaleeHouse TaskHub up to date with the latest improvements and
          fixes. All your local tasks, leads, meetings, and uploaded files are
          stored separately and preserved during updates.
        </p>

        {!isDesktop ? (
          <div className="rounded-lg border border-border/60 bg-muted/30 px-3.5 py-2.5 text-xs text-muted-foreground">
            One-click software updates are active in the installed Windows
            Desktop (.exe) application.
          </div>
        ) : (
          <div className="space-y-3">
            {updaterState.status === "available" && (
              <div className="flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-foreground">
                    New update available: v{updaterState.version}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Click &ldquo;Update Software&rdquo; to download the latest
                    version.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleDownload()}
                >
                  <Download className="size-4" />
                  Update Software
                </Button>
              </div>
            )}

            {updaterState.status === "downloading" && (
              <div className="space-y-2 rounded-lg border border-border/60 bg-muted/20 p-3.5">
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

            {updaterState.status === "downloaded" && (
              <div className="flex flex-col gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-foreground">
                      Update v{updaterState.version} is ready to install
                    </p>
                    <p className="text-xs text-muted-foreground">
                      The app will restart briefly to apply the update.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleInstall()}
                >
                  <RotateCcw className="size-4" />
                  Restart &amp; Install
                </Button>
              </div>
            )}

            {updaterState.status === "not-available" && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>
                  You are running the latest version (v{currentVersion}).
                </span>
              </div>
            )}

            {updaterState.status === "error" && (
              <div className="flex max-w-full items-start gap-2 overflow-hidden rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  {formatUpdaterError(updaterState.error)}
                </span>
              </div>
            )}

            {(updaterState.status === "idle" ||
              updaterState.status === "checking" ||
              updaterState.status === "not-available" ||
              updaterState.status === "error") && (
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={updaterState.status === "checking"}
                  onClick={() => void handleCheck()}
                >
                  {updaterState.status === "checking" ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Checking for Updates...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="size-4" />
                      Check for Updates
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
