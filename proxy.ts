// proxy.ts
import { auth } from "@/auth"
import { NextResponse } from "next/server"

export const proxy = auth((request) => {
  const hasAccessToken = !!request.cookies.get("accessToken")?.value
  const isSessionExpired = !!request.auth?.error
  const isLoggedIn = !isSessionExpired && (!!request.auth || hasAccessToken)

  const publicRoutes = ["/login", "/api/health", "/api/auth"]
  const isPublicRoute = publicRoutes.some(
    (route) => request.nextUrl.pathname === route || request.nextUrl.pathname.startsWith(`${route}/`)
  )
  const isLoginRoute = request.nextUrl.pathname === "/login"
  
  // Gate every non-login route: send unauthenticated visitors to /login
  if (!isPublicRoute && !isLoggedIn) {
    const loginUrl = new URL("/login", request.nextUrl)
    loginUrl.searchParams.set(
      "callbackUrl",
      request.nextUrl.pathname + request.nextUrl.search,
    )
    if (isSessionExpired) {
      loginUrl.searchParams.set("error", request.auth?.error ?? "SessionExpired")
    }
    const redirectResponse = NextResponse.redirect(loginUrl)
    if (isSessionExpired) {
      redirectResponse.cookies.delete("accessToken")
      redirectResponse.cookies.delete("refreshToken")
      redirectResponse.cookies.delete("user_id")
      redirectResponse.cookies.delete("username")
    }
    return redirectResponse
  }

  // If an already-authenticated user hits /login, bounce them to the app
  if (isLoginRoute && isLoggedIn) {
    return NextResponse.redirect(new URL("/", request.nextUrl))
  }

  const response = NextResponse.next()
  if (isLoginRoute && isSessionExpired) {
    response.cookies.delete("accessToken")
    response.cookies.delete("refreshToken")
    response.cookies.delete("user_id")
    response.cookies.delete("username")
  }
  return response
})

// Exclude static assets, images, and the auth API routes themselves
export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
}
