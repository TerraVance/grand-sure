import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const secret = process.env.AUTH_SECRET;

  if (!pathname.startsWith("/admin")) {
    return NextResponse.next();
  }

  // Fail closed in production if auth is misconfigured.
  if (!secret && process.env.NODE_ENV === "production") {
    return new NextResponse("Auth is not configured", { status: 500 });
  }

  if (pathname === "/admin/login") {
    const token = await getToken({ req: request, secret });
    if (token) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    return NextResponse.next();
  }

  const token = await getToken({ req: request, secret });
  if (!token) {
    const login = new URL("/admin/login", request.url);
    login.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(login);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
