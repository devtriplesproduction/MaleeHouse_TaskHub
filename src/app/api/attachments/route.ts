import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import {
  createRecord,
  getById,
  getUploadsDir,
  readCollection,
  softDeleteRecord,
} from "@/lib/db/json-db";
import type { Attachment, TaskHistory } from "@/types/domain";

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const taskId = String(formData.get("taskId") ?? "");

  if (!(file instanceof File) || !taskId) {
    return NextResponse.json(
      { error: "File and taskId are required." },
      { status: 400 }
    );
  }

  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json(
      { error: "File size must be under 10 MB." },
      { status: 400 }
    );
  }

  const uploadsDir = getUploadsDir();
  await fs.mkdir(uploadsDir, { recursive: true });

  const safeExt = path.extname(file.name).replace(/[^a-zA-Z0-9.]/g, "");
  const storedName = `${randomUUID()}${safeExt}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(uploadsDir, storedName), buffer);

  const attachment = await createRecord<Attachment>("attachments", {
    taskId,
    fileName: file.name,
    storedName,
    mimeType: file.type || "application/octet-stream",
    sizeBytes: file.size,
    uploadedById: session.userId,
    isActive: true,
  });

  await createRecord<TaskHistory>("task_history", {
    taskId,
    actorId: session.userId,
    action: "attachment_added",
    details: `Uploaded attachment "${file.name}".`,
  });

  return NextResponse.json({ ok: true, attachment });
}

export async function GET(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const taskId = request.nextUrl.searchParams.get("taskId");
  if (taskId) {
    const all = await readCollection<Attachment>("attachments");
    const attachments = all
      .filter((a) => a.taskId === taskId && a.isActive !== false)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return NextResponse.json({ ok: true, attachments });
  }

  const id = request.nextUrl.searchParams.get("id");
  const inline = request.nextUrl.searchParams.get("inline") === "1";
  if (!id) {
    return NextResponse.json({ error: "Missing attachment id" }, { status: 400 });
  }

  const attachment = await getById<Attachment>("attachments", id);
  if (!attachment || attachment.isActive === false) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  const filePath = path.join(getUploadsDir(), path.basename(attachment.storedName));
  try {
    const fileBuffer = await fs.readFile(filePath);
    const disposition = inline ? "inline" : "attachment";
    return new NextResponse(fileBuffer, {
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Disposition": `${disposition}; filename="${attachment.fileName.replace(/"/g, "")}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "File missing on disk" }, { status: 404 });
  }
}

export async function DELETE(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing attachment id" }, { status: 400 });
  }

  const attachment = await getById<Attachment>("attachments", id);
  if (!attachment || attachment.isActive === false) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  await softDeleteRecord<Attachment>("attachments", id);
  await createRecord<TaskHistory>("task_history", {
    taskId: attachment.taskId,
    actorId: session.userId,
    action: "attachment_removed",
    details: `Removed attachment "${attachment.fileName}".`,
  });

  return NextResponse.json({ ok: true });
}
