import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth";

/* -------------------------------------------------------------------------- */
/*            Gatekeeper: every page and API call needs a valid session         */
/* -------------------------------------------------------------------------- */

const PUBLIC_PATHS = ["/login", "/api/auth/login"];
// Staff/guest tickets: protected by the unguessable token in the URL, not a session.
const PUBLIC_PREFIXES = ["/t/", "/ticket/", "/api/public/"];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);

  if (PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) return NextResponse.next();

  if (PUBLIC_PATHS.includes(pathname)) {
    if (session && pathname === "/login") return NextResponse.redirect(new URL("/", req.url));
    return NextResponse.next();
  }

  if (!session) {
    if (isApi) {
      return NextResponse.json(
        { error: "Your session has expired. Please sign in again." },
        { status: 401 },
      );
    }
    const login = new URL("/login", req.url);
    if (pathname !== "/") login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }

  const isAdminArea = pathname.startsWith("/admin") || pathname.startsWith("/api/admin");
  if (isAdminArea && session.role !== "admin") {
    if (isApi) return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    return NextResponse.redirect(new URL("/", req.url));
  }

  return NextResponse.next();
}

export const config = {
  // Skip static assets; everything else (pages + API) goes through the check.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|logo.png|logo-white.png).*)"],
};
