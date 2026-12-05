"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import dayjs from "dayjs";
import { Plus } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import {
  createCustomCategoryAction,
  createCustomEmployeeAction,
  createTaskAction,
  updateTaskAction,
} from "@/actions/task-actions";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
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
import { taskCreateSchema } from "@/lib/validations/schemas";
import type {
  Category,
  Company,
  Department,
  Employee,
  SafeUser,
  TaskPriority,
  TaskStatus,
  TaskWithComputed,
} from "@/types/domain";

type TaskFormValues = z.infer<typeof taskCreateSchema>;

interface TaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  departments: Department[];
  categories: Category[];
  companies?: Company[];
  users?: SafeUser[];
  employees?: Employee[];
  defaultDepartmentId?: string;
  defaultCategoryId?: string;
  defaultCompanyId?: string;
  hideCategoryField?: boolean;
  canAssign?: boolean;
  editingTask?: TaskWithComputed | null;
  onSaved?: () => void;
}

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

export function TaskFormDialog({
  open,
  onOpenChange,
  departments,
  categories,
  companies = [],
  employees = [],
  defaultDepartmentId,
  defaultCategoryId,
  defaultCompanyId,
  hideCategoryField = false,
  editingTask,
  onSaved,
}: TaskFormDialogProps) {
  const [addedCategories, setAddedCategories] = React.useState<Category[]>([]);
  const [addingCategory, setAddingCategory] = React.useState(false);
  const [customCategoryName, setCustomCategoryName] = React.useState("");
  const [savingCategory, setSavingCategory] = React.useState(false);

  const [addedEmployees, setAddedEmployees] = React.useState<Employee[]>([]);
  const [addingEmployee, setAddingEmployee] = React.useState(false);
  const [customEmployeeName, setCustomEmployeeName] = React.useState("");
  const [savingEmployee, setSavingEmployee] = React.useState(false);

  const localCategories = React.useMemo(() => {
    const map = new Map(categories.map((c) => [c.id, c]));
    for (const c of addedCategories) {
      if (!map.has(c.id)) map.set(c.id, c);
    }
    return Array.from(map.values());
  }, [categories, addedCategories]);

  const localEmployees = React.useMemo(() => {
    const map = new Map(
      employees.filter((e) => e.isActive !== false).map((e) => [e.id, e])
    );
    for (const e of addedEmployees) {
      if (e.isActive !== false && !map.has(e.id)) map.set(e.id, e);
    }
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [employees, addedEmployees]);

  const initialDeptId =
    editingTask?.departmentId ?? defaultDepartmentId ?? departments[0]?.id ?? "";

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskCreateSchema),
    defaultValues: {
      departmentId: initialDeptId,
      categoryId: "",
      companyId:
        defaultCompanyId && defaultCompanyId !== "all"
          ? defaultCompanyId
          : null,
      title: "",
      description: "",
      responsiblePerson: "",
      priority: "medium",
      status: "pending",
      startDate: dayjs().format("YYYY-MM-DD"),
      dueDate: dayjs().format("YYYY-MM-DD"),
      followUpDate: dayjs().format("YYYY-MM-DD"),
      assigneeId: "",
      projectName: "",
    },
  });

  const selectedDeptId = useWatch({ control, name: "departmentId" });
  const selectedCategoryId = useWatch({ control, name: "categoryId" });
  const selectedCompanyId = useWatch({ control, name: "companyId" });
  const selectedResponsiblePerson = useWatch({
    control,
    name: "responsiblePerson",
  });
  const selectedPriority = useWatch({ control, name: "priority" });
  const selectedStatus = useWatch({ control, name: "status" });
  const startDate = useWatch({ control, name: "startDate" });
  const dueDate = useWatch({ control, name: "dueDate" });
  const followUpDate = useWatch({ control, name: "followUpDate" });
  const hideContextFields =
    Boolean(editingTask) ||
    Boolean(defaultCategoryId) ||
    Boolean(hideCategoryField);

  const deptCategories = React.useMemo(
    () =>
      localCategories.filter(
        (c) => c.departmentId === selectedDeptId && c.isActive !== false
      ),
    [localCategories, selectedDeptId]
  );

  const isPmDept =
    departments.find((d) => d.id === selectedDeptId)?.slug ===
    "project-management";

  const categoriesRef = React.useRef(categories);
  React.useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);

  const prevOpenRef = React.useRef(false);
  const prevEditingIdRef = React.useRef<string | null>(null);
  const titleRef = React.useRef<HTMLTextAreaElement | null>(null);

  const resizeTitleTextarea = React.useCallback((el: HTMLTextAreaElement | null) => {
    if (!el) return;
    const maxHeight = 96;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, []);

  React.useEffect(() => {
    if (open) {
      requestAnimationFrame(() => resizeTitleTextarea(titleRef.current));
    }
  }, [open, editingTask, resizeTitleTextarea]);

  React.useEffect(() => {
    const editingId = editingTask?.id ?? null;
    const justOpened = open && !prevOpenRef.current;
    const editingChanged = open && editingId !== prevEditingIdRef.current;
    prevOpenRef.current = open;
    prevEditingIdRef.current = editingId;

    if (!justOpened && !editingChanged) return;

    if (editingTask) {
      reset({
        departmentId: editingTask.departmentId,
        categoryId: editingTask.categoryId,
        companyId: editingTask.companyId ?? null,
        title: editingTask.title,
        description: editingTask.description ?? "",
        responsiblePerson: editingTask.responsiblePerson ?? "",
        priority: editingTask.priority,
        status: editingTask.status,
        startDate: editingTask.startDate ?? "",
        dueDate: editingTask.dueDate ?? "",
        followUpDate: editingTask.followUpDate ?? "",
        assigneeId: editingTask.assigneeId ?? "",
        projectName: editingTask.projectName ?? "",
      });
    } else {
      const firstCat = hideCategoryField
        ? ""
        : (defaultCategoryId ??
          categoriesRef.current.find(
            (c) => c.departmentId === initialDeptId && c.isActive !== false
          )?.id ??
          "");
      reset({
        departmentId: initialDeptId,
        categoryId: firstCat,
        companyId:
          defaultCompanyId && defaultCompanyId !== "all"
            ? defaultCompanyId
            : null,
        title: "",
        description: "",
        responsiblePerson: "",
        priority: "medium",
        status: "pending",
        startDate: dayjs().format("YYYY-MM-DD"),
        dueDate: dayjs().format("YYYY-MM-DD"),
        followUpDate: dayjs().format("YYYY-MM-DD"),
        assigneeId: "",
        projectName: "",
      });
    }
  }, [open, editingTask, initialDeptId, defaultCategoryId, hideCategoryField, reset]);

  const handleDialogOpenChange = (next: boolean) => {
    if (!next) {
      setAddingCategory(false);
      setCustomCategoryName("");
      setAddingEmployee(false);
      setCustomEmployeeName("");
    }
    onOpenChange(next);
  };

  const selectedResponsiblePersons = React.useMemo(
    () => parseResponsiblePersons(selectedResponsiblePerson),
    [selectedResponsiblePerson]
  );

  const responsiblePersonOptions = React.useMemo(() => {
    const opts = localEmployees.map((emp) => ({
      value: emp.name,
      label: emp.designation ? `${emp.name} (${emp.designation})` : emp.name,
    }));
    for (const current of selectedResponsiblePersons) {
      if (
        !localEmployees.some(
          (emp) => emp.name.toLowerCase() === current.toLowerCase()
        )
      ) {
        opts.push({ value: current, label: current });
      }
    }
    return opts;
  }, [localEmployees, selectedResponsiblePersons]);

  const handleAddCustomEmployee = async () => {
    const trimmed = customEmployeeName.trim();
    if (trimmed.length < 2) {
      toast.error("Employee name must be at least 2 characters.");
      return;
    }

    setSavingEmployee(true);
    try {
      const res = await createCustomEmployeeAction({ name: trimmed });
      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Failed to add employee.");
        return;
      }

      const created = res.data;
      setAddedEmployees((prev) =>
        prev.some((e) => e.id === created.id) ? prev : [...prev, created]
      );
      setValue(
        "responsiblePerson",
        formatResponsiblePersons([...selectedResponsiblePersons, created.name]),
        { shouldValidate: true }
      );
      setCustomEmployeeName("");
      setAddingEmployee(false);
      toast.success(`Employee "${created.name}" added`);
    } finally {
      setSavingEmployee(false);
    }
  };

  const handleAddCustomCategory = async () => {
    const trimmed = customCategoryName.trim();
    if (trimmed.length < 2) {
      toast.error("Category name must be at least 2 characters.");
      return;
    }

    setSavingCategory(true);
    try {
      const res = await createCustomCategoryAction({
        departmentId: selectedDeptId,
        name: trimmed,
      });

      if (!res.ok || !res.data) {
        toast.error(res.error ?? "Failed to add custom category.");
        return;
      }

      const created = res.data;
      setAddedCategories((prev) =>
        prev.some((c) => c.id === created.id) ? prev : [...prev, created]
      );
      setValue("categoryId", created.id, { shouldValidate: true });
      setCustomCategoryName("");
      setAddingCategory(false);
      toast.success(`Category "${created.name}" added`);
    } finally {
      setSavingCategory(false);
    }
  };

  const onSubmit = async (values: TaskFormValues) => {
    const payload = {
      ...values,
      assigneeId: values.assigneeId || null,
      responsiblePerson: values.responsiblePerson || undefined,
      startDate: values.startDate || undefined,
      dueDate: values.dueDate || undefined,
      followUpDate: values.followUpDate || undefined,
      projectName: values.projectName || undefined,
    };

    const res = editingTask
      ? await updateTaskAction({ id: editingTask.id, ...payload })
      : await createTaskAction(payload);

    if (!res.ok) {
      toast.error("Failed to save task", { description: res.error });
      return;
    }

    toast.success(editingTask ? "Task updated" : "Task created");
    handleDialogOpenChange(false);
    onSaved?.();
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={handleDialogOpenChange}
      title={editingTask ? "Edit Task" : "Create New Task"}
      maxWidthClassName="max-w-2xl p-6 sm:p-7"
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="mt-4 flex flex-col gap-5"
      >
        <div className="space-y-4">
        {hideContextFields ? (
          <>
            <input type="hidden" {...register("departmentId")} />
            <input type="hidden" {...register("categoryId")} />
          </>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="task-dept">Department</Label>
            {departments.length <= 1 || Boolean(editingTask) ? (
              <>
                <Input
                  id="task-dept"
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
                <input type="hidden" {...register("departmentId")} />
              </>
            ) : (
              <AppSelect
                id="task-dept"
                value={selectedDeptId}
                onValueChange={(nextDept) => {
                  setValue("departmentId", nextDept, { shouldValidate: true });
                  const firstCat =
                    localCategories.find(
                      (c) => c.departmentId === nextDept && c.isActive !== false
                    )?.id ?? "";
                  setValue("categoryId", firstCat, { shouldValidate: true });
                }}
                options={departments.map((d) => ({
                  value: d.id,
                  label: d.name,
                }))}
                placeholder="Select department"
              />
            )}
            {errors.departmentId && (
              <p className="mt-1 text-xs text-destructive">
                {errors.departmentId.message}
              </p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <Label htmlFor="task-cat" className="mb-0">
                Category
              </Label>
              <button
                type="button"
                onClick={() => setAddingCategory((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer"
              >
                <Plus className="size-3" />
                {addingCategory ? "Cancel" : "Add Custom"}
              </button>
            </div>
            <AppSelect
              id="task-cat"
              value={selectedCategoryId}
              onValueChange={(val) =>
                setValue("categoryId", val, { shouldValidate: true })
              }
              options={[
                { value: "", label: "General (No category)" },
                ...deptCategories.map((c) => ({
                  value: c.id,
                  label: c.name,
                })),
              ]}
              placeholder="Select category"
            />
            {addingCategory && (
              <div className="flex gap-1.5 pt-1">
                <Input
                  value={customCategoryName}
                  onChange={(e) => setCustomCategoryName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleAddCustomCategory();
                    }
                  }}
                  placeholder="New category name..."
                  className="h-8 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  className="h-8 px-2.5 text-xs"
                  disabled={savingCategory}
                  onClick={() => void handleAddCustomCategory()}
                >
                  {savingCategory ? "Adding..." : "Add"}
                </Button>
              </div>
            )}
            {errors.categoryId && (
              <p className="text-xs text-destructive">
                {errors.categoryId.message}
              </p>
            )}
          </div>
          </div>
        )}

        {companies.length > 0 && (
          <div className="space-y-1.5">
            <Label htmlFor="task-company">Company (Optional)</Label>
            <AppSelect
              id="task-company"
              value={selectedCompanyId ?? ""}
              onValueChange={(val) =>
                setValue("companyId", val || null, { shouldValidate: true })
              }
              options={[
                { value: "", label: "All / General" },
                ...companies.map((c) => ({
                  value: c.id,
                  label: c.code ? `${c.name} (${c.code})` : c.name,
                })),
              ]}
            />
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="task-title">Task</Label>
          {(() => {
            const { ref, onChange, ...titleRest } = register("title");
            return (
              <Textarea
                id="task-title"
                rows={1}
                placeholder="Enter task..."
                className="min-h-9 resize-none overflow-hidden py-1.5 leading-6"
                ref={(el) => {
                  ref(el);
                  titleRef.current = el;
                }}
                onChange={(e) => {
                  onChange(e);
                  resizeTitleTextarea(e.currentTarget);
                }}
                {...titleRest}
              />
            );
          })()}
          {errors.title && (
            <p className="text-xs text-destructive">{errors.title.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="task-responsible-person" className="mb-0">
              Responsible Person(s)
            </Label>
            <button
              type="button"
              onClick={() => setAddingEmployee((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer"
            >
              <Plus className="size-3" />
              {addingEmployee ? "Cancel" : "Add Employee"}
            </button>
          </div>
          <AppMultiSelect
            id="task-responsible-person"
            values={selectedResponsiblePersons}
            onValuesChange={(vals) =>
              setValue("responsiblePerson", formatResponsiblePersons(vals), {
                shouldValidate: true,
              })
            }
            options={responsiblePersonOptions}
            placeholder="Select responsible person(s)..."
            searchPlaceholder="Search employees..."
          />
          {addingEmployee && (
            <div className="flex gap-1.5 pt-1">
              <Input
                value={customEmployeeName}
                onChange={(e) => setCustomEmployeeName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleAddCustomEmployee();
                  }
                }}
                placeholder="New employee name..."
                className="h-8 text-xs"
              />
              <Button
                type="button"
                size="sm"
                className="h-8 px-2.5 text-xs"
                disabled={savingEmployee}
                onClick={() => void handleAddCustomEmployee()}
              >
                {savingEmployee ? "Adding..." : "Add"}
              </Button>
            </div>
          )}
          {errors.responsiblePerson && (
            <p className="text-xs text-destructive">
              {errors.responsiblePerson.message}
            </p>
          )}
        </div>

        {isPmDept && (
          <div className="space-y-1.5">
            <Label htmlFor="task-project">Project Name</Label>
            <Input
              id="task-project"
              placeholder="e.g., Irrigation Dept Mapping"
              {...register("projectName")}
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="task-priority">Priority</Label>
            <AppSelect
              id="task-priority"
              value={selectedPriority}
              onValueChange={(val) =>
                setValue("priority", val as TaskPriority, {
                  shouldValidate: true,
                })
              }
              options={PRIORITY_OPTIONS}
            />
          </div>

          {editingTask && (
            <div className="space-y-1.5">
              <Label htmlFor="task-status">Status</Label>
              <AppSelect
                id="task-status"
                value={selectedStatus}
                onValueChange={(val) =>
                  setValue("status", val as TaskStatus, {
                    shouldValidate: true,
                  })
                }
                options={STATUS_OPTIONS}
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="task-start-date" className="text-xs">
              Start Date
            </Label>
            <DatePicker
              id="task-start-date"
              value={startDate}
              onChange={(val) => setValue("startDate", val)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-due-date" className="text-xs">
              Due Date
            </Label>
            <DatePicker
              id="task-due-date"
              value={dueDate}
              onChange={(val) => setValue("dueDate", val)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-followup-date" className="text-xs">
              Follow-up Date
            </Label>
            <DatePicker
              id="task-followup-date"
              value={followUpDate}
              onChange={(val) => setValue("followUpDate", val)}
            />
          </div>
        </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleDialogOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? "Saving..."
              : editingTask
                ? "Save Changes"
                : "Create Task"}
          </Button>
        </DialogFooter>
      </form>
    </AppDialog>
  );
}
