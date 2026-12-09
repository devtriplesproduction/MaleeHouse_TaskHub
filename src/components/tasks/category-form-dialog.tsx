"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { upsertDepartmentCategoryAction } from "@/actions/task-actions";
import { Button } from "@/components/ui/button";
import { AppDialog, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Category, Company } from "@/types/domain";

const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters.")
    .max(80, "Category name cannot exceed 80 characters."),
  description: z
    .string()
    .trim()
    .max(300, "Description cannot exceed 300 characters.")
    .optional(),
  companyId: z.string().nullable().optional(),
});

type CategoryFormValues = z.infer<typeof categoryFormSchema>;

interface CategoryFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  departmentId: string;
  companies?: Company[];
  defaultCompanyId?: string;
  editingCategory?: Category | null;
  onSaved?: (category: Category) => void;
}

export function CategoryFormDialog({
  open,
  onOpenChange,
  departmentId,
  companies = [],
  defaultCompanyId,
  editingCategory,
  onSaved,
}: CategoryFormDialogProps) {
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: "",
      description: "",
      companyId: defaultCompanyId ?? null,
    },
  });

  const selectedCompanyId = useWatch({ control, name: "companyId" });

  React.useEffect(() => {
    if (!open) return;
    if (editingCategory) {
      reset({
        name: editingCategory.name,
        description: editingCategory.description ?? "",
        companyId: editingCategory.companyId ?? null,
      });
    } else {
      reset({
        name: "",
        description: "",
        companyId: defaultCompanyId && defaultCompanyId !== "all" ? defaultCompanyId : null,
      });
    }
  }, [open, editingCategory, defaultCompanyId, reset]);

  const onSubmit = async (values: CategoryFormValues) => {
    const res = await upsertDepartmentCategoryAction({
      id: editingCategory?.id,
      departmentId,
      companyId: values.companyId || null,
      name: values.name,
      description: values.description || undefined,
      isActive: editingCategory ? editingCategory.isActive : true,
    });

    if (!res.ok || !res.data) {
      toast.error("Failed to save category", { description: res.error });
      return;
    }

    toast.success(editingCategory ? "Category updated" : "Category created");
    onOpenChange(false);
    onSaved?.(res.data);
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editingCategory ? "Edit Category" : "Create Category"}
      maxWidthClassName="max-w-md"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
        <div>
          <Label htmlFor="cat-name">Category Name</Label>
          <Input
            id="cat-name"
            placeholder="e.g., Vendor Follow-ups"
            {...register("name")}
          />
          {errors.name && (
            <p className="mt-1 text-xs text-destructive">{errors.name.message}</p>
          )}
        </div>

        {companies.length > 0 && (
          <div>
            <Label htmlFor="cat-company">Company (Optional)</Label>
            <AppSelect
              id="cat-company"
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

        <div>
          <Label htmlFor="cat-desc">Description</Label>
          <Textarea
            id="cat-desc"
            placeholder="Brief description of tasks in this category..."
            {...register("description")}
          />
          {errors.description && (
            <p className="mt-1 text-xs text-destructive">
              {errors.description.message}
            </p>
          )}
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
            {isSubmitting
              ? "Saving..."
              : editingCategory
                ? "Save Changes"
                : "Create Category"}
          </Button>
        </DialogFooter>
      </form>
    </AppDialog>
  );
}
