import { NextResponse, type NextRequest } from "next/server";

const sessionCookie = "oluso_session";

export function proxy(request: NextRequest) {
  const signedIn = request.cookies.has(sessionCookie);
  const { pathname } = request.nextUrl;
  const authPage = pathname === "/sign-in" || pathname === "/sign-up";
  if (!signedIn && !authPage) {
    const url = new URL("/sign-in", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon.svg).*)"]
};
