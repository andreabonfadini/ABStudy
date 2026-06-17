import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  const token = await getToken({
    req: request,
    secret: process.env.AUTH_SECRET,
  });
  const isLoggedIn = !!token;
  const { pathname } = request.nextUrl;

  const isAuthPage = pathname === "/login" || pathname === "/register";
  const isProtected =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/courses") ||
    pathname.startsWith("/reader") ||
    pathname.startsWith("/settings") ||
    pathname.startsWith("/setup") ||
    pathname.startsWith("/users") ||
    pathname.startsWith("/api/courses") ||
    pathname.startsWith("/api/pdfs") ||
    pathname.startsWith("/api/lessons") ||
    pathname.startsWith("/api/settings") ||
    pathname.startsWith("/api/setup") ||
    pathname.startsWith("/api/users");

  if (isProtected && !isLoggedIn) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (isAuthPage && isLoggedIn) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/courses/:path*",
    "/reader/:path*",
    "/settings/:path*",
    "/setup/:path*",
    "/users/:path*",
    "/api/courses/:path*",
    "/api/pdfs/:path*",
    "/api/lessons/:path*",
    "/api/settings/:path*",
    "/api/setup/:path*",
    "/api/users/:path*",
    "/login",
    "/register",
  ],
};
