import fs from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "@/lib/auth/password";
import {
  getDataDir,
  getUploadsDir,
  writeCollection,
  writeSettings,
} from "@/lib/db/json-db";
import type {
  ActionItem,
  Category,
  Department,
  Meeting,
  Subtask,
  Task,
  TaskHistory,
  TaskNote,
  User,
} from "@/types/domain";

export async function runSeed(): Promise<void> {
  const now = new Date().toISOString();
  await fs.mkdir(getDataDir(), { recursive: true });
  await fs.mkdir(getUploadsDir(), { recursive: true });

  // 1. Departments (6 departments from Section 4 & Appendix A)
  const departments: Department[] = [
    {
      id: "dept-account",
      slug: "account",
      name: "Account",
      subtitle: "Finance & Billing",
      accentColor: "#2563EB",
      icon: "wallet",
      order: 1,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "dept-hr",
      slug: "hr",
      name: "HR",
      subtitle: "People Team",
      accentColor: "#16A34A",
      icon: "users",
      order: 2,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "dept-marketing",
      slug: "marketing",
      name: "Marketing / Network",
      subtitle: "Brand & Network",
      accentColor: "#7C3AED",
      icon: "megaphone",
      order: 3,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "dept-pm",
      slug: "project-management",
      name: "Project Management",
      subtitle: "Projects & Delivery",
      accentColor: "#EA580C",
      icon: "briefcase",
      order: 4,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "dept-rnd",
      slug: "rnd",
      name: "Research & Development",
      subtitle: "Innovation & Tech",
      accentColor: "#0891B2",
      icon: "lightbulb",
      order: 5,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "dept-bd",
      slug: "business-development",
      name: "Business Development",
      subtitle: "Growth & Ideas",
      accentColor: "#059669",
      icon: "handshake",
      order: 6,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  // 2. Starter Categories per Department (Section 4)
  const categories: Category[] = [
    // Account
    { id: "cat-acc-1", departmentId: "dept-account", name: "Quotation Tasks", description: "Prepare, review, revise and follow up on quotations.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-acc-2", departmentId: "dept-account", name: "Invoice Tasks", description: "Create, verify, issue and follow up on invoices.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-acc-3", departmentId: "dept-account", name: "Billing Tasks", description: "Track billing preparation, submission and pending billing work.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-acc-4", departmentId: "dept-account", name: "Finance Tasks", description: "Track finance-related activities, payment follow-ups and documentation.", isActive: true, createdAt: now, updatedAt: now },

    // HR
    { id: "cat-hr-1", departmentId: "dept-hr", name: "HR Activities", description: "Create and track HR and employee coordination tasks.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-hr-2", departmentId: "dept-hr", name: "Meeting Notes", description: "Tasks and actions captured from HR discussions.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-hr-3", departmentId: "dept-hr", name: "Follow-ups", description: "Track pending actions and follow-up dates from HR meetings.", isActive: true, createdAt: now, updatedAt: now },

    // Marketing / Network
    { id: "cat-mkt-1", departmentId: "dept-marketing", name: "Digital Marketing", description: "Social media, online campaigns, content and promotions.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-mkt-2", departmentId: "dept-marketing", name: "Offline Marketing", description: "Field promotions, events and print material.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-mkt-3", departmentId: "dept-marketing", name: "Calls and Meetings", description: "Client interactions, networking meetings and outcomes.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-mkt-4", departmentId: "dept-marketing", name: "Marketing Tasks", description: "General campaign tasks, content deadlines and follow-ups.", isActive: true, createdAt: now, updatedAt: now },

    // Project Management
    { id: "cat-pm-1", departmentId: "dept-pm", name: "Project Activities", description: "Tasks linked to individual projects.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-pm-2", departmentId: "dept-pm", name: "Testing Work", description: "Testing activities, issues, observations and retesting.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-pm-3", departmentId: "dept-pm", name: "Project Follow-ups", description: "Pending work, dependencies, milestones and deadlines.", isActive: true, createdAt: now, updatedAt: now },

    // Research & Development
    { id: "cat-rnd-1", departmentId: "dept-rnd", name: "Market Research", description: "New products, tools, technologies and market trends.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-rnd-2", departmentId: "dept-rnd", name: "New Strategies", description: "New business or operational strategies for evaluation.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-rnd-3", departmentId: "dept-rnd", name: "In-house Operations", description: "Internal process improvement ideas and operational changes.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-rnd-4", departmentId: "dept-rnd", name: "Evaluation and Follow-up", description: "Findings, next steps, decisions and implementation follow-ups.", isActive: true, createdAt: now, updatedAt: now },

    // Business Development
    { id: "cat-bd-1", departmentId: "dept-bd", name: "Growth Opportunities", description: "Opportunities to grow the business.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-bd-2", departmentId: "dept-bd", name: "New Ideas", description: "Ideas and proposals the company may want to implement.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-bd-3", departmentId: "dept-bd", name: "Implementation Tasks", description: "Approved ideas broken into tasks, owners and deadlines.", isActive: true, createdAt: now, updatedAt: now },
    { id: "cat-bd-4", departmentId: "dept-bd", name: "Follow-ups", description: "Discussions, next steps and progress on opportunities.", isActive: true, createdAt: now, updatedAt: now },
  ];

  // 3. Demo Users (Password: Malee@2026)
  const demoPassHash = hashPassword("Malee@2026");
  const users: User[] = [
    {
      id: "user-admin",
      name: "Arjun Mehta",
      email: "admin@maleehouse.com",
      passwordHash: demoPassHash,
      role: "admin",
      departmentId: null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "user-acc-head",
      name: "Priya Nair",
      email: "account@maleehouse.com",
      passwordHash: demoPassHash,
      role: "department_head",
      departmentId: "dept-account",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "user-hr-head",
      name: "Sneha Kapoor",
      email: "hr@maleehouse.com",
      passwordHash: demoPassHash,
      role: "department_head",
      departmentId: "dept-hr",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "user-mkt-head",
      name: "Rohan Verma",
      email: "marketing@maleehouse.com",
      passwordHash: demoPassHash,
      role: "department_head",
      departmentId: "dept-marketing",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "user-pm-head",
      name: "Vikram Joshi",
      email: "projects@maleehouse.com",
      passwordHash: demoPassHash,
      role: "department_head",
      departmentId: "dept-pm",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "user-rnd-emp",
      name: "Ananya Rao",
      email: "rnd@maleehouse.com",
      passwordHash: demoPassHash,
      role: "employee",
      departmentId: "dept-rnd",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "user-bd-emp",
      name: "Kabir Malhotra",
      email: "bd@maleehouse.com",
      passwordHash: demoPassHash,
      role: "employee",
      departmentId: "dept-bd",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  // 4. Sample Meetings & Action Items
  const meetings: Meeting[] = [
    {
      id: "mtg-1",
      departmentId: "dept-pm",
      title: "PWD Irrigation Survey Review",
      date: "2026-11-26",
      attendees: ["Vikram Joshi", "Arjun Mehta", "Field Survey Lead"],
      agenda: "Review drone mapping deliverables and tender submission readiness.",
      discussionNotes: "Topo contours for Sector 4 verified. Billing milestone 2 awaits QA sign-off.",
      decisions: "Submit final tender package by Dec 2 and complete QA retesting.",
      createdById: "user-pm-head",
      isActive: true,
      createdAt: "2026-11-26T10:00:00.000Z",
      updatedAt: "2026-11-26T10:00:00.000Z",
    },
    {
      id: "mtg-2",
      departmentId: "dept-hr",
      title: "Q3 Onboarding & Appraisal Sync",
      date: "2026-11-24",
      attendees: ["Sneha Kapoor", "Arjun Mehta"],
      agenda: "Finalize December onboarding schedule and mid-year feedback forms.",
      discussionNotes: "Two new GIS analysts join Dec 5. Need workstation setup and policy orientation.",
      decisions: "Prepare onboarding checklist and schedule orientation session.",
      createdById: "user-hr-head",
      isActive: true,
      createdAt: "2026-11-24T09:30:00.000Z",
      updatedAt: "2026-11-24T09:30:00.000Z",
    },
    {
      id: "mtg-3",
      departmentId: "dept-marketing",
      title: "December Brand & LinkedIn Campaign",
      date: "2026-11-28",
      attendees: ["Rohan Verma", "Kabir Malhotra"],
      agenda: "Plan case study posts and regional trade expo booth.",
      discussionNotes: "Case study on Irrigation Dept mapping ready for design.",
      decisions: "Publish 3 LinkedIn posts and finalize print brochure.",
      createdById: "user-mkt-head",
      isActive: true,
      createdAt: "2026-11-28T11:00:00.000Z",
      updatedAt: "2026-11-28T11:00:00.000Z",
    },
  ];

  const actionItems: ActionItem[] = [
    {
      id: "ai-1",
      meetingId: "mtg-1",
      departmentId: "dept-pm",
      description: "Complete QA retesting on Sector 4 contour deliverables",
      ownerId: "user-pm-head",
      dueDate: "2026-12-02",
      status: "converted",
      convertedTaskId: "task-4",
      isActive: true,
      createdAt: "2026-11-26T10:30:00.000Z",
      updatedAt: "2026-11-26T10:30:00.000Z",
    },
    {
      id: "ai-2",
      meetingId: "mtg-2",
      departmentId: "dept-hr",
      description: "Send workstation & ID badge request for Dec 5 GIS hires",
      ownerId: "user-hr-head",
      dueDate: "2026-12-03",
      status: "open",
      convertedTaskId: null,
      isActive: true,
      createdAt: "2026-11-24T10:00:00.000Z",
      updatedAt: "2026-11-24T10:00:00.000Z",
    },
    {
      id: "ai-3",
      meetingId: "mtg-3",
      departmentId: "dept-marketing",
      description: "Approve final print proof for Trade Expo brochure",
      ownerId: "user-mkt-head",
      dueDate: "2026-12-04",
      status: "open",
      convertedTaskId: null,
      isActive: true,
      createdAt: "2026-11-28T11:30:00.000Z",
      updatedAt: "2026-11-28T11:30:00.000Z",
    },
  ];

  // 5. Realistic Tasks across FY 2026-27 (Apr - Dec 2026)
  const tasks: Task[] = [
    {
      id: "task-1",
      departmentId: "dept-account",
      categoryId: "cat-acc-1",
      title: "Tender Submission Quotation — PWD Highway Corridor",
      description: "Prepare revised BOQ quotation and verify GST schedule before submission.",
      priority: "urgent",
      status: "in_progress",
      startDate: "2026-11-20",
      dueDate: "2026-12-03",
      followUpDate: "2026-12-01",
      assigneeId: "user-acc-head",
      createdById: "user-admin",
      isActive: true,
      createdAt: "2026-11-20T09:00:00.000Z",
      updatedAt: "2026-11-28T14:00:00.000Z",
    },
    {
      id: "task-2",
      departmentId: "dept-account",
      categoryId: "cat-acc-2",
      title: "Issue Milestone 2 Invoice — Irrigation Dept.",
      description: "Verify survey sign-off certificate and issue tax invoice.",
      priority: "high",
      status: "pending",
      startDate: "2026-11-25",
      dueDate: "2026-11-28", // Overdue relative to Nov 30, 2026!
      followUpDate: "2026-12-01",
      assigneeId: "user-acc-head",
      createdById: "user-acc-head",
      isActive: true,
      createdAt: "2026-11-25T10:00:00.000Z",
      updatedAt: "2026-11-25T10:00:00.000Z",
    },
    {
      id: "task-3",
      departmentId: "dept-hr",
      categoryId: "cat-hr-1",
      title: "Finalize December New Hire Orientation Deck",
      description: "Update safety, IT, and leave policy slides for incoming GIS analysts.",
      priority: "medium",
      status: "pending",
      startDate: "2026-11-27",
      dueDate: "2026-12-05",
      followUpDate: "2026-12-02",
      assigneeId: "user-hr-head",
      createdById: "user-hr-head",
      isActive: true,
      createdAt: "2026-11-27T08:30:00.000Z",
      updatedAt: "2026-11-27T08:30:00.000Z",
    },
    {
      id: "task-4",
      departmentId: "dept-pm",
      categoryId: "cat-pm-2",
      title: "Complete QA retesting on Sector 4 contour deliverables",
      description: "Converted from PWD Irrigation Survey Review meeting action item.",
      priority: "high",
      status: "in_progress",
      startDate: "2026-11-26",
      dueDate: "2026-12-02",
      followUpDate: "2026-12-01",
      assigneeId: "user-pm-head",
      createdById: "user-pm-head",
      projectName: "Irrigation Dept Mapping",
      meetingId: "mtg-1",
      actionItemId: "ai-1",
      isActive: true,
      createdAt: "2026-11-26T10:35:00.000Z",
      updatedAt: "2026-11-29T12:00:00.000Z",
    },
    {
      id: "task-5",
      departmentId: "dept-pm",
      categoryId: "cat-pm-1",
      title: "Deliver Orthophoto Tiles — Smart City Phase II",
      description: "Process UAV imagery and upload GeoTIFF tiles to client portal.",
      priority: "high",
      status: "completed",
      startDate: "2026-10-05",
      dueDate: "2026-10-25",
      assigneeId: "user-pm-head",
      createdById: "user-admin",
      projectName: "Smart City Phase II",
      isActive: true,
      createdAt: "2026-10-05T09:00:00.000Z",
      updatedAt: "2026-10-24T17:00:00.000Z",
    },
    {
      id: "task-6",
      departmentId: "dept-pm",
      categoryId: "cat-pm-3",
      title: "Resolve Ground Control Point Discrepancy",
      description: "Re-survey 3 benchmark stations along Zone B.",
      priority: "medium",
      status: "on_hold",
      startDate: "2026-11-10",
      dueDate: "2026-12-10",
      assigneeId: "user-pm-head",
      createdById: "user-pm-head",
      projectName: "Irrigation Dept Mapping",
      isActive: true,
      createdAt: "2026-11-10T11:00:00.000Z",
      updatedAt: "2026-11-22T15:00:00.000Z",
    },
    {
      id: "task-7",
      departmentId: "dept-marketing",
      categoryId: "cat-mkt-1",
      title: "Publish Irrigation Mapping Case Study on LinkedIn",
      description: "Include before/after DEM visuals and client quote.",
      priority: "medium",
      status: "pending",
      startDate: "2026-11-28",
      dueDate: "2026-12-06",
      followUpDate: "2026-12-03",
      assigneeId: "user-mkt-head",
      createdById: "user-mkt-head",
      isActive: true,
      createdAt: "2026-11-28T12:00:00.000Z",
      updatedAt: "2026-11-28T12:00:00.000Z",
    },
    {
      id: "task-8",
      departmentId: "dept-rnd",
      categoryId: "cat-rnd-1",
      title: "Evaluate LiDAR Point-Cloud Auto-Classification Tools",
      description: "Benchmark 3 open-source and commercial classifiers on urban corridor data.",
      priority: "medium",
      status: "in_progress",
      startDate: "2026-11-15",
      dueDate: "2026-12-12",
      followUpDate: "2026-12-05",
      assigneeId: "user-rnd-emp",
      createdById: "user-admin",
      isActive: true,
      createdAt: "2026-11-15T10:00:00.000Z",
      updatedAt: "2026-11-27T16:00:00.000Z",
    },
    {
      id: "task-9",
      departmentId: "dept-bd",
      categoryId: "cat-bd-1",
      title: "Follow up on Municipal GIS Partnership Proposal",
      description: "Schedule demo with Municipal Commissioner's technical committee.",
      priority: "high",
      status: "pending",
      startDate: "2026-11-18",
      dueDate: "2026-11-25", // Overdue relative to Nov 30, 2026!
      followUpDate: "2026-12-01",
      assigneeId: "user-bd-emp",
      createdById: "user-bd-emp",
      isActive: true,
      createdAt: "2026-11-18T09:00:00.000Z",
      updatedAt: "2026-11-22T10:00:00.000Z",
    },
    // Historical months (Apr - Sep 2026) so FY 2026-27 charts look populated
    {
      id: "task-10",
      departmentId: "dept-account",
      categoryId: "cat-acc-4",
      title: "Q1 GST Reconciliation & Audit Pack",
      priority: "high",
      status: "completed",
      startDate: "2026-04-05",
      dueDate: "2026-04-22",
      assigneeId: "user-acc-head",
      createdById: "user-admin",
      isActive: true,
      createdAt: "2026-04-05T09:00:00.000Z",
      updatedAt: "2026-04-21T16:00:00.000Z",
    },
    {
      id: "task-11",
      departmentId: "dept-hr",
      categoryId: "cat-hr-1",
      title: "Annual Field Safety Certification Drive",
      priority: "medium",
      status: "completed",
      startDate: "2026-05-10",
      dueDate: "2026-05-28",
      assigneeId: "user-hr-head",
      createdById: "user-hr-head",
      isActive: true,
      createdAt: "2026-05-10T09:00:00.000Z",
      updatedAt: "2026-05-27T17:00:00.000Z",
    },
    {
      id: "task-12",
      departmentId: "dept-marketing",
      categoryId: "cat-mkt-2",
      title: "Regional Infrastructure Summit Booth Setup",
      priority: "high",
      status: "completed",
      startDate: "2026-06-02",
      dueDate: "2026-06-20",
      assigneeId: "user-mkt-head",
      createdById: "user-mkt-head",
      isActive: true,
      createdAt: "2026-06-02T09:00:00.000Z",
      updatedAt: "2026-06-19T18:00:00.000Z",
    },
    {
      id: "task-13",
      departmentId: "dept-rnd",
      categoryId: "cat-rnd-3",
      title: "Automate Drone Flight Log Ingestion",
      priority: "medium",
      status: "completed",
      startDate: "2026-07-08",
      dueDate: "2026-07-29",
      assigneeId: "user-rnd-emp",
      createdById: "user-rnd-emp",
      isActive: true,
      createdAt: "2026-07-08T09:00:00.000Z",
      updatedAt: "2026-07-28T15:00:00.000Z",
    },
    {
      id: "task-14",
      departmentId: "dept-bd",
      categoryId: "cat-bd-2",
      title: "Draft Solar Farm Corridor Mapping Pitch",
      priority: "medium",
      status: "completed",
      startDate: "2026-08-04",
      dueDate: "2026-08-24",
      assigneeId: "user-bd-emp",
      createdById: "user-bd-emp",
      isActive: true,
      createdAt: "2026-08-04T09:00:00.000Z",
      updatedAt: "2026-08-23T16:00:00.000Z",
    },
    {
      id: "task-15",
      departmentId: "dept-pm",
      categoryId: "cat-pm-1",
      title: "Baseline Control Network — Smart City Phase II",
      priority: "high",
      status: "completed",
      startDate: "2026-09-01",
      dueDate: "2026-09-22",
      assigneeId: "user-pm-head",
      createdById: "user-pm-head",
      projectName: "Smart City Phase II",
      isActive: true,
      createdAt: "2026-09-01T09:00:00.000Z",
      updatedAt: "2026-09-21T17:00:00.000Z",
    },
  ];

  const subtasks: Subtask[] = [
    {
      id: "sub-1",
      taskId: "task-1",
      title: "Cross-check unit rates with latest PWD schedule",
      isCompleted: true,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "sub-2",
      taskId: "task-1",
      title: "Obtain digital signature & EMD receipt",
      isCompleted: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "sub-3",
      taskId: "task-4",
      title: "Verify 0.5m contour intervals in Sector 4B",
      isCompleted: true,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const taskNotes: TaskNote[] = [
    {
      id: "note-1",
      taskId: "task-1",
      authorId: "user-acc-head",
      content: "Rates verified with procurement; awaiting final EMD challan.",
      statusSnapshot: "in_progress",
      isActive: true,
      createdAt: "2026-11-28T14:00:00.000Z",
      updatedAt: "2026-11-28T14:00:00.000Z",
    },
  ];

  const taskHistory: TaskHistory[] = [
    {
      id: "hist-1",
      taskId: "task-1",
      actorId: "user-admin",
      action: "created",
      details: "Created task under Account / Quotation Tasks.",
      createdAt: "2026-11-20T09:00:00.000Z",
      updatedAt: "2026-11-20T09:00:00.000Z",
    },
    {
      id: "hist-2",
      taskId: "task-1",
      actorId: "user-acc-head",
      action: "status_changed",
      details: "Status changed from Pending to In Progress.",
      createdAt: "2026-11-28T14:00:00.000Z",
      updatedAt: "2026-11-28T14:00:00.000Z",
    },
    {
      id: "hist-3",
      taskId: "task-4",
      actorId: "user-pm-head",
      action: "converted_from_meeting",
      details: "Converted from meeting 'PWD Irrigation Survey Review'.",
      createdAt: "2026-11-26T10:35:00.000Z",
      updatedAt: "2026-11-26T10:35:00.000Z",
    },
  ];

  await writeCollection("departments", departments);
  await writeCollection("categories", categories);
  await writeCollection("users", []);
  await writeCollection("meetings", meetings);
  await writeCollection("action_items", actionItems);
  await writeCollection("tasks", tasks);
  await writeCollection("subtasks", subtasks);
  await writeCollection("task_notes", taskNotes);
  await writeCollection("task_history", taskHistory);
  await writeCollection("attachments", []);
  await writeSettings({
    financialYearStartMonth: 4,
    allowAllDepartmentsVisible: false,
    whoCanAssign: "all_in_department",
    requireMeetingApproval: false,
  });

  // Write tracked seed-example.json for documentation/reference
  const seedExamplePath = path.join(getDataDir(), "seed-example.json");
  await fs.writeFile(
    seedExamplePath,
    JSON.stringify(
      {
        note: "Example structure generated by `npm run seed`. Actual runtime JSON files live in /data/ and are gitignored.",
        departments: departments.map((d) => ({ id: d.id, slug: d.slug, name: d.name })),
        demoCredentials: {
          password: "Malee@2026",
          accounts: users.map((u) => ({ email: u.email, role: u.role })),
        },
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log(
    `Seeded MaleeHouse_TaskHub data in ${getDataDir()} (${departments.length} departments, ${categories.length} categories, ${users.length} users, ${tasks.length} tasks, ${meetings.length} meetings).`
  );
}

if (
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("seed.ts")
) {
  runSeed().catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
}
