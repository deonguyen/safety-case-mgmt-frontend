// proxy.ts
import { auth } from "@/auth"
import { NextResponse } from "next/server"

export const proxy = auth((request) => {
  const isLoggedIn = !!request.auth

  const publicRoutes = ["/login", "/api/health", "/api/auth"]
  const isPublicRoute = publicRoutes.some(
    (route) => request.nextUrl.pathname === route || request.nextUrl.pathname.startsWith(`${route}/`)
  )
  
  // Gate every non-login route: send unauthenticated visitors to /login
  if (!isPublicRoute && !isLoggedIn) {
    const loginUrl = new URL("/login", request.nextUrl)
    loginUrl.searchParams.set(
      "callbackUrl",
      request.nextUrl.pathname + request.nextUrl.search,
    )

    return NextResponse.redirect(loginUrl)
  }

  // If an already-authenticated user hits /login, bounce them to the app
  if (isPublicRoute && isLoggedIn) {
    return NextResponse.redirect(new URL("/", request.nextUrl))
  }

  return NextResponse.next()
})

// Exclude static assets, images, and the auth API routes themselves
export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
}
