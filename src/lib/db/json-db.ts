import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { AppSettings, BaseRecord } from "@/types/domain";

export type CollectionName =
  | "users"
  | "departments"
  | "categories"
  | "tasks"
  | "subtasks"
  | "task_notes"
  | "task_history"
  | "meetings"
  | "action_items"
  | "attachments"
  | "leads"
  | "lead_activities"
  | "employees"
  | "companies"
  | "recurring_tasks";

const fileLocks = new Map<string, Promise<unknown>>();
const ensuredDirs = new Set<string>();
const ensuredFiles = new Set<string>();

function assertServerSide(): void {
  if (typeof window !== "undefined") {
    throw new Error(
      "json-db is server-side only and cannot be imported in client components."
    );
  }
}

export function getDataDir(): string {
  assertServerSide();
  if (process.env.MALEEHOUSE_DATA_DIR) {
    return path.resolve(process.env.MALEEHOUSE_DATA_DIR);
  }
  if (process.env.VERCEL) {
    return "/tmp/maleehouse-data";
  }
  return path.join(process.cwd(), "data");
}

export function getUploadsDir(): string {
  return path.join(getDataDir(), "uploads");
}

function getFilePath(name: string): string {
  return path.join(getDataDir(), `${name}.json`);
}

/**
 * Serializes operations on a per-file mutex queue so concurrent writes never
 * interleave or corrupt JSON files.
 */
async function withFileLock<T>(
  filePath: string,
  fn: () => Promise<T>
): Promise<T> {
  const prev = fileLocks.get(filePath) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });

  const tail = prev.then(() => current);
  fileLocks.set(filePath, tail);

  try {
    await prev;
    return await fn();
  } finally {
    release();
    if (fileLocks.get(filePath) === tail) {
      fileLocks.delete(filePath);
    }
  }
}

async function ensureDir(dirPath: string): Promise<void> {
  if (ensuredDirs.has(dirPath)) return;
  await fs.mkdir(dirPath, { recursive: true });
  ensuredDirs.add(dirPath);
}

/**
 * Writes JSON atomically via a temporary file in the same directory followed by rename.
 */
async function atomicWriteJson(
  filePath: string,
  data: unknown
): Promise<void> {
  await ensureDir(path.dirname(filePath));
  const tempPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  const payload = JSON.stringify(data, null, 2);
  await fs.writeFile(tempPath, payload, "utf-8");
  await fs.rename(tempPath, filePath);
  ensuredFiles.add(filePath);
}

function getDefaultDepartments() {
  const now = new Date().toISOString();
  return [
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
}

async function ensureCollectionFile(
  filePath: string,
  name?: CollectionName
): Promise<void> {
  if (ensuredFiles.has(filePath)) return;
  try {
    await fs.access(filePath);
    ensuredFiles.add(filePath);
  } catch {
    const initial =
      name === "departments"
        ? getDefaultDepartments()
        : [];
    await atomicWriteJson(filePath, initial);
  }
}

export async function readCollection<T>(name: CollectionName): Promise<T[]> {
  assertServerSide();
  const filePath = getFilePath(name);
  await ensureDir(getDataDir());
  await ensureCollectionFile(filePath, name);

  const raw = await fs.readFile(filePath, "utf-8");
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export async function writeCollection<T>(
  name: CollectionName,
  items: T[]
): Promise<T[]> {
  assertServerSide();
  const filePath = getFilePath(name);
  return withFileLock(filePath, async () => {
    await atomicWriteJson(filePath, items);
    return items;
  });
}

export async function getById<T extends BaseRecord>(
  name: CollectionName,
  id: string
): Promise<T | null> {
  const items = await readCollection<T>(name);
  return items.find((item) => item.id === id) ?? null;
}

export async function createRecord<T extends BaseRecord>(
  name: CollectionName,
  data: Omit<T, "id" | "createdAt" | "updatedAt"> & { id?: string }
): Promise<T> {
  assertServerSide();
  const filePath = getFilePath(name);

  return withFileLock(filePath, async () => {
    await ensureDir(getDataDir());
    await ensureCollectionFile(filePath, name);
    const raw = await fs.readFile(filePath, "utf-8");
    const items: T[] = Array.isArray(JSON.parse(raw)) ? JSON.parse(raw) : [];

    const now = new Date().toISOString();
    const record = {
      ...data,
      id: data.id ?? randomUUID(),
      createdAt: now,
      updatedAt: now,
    } as T;

    items.push(record);
    await atomicWriteJson(filePath, items);
    return record;
  });
}

export async function updateRecord<T extends BaseRecord>(
  name: CollectionName,
  id: string,
  patch: Partial<Omit<T, "id" | "createdAt">>
): Promise<T | null> {
  assertServerSide();
  const filePath = getFilePath(name);

  return withFileLock(filePath, async () => {
    await ensureDir(getDataDir());
    await ensureCollectionFile(filePath, name);
    const raw = await fs.readFile(filePath, "utf-8");
    const items: T[] = Array.isArray(JSON.parse(raw)) ? JSON.parse(raw) : [];

    const index = items.findIndex((item) => item.id === id);
    if (index === -1) return null;

    const updated: T = {
      ...items[index],
      ...patch,
      id,
      updatedAt: new Date().toISOString(),
    };
    items[index] = updated;
    await atomicWriteJson(filePath, items);
    return updated;
  });
}

export async function softDeleteRecord<T extends BaseRecord>(
  name: CollectionName,
  id: string
): Promise<T | null> {
  return updateRecord<T>(name, id, { isActive: false } as Partial<
    Omit<T, "id" | "createdAt">
  >);
}

export async function deleteRecord<T extends BaseRecord>(
  name: CollectionName,
  id: string
): Promise<T | null> {
  assertServerSide();
  const filePath = getFilePath(name);

  return withFileLock(filePath, async () => {
    await ensureDir(getDataDir());
    await ensureCollectionFile(filePath, name);
    const raw = await fs.readFile(filePath, "utf-8");
    const items: T[] = Array.isArray(JSON.parse(raw)) ? JSON.parse(raw) : [];

    const index = items.findIndex((item) => item.id === id);
    if (index === -1) return null;

    const [removed] = items.splice(index, 1);
    await atomicWriteJson(filePath, items);
    return removed;
  });
}

export async function queryRecords<T>(
  name: CollectionName,
  predicate: (item: T) => boolean
): Promise<T[]> {
  const items = await readCollection<T>(name);
  return items.filter(predicate);
}

const DEFAULT_SETTINGS: AppSettings = {
  id: "default",
  financialYearStartMonth: 4,
  allowAllDepartmentsVisible: false,
  whoCanAssign: "all_in_department",
  requireMeetingApproval: false,
  updatedAt: new Date().toISOString(),
};

export async function readSettings(): Promise<AppSettings> {
  assertServerSide();
  const filePath = getFilePath("settings");
  await ensureDir(getDataDir());

  try {
    await fs.access(filePath);
    const raw = await fs.readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    await atomicWriteJson(filePath, DEFAULT_SETTINGS);
    return DEFAULT_SETTINGS;
  }
}

export async function writeSettings(
  patch: Partial<Omit<AppSettings, "id">>
): Promise<AppSettings> {
  assertServerSide();
  const filePath = getFilePath("settings");
  return withFileLock(filePath, async () => {
    const current = await readSettings();
    const next: AppSettings = {
      ...current,
      ...patch,
      id: "default",
      updatedAt: new Date().toISOString(),
    };
    await atomicWriteJson(filePath, next);
    return next;
  });
}
