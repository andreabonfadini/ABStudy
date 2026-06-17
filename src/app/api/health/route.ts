import { NextResponse } from "next/server";
import { checkDatabase } from "@/lib/services-health";

export async function GET() {
  const db = await checkDatabase();
  return NextResponse.json({
    ok: db.status === "online",
    database: db.status,
  });
}
