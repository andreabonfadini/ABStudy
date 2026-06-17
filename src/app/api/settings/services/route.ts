import { NextResponse } from "next/server";
import { getAllServicesStatus } from "@/lib/services-health";
import { requireUser, unauthorized } from "@/lib/session";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();

  const services = await getAllServicesStatus();
  return NextResponse.json({ services, checkedAt: new Date().toISOString() });
}
