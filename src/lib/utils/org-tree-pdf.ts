import dayjs from "dayjs";
import type {
  Category,
  Department,
  DisplayTaskStatus,
  TaskWithComputed,
} from "@/types/domain";

export interface OrgTreePdfTask extends TaskWithComputed {
  departmentName: string;
  categoryName?: string;
  assigneeName: string;
}

export interface GenerateOrgTreePdfOptions {
  companyName: string;
  selectedCompanyId?: string;
  fyLabel: string;
  departments: Department[];
  categories?: Category[];
  tasks: OrgTreePdfTask[];
}

type DeptPdfRow =
  | { type: "category"; label: string; count: number }
  | { type: "task"; task: OrgTreePdfTask };

const STATUS_LABEL: Record<DisplayTaskStatus, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
  on_hold: "On Hold",
  overdue: "Overdue",
};

const STATUS_COLOR: Record<DisplayTaskStatus, [number, number, number]> = {
  pending: [217, 119, 6],
  in_progress: [37, 99, 235],
  completed: [5, 150, 105],
  on_hold: [100, 116, 139],
  overdue: [220, 38, 38],
};

const NAVY: [number, number, number] = [17, 59, 94];
const CATEGORY_BG: [number, number, number] = [214, 229, 241];
const CARD_BG: [number, number, number] = [234, 242, 248];
const BORDER: [number, number, number] = [110, 140, 163];
const RULE_LINE: [number, number, number] = [165, 188, 206];
const TEXT_DARK: [number, number, number] = [30, 41, 59];
const TEXT_MUTED: [number, number, number] = [100, 116, 139];

export async function downloadOrgTreeTasksPdf({
  companyName,
  selectedCompanyId = "all",
  fyLabel,
  departments,
  categories = [],
  tasks,
}: GenerateOrgTreePdfOptions): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 8;
  const usableWidth = pageWidth - margin * 2;
  const cols = Math.max(departments.length, 1);
  const colGap = 2.5;
  const colWidth = (usableWidth - colGap * (cols - 1)) / cols;

  const companyTitle = companyName.trim() || "All Companies";
  const bannerTitle = `${companyTitle.toUpperCase()} — ORGANIZATION TREE & TASK OVERVIEW`;

  // Group tasks per department, then by category
  const tasksByDept = new Map<string, OrgTreePdfTask[]>();
  const rowsByDept = new Map<string, DeptPdfRow[]>();
  for (const dept of departments) {
    tasksByDept.set(dept.id, []);
  }
  for (const task of tasks) {
    const list = tasksByDept.get(task.departmentId);
    if (list) list.push(task);
  }

  for (const dept of departments) {
    const deptTasks = tasksByDept.get(dept.id) ?? [];
    const deptCategories = categories.filter(
      (c) =>
        c.departmentId === dept.id &&
        c.isActive !== false &&
        (selectedCompanyId === "all" ||
          !c.companyId ||
          c.companyId === selectedCompanyId)
    );

    const catNameById = new Map(deptCategories.map((c) => [c.id, c.name]));
    const groupedByCat = new Map<
      string,
      { label: string; tasks: OrgTreePdfTask[] }
    >();

    for (const cat of deptCategories) {
      groupedByCat.set(cat.id, { label: cat.name, tasks: [] });
    }

    for (const task of deptTasks) {
      const catKey = task.categoryId && catNameById.has(task.categoryId)
        ? task.categoryId
        : "__general__";
      const catLabel =
        catKey === "__general__"
          ? task.categoryName && task.categoryName !== "General"
            ? task.categoryName
            : "General"
          : catNameById.get(catKey)!;

      let group = groupedByCat.get(catKey);
      if (!group) {
        group = { label: catLabel, tasks: [] };
        groupedByCat.set(catKey, group);
      }
      group.tasks.push(task);
    }

    const rows: DeptPdfRow[] = [];
    for (const group of groupedByCat.values()) {
      rows.push({
        type: "category",
        label: group.label,
        count: group.tasks.length,
      });
      for (const task of group.tasks) {
        rows.push({ type: "task", task });
      }
    }
    rowsByDept.set(dept.id, rows);
  }

  const nextIdxByDept = new Map<string, number>(
    departments.map((d) => [d.id, 0])
  );

  const drawBannerAndFooter = (isContinuation: boolean) => {
    doc.setFillColor(...NAVY);
    doc.roundedRect(margin, 7, usableWidth, 10, 2.5, 2.5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.text(
      isContinuation ? `${bannerTitle} (CONTINUED)` : bannerTitle,
      pageWidth / 2,
      13.4,
      { align: "center" }
    );

    doc.setFont("helvetica", "italic");
    doc.setFontSize(7);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(
      "Grouped by category across all statuses: Pending, In Progress, Completed, On Hold, Overdue.",
      margin,
      pageHeight - 5.5
    );
    doc.setFont("helvetica", "normal");
    doc.text(
      `MaleeHouse TaskHub | ${companyTitle} | ${dayjs().format("DD MMM YYYY")}`,
      pageWidth - margin,
      pageHeight - 5.5,
      { align: "right" }
    );
  };

  let pageNumber = 0;

  while (true) {
    if (pageNumber > 0) {
      doc.addPage();
    }
    const isFirstPage = pageNumber === 0;
    drawBannerAndFooter(!isFirstPage);

    let cardTopY = 22;

    if (isFirstPage) {
      const rootW = 86;
      const rootH = 15;
      const rootX = (pageWidth - rootW) / 2;
      const rootY = 22;
      doc.setFillColor(...CARD_BG);
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.35);
      doc.roundedRect(rootX, rootY, rootW, rootH, 2.5, 2.5, "FD");

      doc.setTextColor(...NAVY);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.text(companyTitle.toUpperCase(), pageWidth / 2, rootY + 6.2, {
        align: "center",
      });

      doc.setTextColor(...TEXT_MUTED);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.text(
        `FY ${fyLabel}  •  ${tasks.length} ${tasks.length === 1 ? "Task" : "Tasks"}`,
        pageWidth / 2,
        rootY + 11.5,
        { align: "center" }
      );

      const treeMidY = 44;
      const cardTop = 49;
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.35);
      doc.line(pageWidth / 2, rootY + rootH, pageWidth / 2, treeMidY);

      if (departments.length > 0) {
        const firstCenterX = margin + colWidth / 2;
        const lastCenterX =
          margin + (departments.length - 1) * (colWidth + colGap) + colWidth / 2;
        if (departments.length > 1) {
          doc.line(firstCenterX, treeMidY, lastCenterX, treeMidY);
        }
        departments.forEach((_, idx) => {
          const cx = margin + idx * (colWidth + colGap) + colWidth / 2;
          doc.line(cx, treeMidY, cx, cardTop);
        });
      }

      cardTopY = cardTop;
    }

    const cardBottomY = pageHeight - 11;
    const cardHeight = cardBottomY - cardTopY;

    departments.forEach((dept, idx) => {
      const colX = margin + idx * (colWidth + colGap);
      doc.setFillColor(...CARD_BG);
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.35);
      doc.roundedRect(colX, cardTopY, colWidth, cardHeight, 2.5, 2.5, "FD");

      const innerX = colX + 2.5;
      const innerW = colWidth - 5;
      let cursorY = cardTopY + 5.5;

      // Department Title
      doc.setTextColor(...NAVY);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.8);
      const titleLines = doc.splitTextToSize(
        `${idx + 1}. ${dept.name}`,
        innerW
      ) as string[];
      doc.text(titleLines, colX + colWidth / 2, cursorY, { align: "center" });
      cursorY += titleLines.length * 3.4 + 1.5;

      const deptTasks = tasksByDept.get(dept.id) ?? [];
      if (isFirstPage) {
        const pending = deptTasks.filter((t) => t.status === "pending").length;
        const inProg = deptTasks.filter((t) => t.status === "in_progress").length;
        const done = deptTasks.filter((t) => t.status === "completed").length;
        const hold = deptTasks.filter((t) => t.status === "on_hold").length;
        const overdue = deptTasks.filter((t) => t.isOverdue).length;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(6);
        doc.setTextColor(...TEXT_MUTED);
        const statsLine = `P:${pending}  IP:${inProg}  C:${done}  OH:${hold}  OD:${overdue}`;
        doc.text(statsLine, colX + colWidth / 2, cursorY, { align: "center" });
        cursorY += 3.5;
      }

      doc.setDrawColor(...RULE_LINE);
      doc.setLineWidth(0.25);
      doc.line(innerX, cursorY, colX + colWidth - 2.5, cursorY);
      cursorY += 3.8;

      const rows = rowsByDept.get(dept.id) ?? [];
      const startIndex = nextIdxByDept.get(dept.id) ?? 0;

      if (rows.length === 0 && isFirstPage) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(6.5);
        doc.setTextColor(...TEXT_MUTED);
        doc.text("No categories or tasks", innerX, cursorY);
      } else {
        for (let rIdx = startIndex; rIdx < rows.length; rIdx += 1) {
          const row = rows[rIdx];

          if (row.type === "category") {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(6.6);
            const catLines = doc.splitTextToSize(
              `${row.label} (${row.count})`,
              innerW - 2
            ) as string[];
            const boxH = catLines.length * 3 + 2.4;

            if (cursorY + boxH > cardBottomY - 3) {
              nextIdxByDept.set(dept.id, rIdx);
              break;
            }

            doc.setFillColor(...CATEGORY_BG);
            doc.roundedRect(innerX, cursorY - 2.6, innerW, boxH, 1, 1, "F");
            doc.setTextColor(...NAVY);
            doc.text(catLines, innerX + 1.2, cursorY + 0.3);
            cursorY += boxH + 1.4;

            nextIdxByDept.set(dept.id, rIdx + 1);
            continue;
          }

          const task = row.task;
          doc.setFont("helvetica", "bold");
          doc.setFontSize(6.3);
          const taskLines = doc.splitTextToSize(
            `• ${task.title}`,
            innerW - 1
          ) as string[];
          const blockHeight = taskLines.length * 3 + 4.4;

          if (cursorY + blockHeight > cardBottomY - 3) {
            nextIdxByDept.set(dept.id, rIdx);
            break;
          }

          doc.setTextColor(...TEXT_DARK);
          doc.text(taskLines, innerX + 1, cursorY);
          cursorY += taskLines.length * 3 + 0.4;

          const statusLabel = STATUS_LABEL[task.displayStatus];
          const statusColor = STATUS_COLOR[task.displayStatus];
          const dueText = task.dueDate
            ? ` • ${dayjs(task.dueDate).format("DD MMM")}`
            : "";

          doc.setFont("helvetica", "bold");
          doc.setFontSize(5.7);
          doc.setTextColor(...statusColor);
          doc.text(`[${statusLabel}]${dueText}`, innerX + 2.5, cursorY);
          cursorY += 2.4;

          doc.setDrawColor(...RULE_LINE);
          doc.setLineWidth(0.18);
          doc.line(innerX + 1, cursorY, colX + colWidth - 2.5, cursorY);
          cursorY += 2.8;

          nextIdxByDept.set(dept.id, rIdx + 1);
        }
      }
    });

    const hasMore = departments.some(
      (d) => (nextIdxByDept.get(d.id) ?? 0) < (rowsByDept.get(d.id)?.length ?? 0)
    );
    if (!hasMore) break;
    pageNumber += 1;
  }

  const safeCompanySlug = companyTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  doc.save(
    `${safeCompanySlug || "all-companies"}-org-tree-tasks-${dayjs().format("YYYY-MM-DD")}.pdf`
  );
}
