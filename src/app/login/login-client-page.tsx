"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { Label } from "@/src/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";
import { login } from "@/src/services/auth-service";

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  OAuthSignin: "Could not start Microsoft sign-in. Please try again.",
  OAuthCallback: "Microsoft sign-in was cancelled or failed.",
  OAuthCreateAccount: "Unable to create your account from Microsoft.",
  AccessDenied: "Your Microsoft account is not authorized to access this app.",
  Configuration: "Authentication is misconfigured. Contact an administrator.",
  Verification: "The sign-in link is no longer valid.",
  CredentialsSignin: "Invalid username or password.",
  Default: "Something went wrong signing you in. Please try again.",
};

export default function LoginClientPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/";
  const authError = searchParams.get("error");

  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const displayError =
    errorMessage ||
    (authError
      ? AUTH_ERROR_MESSAGES[authError] ?? AUTH_ERROR_MESSAGES.Default
      : "");

  const handleCredentialsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage("");

    try {
      const res = await login(username, password);
      if (!res.success) {
        setErrorMessage(res.message || "Invalid username or password.");
        setIsLoading(false);
        return;
      }

      // Synchronize with NextAuth session
      const nextAuthRes = await signIn("credentials", {
        username,
        password,
        redirect: false,
        callbackUrl,
      });

      if (nextAuthRes?.error) {
        setErrorMessage(
          AUTH_ERROR_MESSAGES[nextAuthRes.error] || "Failed to create session."
        );
        setIsLoading(false);
        return;
      }

      router.push(callbackUrl);
      router.refresh();
    } catch (err) {
      console.error("Login error:", err);
      setErrorMessage("An unexpected error occurred. Please try again.");
      setIsLoading(false);
    }
  };

  const handleMicrosoftLogin = async () => {
    setIsLoading(true);
    setErrorMessage("");
    await signIn("microsoft-entra-id", { callbackUrl });
  };

  return (
    <div
      className="flex flex-col items-center justify-center h-full w-full p-4"
      suppressHydrationWarning
    >
      <Card className="w-full max-w-sm shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl">Sign in</CardTitle>
          <CardDescription>
            Enter your credentials or continue with Microsoft SSO.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {displayError && (
            <div className="text-sm font-medium text-destructive text-center">
              {displayError}
            </div>
          )}

          <form onSubmit={handleCredentialsLogin} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                name="username"
                type="text"
                placeholder="Enter your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                disabled={isLoading}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                disabled={isLoading}
              />
            </div>
            <Button className="w-full" type="submit" disabled={isLoading}>
              {isLoading ? "Signing in..." : "Sign in"}
            </Button>
          </form>

          <div className="relative my-1">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">
                Or continue with
              </span>
            </div>
          </div>
        </CardContent>
        <CardFooter>
          <Button
            variant="outline"
            className="w-full"
            type="button"
            onClick={handleMicrosoftLogin}
            disabled={isLoading}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 21 21"
              className="mr-2 h-4 w-4"
            >
              <rect x="1" y="1" width="9" height="9" fill="#f25022" />
              <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
              <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
              <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
            </svg>
            {isLoading ? "Redirecting to Microsoft..." : "Continue with Microsoft"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
