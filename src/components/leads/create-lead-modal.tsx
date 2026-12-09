"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import dayjs from "dayjs";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Plus,
  User,
} from "lucide-react";
import { toast } from "sonner";

import { createLeadAction } from "@/actions/lead-actions";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { AppDialog, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  leadCreateSchema,
  type LeadCreateInput,
} from "@/lib/validations/schemas";
import type { Company } from "@/types/domain";

interface CreateLeadModalProps {
  departmentId: string;
  companies?: Company[];
  defaultCompanyId?: string;
}

const STEPS = [
  { id: 1, title: "Client Info", icon: User },
  { id: 2, title: "Requirements", icon: ClipboardList },
  { id: 3, title: "Review & Save", icon: CheckCircle2 },
] as const;

export function CreateLeadModal({
  departmentId,
  companies = [],
  defaultCompanyId,
}: CreateLeadModalProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const initialCompanyId =
    defaultCompanyId && defaultCompanyId !== "all" ? defaultCompanyId : "";

  const {
    register,
    handleSubmit,
    trigger,
    reset,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<LeadCreateInput>({
    resolver: zodResolver(leadCreateSchema),
    mode: "onTouched",
    defaultValues: {
      departmentId,
      companyId: initialCompanyId,
      clientName: "",
      companyName: "",
      phone: "",
      whatsapp: "",
      email: "",
      address: "",
      city: "",
      state: "",
      leadSource: "",
      priority: "Medium",
      projectType: "",
      siteAddress: "",
      surveyType: "",
      plotArea: "",
      deadline: dayjs().format("YYYY-MM-DD"),
      projectNotes: "",
      specialInstructions: "",
    },
  });

  const leadSource = useWatch({ control, name: "leadSource" });
  const companyId = useWatch({ control, name: "companyId" });
  const deadline = useWatch({ control, name: "deadline" });
  const values = useWatch({ control });

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setStep(1);
      reset({
        departmentId,
        companyId: initialCompanyId,
        clientName: "",
        companyName: "",
        phone: "",
        whatsapp: "",
        email: "",
        address: "",
        city: "",
        state: "",
        leadSource: "",
        priority: "Medium",
        projectType: "",
        siteAddress: "",
        surveyType: "",
        plotArea: "",
        deadline: dayjs().format("YYYY-MM-DD"),
        projectNotes: "",
        specialInstructions: "",
      });
    }
  };

  const handleNext = async () => {
    const fields: (keyof LeadCreateInput)[] =
      step === 1
        ? ["clientName", "phone", "address", "state"]
        : ["projectType"];
    const valid = await trigger(fields);
    if (valid) {
      setStep((s) => (s === 1 ? 2 : 3));
    }
  };

  const onSubmit = async (data: LeadCreateInput) => {
    const res = await createLeadAction(data);
    if (!res.ok) {
      toast.error("Failed to capture lead", { description: res.error });
      return;
    }
    toast.success("Lead captured", {
      description: `Registered enquiry for ${data.clientName}.`,
    });
    setOpen(false);
    router.refresh();
  };

  return (
    <>
      <Button
        size="sm"
        className="h-9 gap-1.5 rounded-xl px-3.5 shadow-xs"
        onClick={() => handleOpenChange(true)}
      >
        <Plus className="size-4" />
        Capture New Lead
      </Button>

      <AppDialog
        open={open}
        onOpenChange={handleOpenChange}
        title="Lead Intake System"
        maxWidthClassName="max-w-2xl p-6 sm:p-7"
      >
        <p className="mt-1 text-xs text-muted-foreground">
          Capture prospect details, project requirements, and target timeline.
        </p>
        <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-4 py-2.5">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const active = step >= s.id;
            const current = step === s.id;
            return (
              <div key={s.id} className="flex items-center gap-2">
                <div
                  className={`flex size-7 items-center justify-center rounded-lg border text-xs font-semibold transition-colors ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground"
                  } ${current ? "ring-2 ring-primary/20" : ""}`}
                >
                  <Icon className="size-3.5" />
                </div>
                <span
                  className={`hidden text-xs font-medium sm:inline ${
                    active ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {s.title}
                </span>
              </div>
            );
          })}
          <span className="text-[11px] font-semibold text-muted-foreground">
            Step {step} / 3
          </span>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
          <input type="hidden" {...register("departmentId")} />

          {step === 1 && (
            <div className="space-y-3">
              {companies.length > 0 && (
                <div>
                  <Label htmlFor="lead-company-id">Company</Label>
                  <AppSelect
                    id="lead-company-id"
                    value={companyId || ""}
                    onValueChange={(val) =>
                      setValue("companyId", val, { shouldValidate: true })
                    }
                    options={[
                      { value: "", label: "Select company (optional)..." },
                      ...companies.map((c) => ({
                        value: c.id,
                        label: c.code ? `${c.name} (${c.code})` : c.name,
                      })),
                    ]}
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="lead-client-name">Client Name *</Label>
                  <Input
                    id="lead-client-name"
                    placeholder="e.g. Rajesh Sharma"
                    {...register("clientName")}
                  />
                  {errors.clientName && (
                    <p className="mt-1 text-xs text-destructive">
                      {errors.clientName.message}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="lead-company">Company Name</Label>
                  <Input
                    id="lead-company"
                    placeholder="Optional company..."
                    {...register("companyName")}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="lead-phone">Phone *</Label>
                  <Input
                    id="lead-phone"
                    placeholder="+91 98765 43210"
                    {...register("phone")}
                  />
                  {errors.phone && (
                    <p className="mt-1 text-xs text-destructive">
                      {errors.phone.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="lead-email">Email</Label>
                  <Input
                    id="lead-email"
                    type="email"
                    placeholder="client@example.com"
                    {...register("email")}
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-destructive">
                      {errors.email.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="lead-address">Address *</Label>
                <Input
                  id="lead-address"
                  placeholder="Street / locality..."
                  {...register("address")}
                />
                {errors.address && (
                  <p className="mt-1 text-xs text-destructive">
                    {errors.address.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="lead-state">State *</Label>
                  <Input
                    id="lead-state"
                    placeholder="State"
                    {...register("state")}
                  />
                  {errors.state && (
                    <p className="mt-1 text-xs text-destructive">
                      {errors.state.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="lead-source">Lead Source</Label>
                  <AppSelect
                    id="lead-source"
                    value={leadSource ?? ""}
                    onValueChange={(val) => setValue("leadSource", val)}
                    placeholder="Select source..."
                    options={[
                      { value: "", label: "Not specified" },
                      { value: "Website", label: "Website" },
                      { value: "Referral", label: "Referral" },
                      { value: "Social Media", label: "Social Media" },
                      { value: "Cold Call", label: "Cold Call" },
                      { value: "Walk-in", label: "Walk-in" },
                      { value: "Other", label: "Other" },
                    ]}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="lead-project-type">Project Type *</Label>
                  <Input
                    id="lead-project-type"
                    placeholder="e.g. Residential / Commercial"
                    {...register("projectType")}
                  />
                  {errors.projectType && (
                    <p className="mt-1 text-xs text-destructive">
                      {errors.projectType.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="lead-deadline">Target Deadline</Label>
                  <DatePicker
                    id="lead-deadline"
                    value={deadline ?? ""}
                    onChange={(val) => setValue("deadline", val)}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="lead-notes">Project Notes</Label>
                <Textarea
                  id="lead-notes"
                  rows={3}
                  placeholder="Key requirements discussed..."
                  {...register("projectNotes")}
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-muted-foreground">Client</p>
                  <p className="font-semibold text-foreground">
                    {values.clientName}
                    {values.companyName ? ` (${values.companyName})` : ""}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Contact</p>
                  <p className="font-semibold text-foreground">
                    {values.phone}
                    {values.email ? ` • ${values.email}` : ""}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Location</p>
                  <p className="font-semibold text-foreground">
                    {values.address}, {values.state}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Lead Source</p>
                  <p className="font-semibold text-foreground">
                    {values.leadSource || "Not specified"}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Project Type</p>
                  <p className="font-semibold text-foreground">
                    {values.projectType}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Target Deadline</p>
                  <p className="font-semibold text-foreground">
                    {values.deadline || "Not set"}
                  </p>
                </div>
              </div>
              {values.projectNotes && (
                <div className="border-t border-border pt-2">
                  <p className="text-muted-foreground">Notes</p>
                  <p className="text-foreground">{values.projectNotes}</p>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            {step > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              >
                <ArrowLeft className="size-3.5" />
                Back
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
              >
                Cancel
              </Button>
            )}

            {step < 3 ? (
              <Button type="button" onClick={() => void handleNext()}>
                Next
                <ArrowRight className="size-3.5" />
              </Button>
            ) : (
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="size-3.5 animate-spin" />}
                Save Lead
              </Button>
            )}
          </DialogFooter>
        </form>
      </AppDialog>
    </>
  );
}
