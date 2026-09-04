import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "studyos_session";

/**
 * Fast edge guard: bounces obviously-unauthenticated visitors away from the
 * app shell before any RSC work happens. The real authorisation check still
 * runs server-side in the layout/actions — this is just a cheap first pass.
 */
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/practice",
  "/learn",
  "/planner",
  "/analytics",
  "/tools",
  "/profile",
  "/settings",
  "/admin",
  "/more",
  "/onboarding",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  if (!hasSession && PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname === "/dashboard" ? "" : `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|icons|sw.js|manifest.webmanifest|favicon.ico).*)"],
};
