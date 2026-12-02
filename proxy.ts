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
    // console.log("NEXT_PUBLIC_AUTH_SECRET: " + process.env.NEXT_PUBLIC_AUTH_SECRET);
    // console.log("NEXT_PUBLIC_AUTH_TRUST_HOST: " + process.env.NEXT_PUBLIC_AUTH_TRUST_HOST);
    // console.log("NEXT_PUBLIC_AUTH_URL: " + process.env.NEXT_PUBLIC_AUTH_URL);
    // console.log("NEXT_PUBLIC_AZURE_CLIENT_ID: " + process.env.NEXT_PUBLIC_AZURE_CLIENT_ID);
    // console.log("NEXT_PUBLIC_AZURE_CLIENT_SECRET: " + process.env.NEXT_PUBLIC_AZURE_CLIENT_SECRET);
    // console.log("NEXT_PUBLIC_AZURE_TENANT_ID: " + process.env.NEXT_PUBLIC_AZURE_TENANT_ID);
    // console.log("DJANGO_API_HOST: " + process.env.DJANGO_API_HOST);
    // console.log("NEXT_PUBLIC_OAUTH_GOOGLE_CLIENT_ID: " + process.env.NEXT_PUBLIC_OAUTH_GOOGLE_CLIENT_ID);
    // console.log("DJANGO_API_HOST: " + process.env.DJANGO_API_HOST);
    // console.log("DJANGO_API_HOST: " + process.env.DJANGO_API_HOST);
    
    const loginUrl = new URL("/login", request.nextUrl)
    loginUrl.searchParams.set(
      "callbackUrl",
      request.nextUrl.pathname + request.nextUrl.search,
    )
    if (isSessionExpired) {
      loginUrl.searchParams.set("error", "SessionExpired")
    }
    return NextResponse.redirect(loginUrl)
  }

  // If an already-authenticated user hits /login, bounce them to the app
  if (isLoginRoute && isLoggedIn) {
    return NextResponse.redirect(new URL("/", request.nextUrl))
  }

  return NextResponse.next()
})

// Exclude static assets, images, and the auth API routes themselves
export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
}
