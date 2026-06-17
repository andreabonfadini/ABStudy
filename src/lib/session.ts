import { auth } from "./auth";
import { NextResponse } from "next/server";

export async function getSessionUser() {
  const session = await auth();
  if (!session?.user?.id) return null;
  return session.user;
}

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) return null;
  return user;
}

export function unauthorized() {
  return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
}
