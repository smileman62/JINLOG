import { NextResponse, type NextRequest } from "next/server";
import {
  LANDING_HERO_COOKIE,
  LANDING_HERO_HEADER,
} from "@/lib/blog/landing-hero-session";

export function middleware(request: NextRequest) {
  const existing = request.cookies.get(LANDING_HERO_COOKIE)?.value;
  const seed = existing ?? String(Math.floor(Math.random() * 1_000_000));

  const headers = new Headers(request.headers);
  headers.set(LANDING_HERO_HEADER, seed);

  const response = NextResponse.next({
    request: { headers },
  });

  if (!existing) {
    response.cookies.set(LANDING_HERO_COOKIE, seed, {
      path: "/",
      sameSite: "lax",
    });
  }

  return response;
}

export const config = {
  matcher: ["/blog", "/blog/:path*"],
};
