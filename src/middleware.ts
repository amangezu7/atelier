import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL, isSupabase } from "@/lib/supabase/config";

/**
 * Supabase mode only: refresh the auth session on every request and send
 * signed-out visitors to /login. API routes answer 401 themselves.
 */
export async function middleware(req: NextRequest) {
  if (!isSupabase() || !SUPABASE_URL || !SUPABASE_KEY) return NextResponse.next();
  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) req.cookies.set(name, value);
        res = NextResponse.next({ request: req });
        for (const { name, value, options } of list) res.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  const path = req.nextUrl.pathname;
  const isPublic = path.startsWith("/login") || path.startsWith("/auth/") || path.startsWith("/api/");
  if (!data.user && !isPublic) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = path === "/" ? "" : `?next=${encodeURIComponent(path + req.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  if (data.user && path === "/login") return NextResponse.redirect(new URL("/", req.url));
  return res;
}

export const config = {
  // Static assets (incl. home-screen icons and manifest) must load without a session.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|seed/|icons/|apple-icon|manifest.webmanifest).*)"],
};
