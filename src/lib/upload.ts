import path from "path";
import { mkdir, writeFile } from "fs/promises";

const UPLOAD_DIR =
  process.env.UPLOAD_DIR?.trim() || path.join(process.cwd(), "uploads");

export async function savePdfFile(
  file: File,
  courseId: string
): Promise<{ filePath: string; originalName: string }> {
  const courseDir = path.join(UPLOAD_DIR, courseId);
  await mkdir(courseDir, { recursive: true });

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const fileName = `${Date.now()}-${safeName}`;
  const filePath = path.join(courseDir, fileName);

  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(filePath, buffer);

  return { filePath, originalName: file.name };
}

export function getUploadDir() {
  return UPLOAD_DIR;
}
