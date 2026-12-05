"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Check,
  KeyRound,
  Pencil,
  Plus,
  Save,
  Settings,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { updateCredentialsAction } from "@/actions/auth-actions";
import {
  toggleCompanyAction,
  toggleEmployeeAction,
  upsertCompanyAction,
  upsertEmployeeAction,
} from "@/actions/settings-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { SoftwareUpdateCard } from "@/components/dashboard/software-update-card";
import type {
  AppSettings,
  Category,
  Company,
  Department,
  Employee,
  SafeUser,
} from "@/types/domain";

interface SettingsClientProps {
  currentUser: SafeUser | null;
  departments: Department[];
  categories: Category[];
  users: SafeUser[];
  employees: Employee[];
  companies: Company[];
  settings: AppSettings;
}

export function SettingsClient({
  currentUser,
  employees: initialEmployees,
  companies: initialCompanies,
}: SettingsClientProps) {
  const router = useRouter();

  // Account credentials state
  const [accName, setAccName] = React.useState(currentUser?.name ?? "");
  const [accIdentifier, setAccIdentifier] = React.useState(
    currentUser?.email ?? ""
  );
  const [accNewPass, setAccNewPass] = React.useState("");
  const [accConfirmPass, setAccConfirmPass] = React.useState("");
  const [savingAccount, setSavingAccount] = React.useState(false);

  // Employees (responsible persons) state
  const [empName, setEmpName] = React.useState("");
  const [empDesignation, setEmpDesignation] = React.useState("");
  const [savingEmployee, setSavingEmployee] = React.useState(false);
  const [editingEmployeeId, setEditingEmployeeId] = React.useState<string | null>(
    null
  );
  const [editEmpName, setEditEmpName] = React.useState("");
  const [editEmpDesignation, setEditEmpDesignation] = React.useState("");

  // Companies state
  const [compName, setCompName] = React.useState("");
  const [compCode, setCompCode] = React.useState("");
  const [savingCompany, setSavingCompany] = React.useState(false);
  const [editingCompanyId, setEditingCompanyId] = React.useState<string | null>(
    null
  );
  const [editCompName, setEditCompName] = React.useState("");
  const [editCompCode, setEditCompCode] = React.useState("");

  const handleAddCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (compName.trim().length < 2) {
      toast.error("Company name must be at least 2 characters.");
      return;
    }
    setSavingCompany(true);
    try {
      const res = await upsertCompanyAction({
        name: compName,
        code: compCode || undefined,
        isActive: true,
      });
      if (!res.ok) {
        toast.error("Failed to add company", { description: res.error });
        return;
      }
      setCompName("");
      setCompCode("");
      toast.success(`Company "${res.data?.name}" added`);
      router.refresh();
    } finally {
      setSavingCompany(false);
    }
  };

  const handleStartEditCompany = (comp: Company) => {
    setEditingCompanyId(comp.id);
    setEditCompName(comp.name);
    setEditCompCode(comp.code ?? "");
  };

  const handleSaveEditCompany = async (comp: Company) => {
    if (editCompName.trim().length < 2) {
      toast.error("Company name must be at least 2 characters.");
      return;
    }
    setSavingCompany(true);
    try {
      const res = await upsertCompanyAction({
        id: comp.id,
        name: editCompName,
        code: editCompCode || undefined,
        isActive: comp.isActive,
      });
      if (!res.ok) {
        toast.error("Failed to update company", { description: res.error });
        return;
      }
      setEditingCompanyId(null);
      toast.success("Company updated");
      router.refresh();
    } finally {
      setSavingCompany(false);
    }
  };

  const handleToggleCompany = async (comp: Company) => {
    const res = await toggleCompanyAction(comp.id, !comp.isActive);
    if (!res.ok) {
      toast.error(res.error ?? "Failed to update company.");
      return;
    }
    toast.success(
      `${comp.name} ${!comp.isActive ? "activated" : "deactivated"}`
    );
    router.refresh();
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (empName.trim().length < 2) {
      toast.error("Employee name must be at least 2 characters.");
      return;
    }
    setSavingEmployee(true);
    try {
      const res = await upsertEmployeeAction({
        name: empName,
        designation: empDesignation || undefined,
        isActive: true,
      });
      if (!res.ok) {
        toast.error("Failed to add employee", { description: res.error });
        return;
      }
      setEmpName("");
      setEmpDesignation("");
      toast.success(`Employee "${res.data?.name}" added`);
      router.refresh();
    } finally {
      setSavingEmployee(false);
    }
  };

  const handleStartEditEmployee = (emp: Employee) => {
    setEditingEmployeeId(emp.id);
    setEditEmpName(emp.name);
    setEditEmpDesignation(emp.designation ?? "");
  };

  const handleSaveEditEmployee = async (emp: Employee) => {
    if (editEmpName.trim().length < 2) {
      toast.error("Employee name must be at least 2 characters.");
      return;
    }
    setSavingEmployee(true);
    try {
      const res = await upsertEmployeeAction({
        id: emp.id,
        name: editEmpName,
        designation: editEmpDesignation || undefined,
        isActive: emp.isActive,
      });
      if (!res.ok) {
        toast.error("Failed to update employee", { description: res.error });
        return;
      }
      setEditingEmployeeId(null);
      toast.success("Employee updated");
      router.refresh();
    } finally {
      setSavingEmployee(false);
    }
  };

  const handleToggleEmployee = async (emp: Employee) => {
    const res = await toggleEmployeeAction(emp.id, !emp.isActive);
    if (!res.ok) {
      toast.error("Failed to update employee status", {
        description: res.error,
      });
      return;
    }
    toast.success(
      emp.isActive ? `"${emp.name}" deactivated` : `"${emp.name}" activated`
    );
    router.refresh();
  };

  const handleUpdateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAccount(true);
    try {
      const res = await updateCredentialsAction({
        name: accName,
        identifier: accIdentifier,
        newPassword: accNewPass || undefined,
        confirmNewPassword: accConfirmPass || undefined,
      });
      if (!res.ok) {
        toast.error("Failed to update credentials", { description: res.error });
        return;
      }
      setAccNewPass("");
      setAccConfirmPass("");
      toast.success("User ID & password updated");
      router.refresh();
    } finally {
      setSavingAccount(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="glass-card flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground">
          <Settings className="size-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            Admin Settings &amp; Configuration
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Account, categories &amp; workflow settings
          </p>
        </div>
      </div>

      {/* Account & Credentials */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound className="size-4" />
            Account &amp; Login Credentials
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpdateCredentials} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="acc-name">Full Name</Label>
                <Input
                  id="acc-name"
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder="Your name"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="acc-id">User ID / Email</Label>
                <Input
                  id="acc-id"
                  value={accIdentifier}
                  onChange={(e) => setAccIdentifier(e.target.value)}
                  placeholder="User ID or email"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="acc-new-pass">New Password (optional)</Label>
                <PasswordInput
                  id="acc-new-pass"
                  value={accNewPass}
                  onChange={(e) => setAccNewPass(e.target.value)}
                  placeholder="Leave blank to keep current"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="acc-confirm-pass">Confirm New Password</Label>
                <PasswordInput
                  id="acc-confirm-pass"
                  value={accConfirmPass}
                  onChange={(e) => setAccConfirmPass(e.target.value)}
                  placeholder="Re-enter new password"
                />
              </div>
            </div>

            <Button type="submit" size="sm" disabled={savingAccount}>
              <Save className="size-4" />
              {savingAccount ? "Updating..." : "Update ID / Password"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Employees / Responsible Persons */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2 text-base">
            <span className="flex items-center gap-2">
              <Users className="size-4" />
              Employees (Responsible Persons)
            </span>
            <Badge variant="secondary" className="text-xs font-normal">
              {initialEmployees.filter((e) => e.isActive !== false).length} active
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleAddEmployee}
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1fr_auto]"
          >
            <Input
              value={empName}
              onChange={(e) => setEmpName(e.target.value)}
              placeholder="Employee name (e.g., Rahul Sharma)..."
              aria-label="Employee name"
              required
            />
            <Input
              value={empDesignation}
              onChange={(e) => setEmpDesignation(e.target.value)}
              placeholder="Designation / Role (optional)..."
              aria-label="Employee designation"
            />
            <Button type="submit" size="sm" disabled={savingEmployee} className="h-9">
              <Plus className="size-4" />
              {savingEmployee ? "Adding..." : "Add Employee"}
            </Button>
          </form>

          {initialEmployees.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border/70 px-4 py-6 text-center text-xs text-muted-foreground">
              No employees added yet. Add employees above or directly from the
              task creation form.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {initialEmployees.map((emp) => {
                const isEditing = editingEmployeeId === emp.id;
                return (
                  <div
                    key={emp.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-border/60 bg-card/50 p-3.5 shadow-xs transition-colors hover:border-border"
                  >
                    {isEditing ? (
                      <div className="flex flex-col gap-2">
                        <Input
                          value={editEmpName}
                          onChange={(e) => setEditEmpName(e.target.value)}
                          placeholder="Employee name..."
                          className="h-8 text-sm"
                        />
                        <Input
                          value={editEmpDesignation}
                          onChange={(e) => setEditEmpDesignation(e.target.value)}
                          placeholder="Designation (optional)..."
                          className="h-8 text-sm"
                        />
                        <div className="flex items-center justify-end gap-1 pt-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="default"
                            className="h-7 px-2.5 text-xs"
                            disabled={savingEmployee}
                            onClick={() => void handleSaveEditEmployee(emp)}
                          >
                            <Check className="size-3.5" />
                            Save
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs"
                            onClick={() => setEditingEmployeeId(null)}
                          >
                            <X className="size-3.5" />
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <p
                              className={
                                emp.isActive !== false
                                  ? "truncate text-sm font-semibold"
                                  : "truncate text-sm font-semibold text-muted-foreground line-through"
                              }
                            >
                              {emp.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {emp.designation || "No designation"}
                            </p>
                          </div>
                          <Badge
                            variant={emp.isActive !== false ? "secondary" : "outline"}
                            className="shrink-0 text-[10px]"
                          >
                            {emp.isActive !== false ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-end gap-1.5 border-t border-border/50 pt-2.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs"
                            onClick={() => handleStartEditEmployee(emp)}
                          >
                            <Pencil className="size-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2.5 text-xs"
                            onClick={() => void handleToggleEmployee(emp)}
                          >
                            {emp.isActive !== false ? "Deactivate" : "Activate"}
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Companies Management */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <div className="flex items-center gap-2">
            <Building2 className="size-4 text-muted-foreground" />
            <CardTitle className="text-base">Companies</CardTitle>
          </div>
          <Badge variant="secondary" className="text-xs">
            {initialCompanies.filter((c) => c.isActive !== false).length} active
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleAddCompany}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <Input
              value={compName}
              onChange={(e) => setCompName(e.target.value)}
              placeholder="Company name (e.g., Malee House Pvt. Ltd.)..."
              className="flex-1"
            />
            <Input
              value={compCode}
              onChange={(e) => setCompCode(e.target.value)}
              placeholder="Short code (optional)..."
              className="sm:w-52"
            />
            <Button type="submit" disabled={savingCompany} className="shrink-0">
              <Plus className="size-4" />
              {savingCompany ? "Adding..." : "Add Company"}
            </Button>
          </form>

          {initialCompanies.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No companies added yet. Add a company above to filter categories
              and tasks by company.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {initialCompanies.map((comp) => {
                const isEditing = editingCompanyId === comp.id;
                return (
                  <div
                    key={comp.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-border/70 bg-background/60 p-3.5"
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <Input
                          value={editCompName}
                          onChange={(e) => setEditCompName(e.target.value)}
                          placeholder="Company name"
                          className="h-8 text-sm"
                        />
                        <Input
                          value={editCompCode}
                          onChange={(e) => setEditCompCode(e.target.value)}
                          placeholder="Short code (optional)"
                          className="h-8 text-xs"
                        />
                        <div className="flex items-center justify-end gap-1.5 pt-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="default"
                            className="h-7 px-2.5 text-xs"
                            disabled={savingCompany}
                            onClick={() => void handleSaveEditCompany(comp)}
                          >
                            <Check className="size-3.5" />
                            Save
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs"
                            onClick={() => setEditingCompanyId(null)}
                          >
                            <X className="size-3.5" />
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <p
                              className={
                                comp.isActive !== false
                                  ? "truncate text-sm font-semibold"
                                  : "truncate text-sm font-semibold text-muted-foreground line-through"
                              }
                            >
                              {comp.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {comp.code || "No code"}
                            </p>
                          </div>
                          <Badge
                            variant={
                              comp.isActive !== false ? "secondary" : "outline"
                            }
                            className="shrink-0 text-[10px]"
                          >
                            {comp.isActive !== false ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-end gap-1.5 border-t border-border/50 pt-2.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs"
                            onClick={() => handleStartEditCompany(comp)}
                          >
                            <Pencil className="size-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2.5 text-xs"
                            onClick={() => void handleToggleCompany(comp)}
                          >
                            {comp.isActive !== false ? "Deactivate" : "Activate"}
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <SoftwareUpdateCard />
    </div>
  );
}
