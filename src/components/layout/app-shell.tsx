"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock,
  Handshake,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Play,
  Repeat,
  Settings,
  Sun,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { toast } from "sonner";

import { logoutAction } from "@/actions/auth-actions";
import { updateTaskAction } from "@/actions/task-actions";
import {
  RecurringTasksPopupDialog,
  type PopupRecurringTask,
} from "@/components/recurring/recurring-tasks-popup";
import { CompulsoryUpdateDialog } from "@/components/dashboard/compulsory-update-dialog";
import type { UpdaterStatusPayload } from "@/types/electron-updater";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SessionPayload } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import type { Department, TaskPriority, TaskStatus } from "@/types/domain";

export interface AlertTaskItem {
  id: string;
  title: string;
  dueDate: string;
  status: TaskStatus;
  priority: TaskPriority;
  departmentId: string;
  departmentName: string;
  departmentSlug: string;
  daysUntilDue: number;
}

interface AppShellProps {
  session: SessionPayload;
  departments: Department[];
  alertTasks: AlertTaskItem[];
  recurringTasks?: PopupRecurringTask[];
  children: React.ReactNode;
}

const DEPT_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  wallet: Wallet,
  users: Users,
  megaphone: Megaphone,
  briefcase: Briefcase,
  lightbulb: Lightbulb,
  handshake: Handshake,
};

const emptySubscribe = () => () => {};

export function AppShell({
  session,
  departments,
  alertTasks,
  recurringTasks = [],
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [alertsOpen, setAlertsOpen] = React.useState(false);
  const [recurringPopupOpen, setRecurringPopupOpen] = React.useState(false);
  const [updatingTaskId, setUpdatingTaskId] = React.useState<string | null>(null);
  const [updaterState, setUpdaterState] = React.useState<UpdaterStatusPayload>({
    status: "idle",
  });
  const [appVersion, setAppVersion] = React.useState("");
  const alertsRef = React.useRef<HTMLDivElement>(null);
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const isDark = mounted && resolvedTheme === "dark";

  const activeRecurringTasks = React.useMemo(
    () => recurringTasks.filter((t) => !t.isPaused && t.isActive !== false),
    [recurringTasks]
  );

  const recurringActionableCount = React.useMemo(
    () =>
      activeRecurringTasks.filter((t) => t.effectiveStatus !== "completed")
        .length,
    [activeRecurringTasks]
  );

  React.useEffect(() => {
    const isPendingFromLogin =
      window.sessionStorage.getItem("maleehouse_recurring_popup_pending") ===
      "1";

    if (activeRecurringTasks.length === 0) {
      if (isPendingFromLogin) {
        window.sessionStorage.removeItem("maleehouse_recurring_popup_pending");
      }
      return;
    }

    const isDismissed =
      window.sessionStorage.getItem("maleehouse_recurring_popup_dismissed") ===
      "1";

    if (
      !isPendingFromLogin &&
      (isDismissed || recurringActionableCount === 0)
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      window.sessionStorage.removeItem("maleehouse_recurring_popup_pending");
      setRecurringPopupOpen(true);
    }, 150);

    return () => window.clearTimeout(timer);
  }, [activeRecurringTasks.length, recurringActionableCount]);

  const handleRecurringPopupChange = (open: boolean) => {
    setRecurringPopupOpen(open);
    if (!open && typeof window !== "undefined") {
      window.sessionStorage.removeItem("maleehouse_recurring_popup_pending");
      window.sessionStorage.setItem("maleehouse_recurring_popup_dismissed", "1");
    }
  };

  React.useEffect(() => {
    if (!alertsOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (alertsRef.current && !alertsRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAlertsOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [alertsOpen]);

  React.useEffect(() => {
    const bridge = window.electronUpdater;
    if (!bridge?.isDesktopApp) return;

    bridge.getAppVersion().then(setAppVersion).catch(() => {});
    bridge.getStatus().then((s) => {
      if (s && s.status) setUpdaterState(s);
    }).catch(() => {});

    const unsubscribe = bridge.onStatus((payload) => {
      setUpdaterState(payload);
    });

    // Check for updates right after login/mount so compulsory update popup appears immediately
    bridge.checkForUpdates().catch(() => {});

    return unsubscribe;
  }, []);

  // Automatically log out after 60 minutes of user inactivity
  React.useEffect(() => {
    const INACTIVITY_TIMEOUT_MS = 60 * 60 * 1000;
    let lastActivityAt = Date.now();
    let loggedOut = false;

    const markActivity = () => {
      const now = Date.now();
      if (now - lastActivityAt > 5000) {
        lastActivityAt = now;
      }
    };

    const checkInactivity = () => {
      if (loggedOut) return;
      if (updaterState.status === "downloading") {
        lastActivityAt = Date.now();
        return;
      }
      if (Date.now() - lastActivityAt >= INACTIVITY_TIMEOUT_MS) {
        loggedOut = true;
        if (typeof window !== "undefined") {
          window.sessionStorage.removeItem("maleehouse_recurring_popup_pending");
          window.sessionStorage.removeItem("maleehouse_recurring_popup_dismissed");
        }
        toast.info("You were logged out due to 60 minutes of inactivity.");
        void logoutAction();
      }
    };

    const events: Array<keyof WindowEventMap> = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
      "click",
    ];

    for (const evt of events) {
      window.addEventListener(evt, markActivity, { passive: true });
    }
    document.addEventListener("visibilitychange", checkInactivity);
    const interval = window.setInterval(checkInactivity, 30 * 1000);

    return () => {
      for (const evt of events) {
        window.removeEventListener(evt, markActivity);
      }
      document.removeEventListener("visibilitychange", checkInactivity);
      window.clearInterval(interval);
    };
  }, [updaterState.status]);

  const overdueCount = alertTasks.filter((t) => t.daysUntilDue < 0).length;
  const nearOverdueCount = alertTasks.length - overdueCount;

  const handleQuickStatus = async (
    task: AlertTaskItem,
    nextStatus: "in_progress" | "completed"
  ) => {
    setUpdatingTaskId(task.id);
    try {
      const res = await updateTaskAction({ id: task.id, status: nextStatus });
      if (!res.ok) {
        toast.error("Could not update task", { description: res.error });
        return;
      }
      toast.success(
        nextStatus === "completed"
          ? `Marked "${task.title}" as completed`
          : `Started "${task.title}"`
      );
      router.refresh();
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const navItems = [
    {
      href: "/dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      active: pathname === "/dashboard",
    },
    {
      href: "/recurring",
      label: "Recurring Tasks",
      icon: Repeat,
      active: pathname.startsWith("/recurring"),
    },
    ...departments.map((dept) => ({
      href: `/${dept.slug}`,
      label: dept.name,
      icon: DEPT_ICON_MAP[dept.icon] ?? Briefcase,
      active: pathname === `/${dept.slug}` || pathname.startsWith(`/${dept.slug}/`),
    })),
    {
      href: "/reports",
      label: "Reports",
      icon: BarChart3,
      active: pathname.startsWith("/reports"),
    },
    {
      href: "/calendar",
      label: "Calendar",
      icon: CalendarDays,
      active: pathname.startsWith("/calendar"),
    },
    ...(session.role === "admin"
      ? [
          {
            href: "/settings",
            label: "Settings",
            icon: Settings,
            active: pathname.startsWith("/settings"),
          },
        ]
      : []),
  ];

  const SidebarContent = (
    <div className="glass-shell flex h-full flex-col justify-between border-r border-border/70 text-sidebar-foreground">
      <div>
        <div className="flex h-16 items-center gap-3 border-b border-border/70 px-5">
          <Image
            src="/logo-icon.png"
            alt="Malee House logo"
            width={40}
            height={40}
            className="size-10 shrink-0 rounded-lg bg-white/95 object-contain p-0.5 shadow-xs"
            priority
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-wide text-foreground">
              MALEE HOUSE
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              Task &amp; Activity Hub
            </p>
          </div>
        </div>

        <nav className="space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm",
                  item.active
                    ? "glass-sidebar-active font-medium"
                    : "glass-sidebar-item font-medium text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="size-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border/70 p-4">
        <div className="glass-card rounded-xl p-3.5 text-center">
          <p className="text-xs font-semibold italic tracking-wide text-foreground">
            Together We Grow
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Business • Innovation • Growth
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="app-ambient-bg flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw]">
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1 text-slate-300 hover:text-white"
            >
              <X className="size-5" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-card px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="shrink-0 lg:hidden"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-4" />
            </Button>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setRecurringPopupOpen(true)}
              aria-label="Recurring tasks"
              title={`Recurring tasks (${recurringActionableCount} pending/active)`}
              className="relative inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-input bg-background transition-colors hover:bg-accent"
            >
              <Repeat className="size-4" />
              {recurringActionableCount > 0 && (
                <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground shadow-xs">
                  {recurringActionableCount > 9 ? "9+" : recurringActionableCount}
                </span>
              )}
            </button>

            <div ref={alertsRef} className="relative">
              <button
                type="button"
                onClick={() => setAlertsOpen((prev) => !prev)}
                aria-expanded={alertsOpen}
                aria-label="Due and overdue actions"
                title={`${overdueCount} overdue, ${nearOverdueCount} due soon`}
                className="relative inline-flex size-9 items-center justify-center rounded-lg border border-input bg-background transition-colors hover:bg-accent"
              >
                <Bell className="size-4" />
                {alertTasks.length > 0 && (
                  <span
                    className={cn(
                      "absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full text-[10px] font-bold text-white shadow-xs",
                      overdueCount > 0 ? "bg-destructive" : "bg-amber-500"
                    )}
                  >
                    {alertTasks.length > 9 ? "9+" : alertTasks.length}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div className="glass-popover absolute right-0 top-11 z-50 w-80 overflow-hidden rounded-xl text-popover-foreground sm:w-96">
                  <div className="flex items-center justify-between border-b border-border px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Clock className="size-4 text-muted-foreground" />
                      <span className="text-sm font-semibold">
                        Due &amp; Overdue Actions
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {overdueCount > 0 && (
                        <Badge
                          variant="secondary"
                          className="bg-red-500/15 px-1.5 py-0 text-[10px] text-red-600 dark:text-red-400"
                        >
                          {overdueCount} overdue
                        </Badge>
                      )}
                      {nearOverdueCount > 0 && (
                        <Badge
                          variant="secondary"
                          className="bg-amber-500/15 px-1.5 py-0 text-[10px] text-amber-600 dark:text-amber-400"
                        >
                          {nearOverdueCount} due soon
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="max-h-80 divide-y divide-border overflow-y-auto">
                    {alertTasks.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                        All caught up! No overdue or upcoming tasks due in the next 3 days.
                      </div>
                    ) : (
                      alertTasks.map((task) => {
                        const isOverdue = task.daysUntilDue < 0;
                        const isBusy = updatingTaskId === task.id;
                        const dueLabel = isOverdue
                          ? `${Math.abs(task.daysUntilDue)}d overdue`
                          : task.daysUntilDue === 0
                            ? "Due today"
                            : task.daysUntilDue === 1
                              ? "Due tomorrow"
                              : `Due in ${task.daysUntilDue}d`;

                        return (
                          <div
                            key={task.id}
                            className="flex items-start justify-between gap-2 px-4 py-3 transition-colors hover:bg-muted/40"
                          >
                            <div className="min-w-0 flex-1">
                              <Link
                                href={`/${task.departmentSlug}/tasks`}
                                onClick={() => setAlertsOpen(false)}
                                className="block truncate text-xs font-semibold hover:underline"
                                title={task.title}
                              >
                                {task.title}
                              </Link>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                                <span className="truncate">{task.departmentName}</span>
                                <span>•</span>
                                <span
                                  className={cn(
                                    "font-medium",
                                    isOverdue
                                      ? "text-destructive"
                                      : "text-amber-600 dark:text-amber-400"
                                  )}
                                >
                                  {dueLabel}
                                </span>
                                {task.dueDate && (
                                  <span className="text-[10px] opacity-75">
                                    ({task.dueDate})
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              {task.status === "pending" && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  disabled={isBusy}
                                  onClick={() => handleQuickStatus(task, "in_progress")}
                                  title="Start task"
                                  aria-label={`Start ${task.title}`}
                                  className="size-7 text-muted-foreground hover:text-foreground"
                                >
                                  <Play className="size-3.5" />
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                disabled={isBusy}
                                onClick={() => handleQuickStatus(task, "completed")}
                                title="Mark complete"
                                aria-label={`Mark ${task.title} complete`}
                                className="size-7 text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-700 dark:text-emerald-400"
                              >
                                <CheckCircle2 className="size-3.5" />
                              </Button>
                              <Link
                                href={`/${task.departmentSlug}/tasks`}
                                onClick={() => setAlertsOpen(false)}
                                title="Open in department tasks"
                                aria-label={`Open ${task.title}`}
                                className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                              >
                                <ArrowUpRight className="size-3.5" />
                              </Link>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2.5 text-xs">
                    <Link
                      href="/calendar"
                      onClick={() => setAlertsOpen(false)}
                      className="font-medium text-muted-foreground hover:text-foreground"
                    >
                      Open Calendar
                    </Link>
                    <Link
                      href="/reports"
                      onClick={() => setAlertsOpen(false)}
                      className="font-semibold text-primary hover:underline"
                    >
                      View all in Reports
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              size="icon"
              className="rounded-lg"
              aria-label="Toggle theme"
              onClick={() => setTheme(isDark ? "light" : "dark")}
            >
              {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>

            <div className="hidden h-5 w-px bg-border sm:block" />

            <div className="hidden h-9 items-center gap-2 rounded-lg border border-input bg-background px-2.5 sm:flex">
              <div className="flex size-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                {session.name
                  .split(" ")
                  .map((p) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <span className="text-xs font-semibold">{session.name}</span>
              <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                {session.role.replace("_", " ")}
              </Badge>
            </div>

            <form action={logoutAction}>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                className="h-9 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                title="Log out"
                aria-label="Log out"
              >
                <LogOut className="size-4" />
                <span className="hidden md:inline">Log out</span>
              </Button>
            </form>
          </div>
        </header>

        <main className="app-ambient-bg flex-1 animate-in fade-in slide-in-from-bottom-1 duration-200 px-4 py-6 sm:px-6">
          {children}
        </main>

        <footer className="px-4 pb-6 sm:px-6">
          <div className="glass-card flex items-center justify-center gap-2 rounded-xl py-3 text-center text-xs font-semibold text-muted-foreground">
            <span>We Build Trust With Quality &amp; Service</span>
          </div>
        </footer>
      </div>

      <RecurringTasksPopupDialog
        open={recurringPopupOpen}
        onOpenChange={handleRecurringPopupChange}
        tasks={activeRecurringTasks}
      />
      <CompulsoryUpdateDialog
        updaterState={updaterState}
        currentVersion={appVersion}
      />
    </div>
  );
}
