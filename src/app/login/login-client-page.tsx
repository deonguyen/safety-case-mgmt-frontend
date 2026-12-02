"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/src/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  OAuthSignin: "Could not start Microsoft sign-in. Please try again.",
  OAuthCallback: "Microsoft sign-in was cancelled or failed.",
  OAuthCreateAccount: "Unable to create your account from Microsoft.",
  AccessDenied: "Your Microsoft account is not authorized to access this app.",
  Configuration: "Authentication is misconfigured. Contact an administrator.",
  Verification: "The sign-in link is no longer valid.",
  SessionExpired: "Your session has expired. Please sign in again.",
  RefreshAccessTokenError: "Your session has expired. Please sign in again.",
  Default: "Something went wrong signing you in. Please try again.",
};

export default function LoginClientPage() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/";
  const authError = searchParams.get("error");
  const [isLoading, setIsLoading] = useState(false);

  const errorMessage = authError
    ? AUTH_ERROR_MESSAGES[authError] ?? AUTH_ERROR_MESSAGES.Default
    : "";

  const handleMicrosoftLogin = async () => {
    setIsLoading(true);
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
            Use your Microsoft work or school account to continue.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 pb-4">
          {errorMessage && (
            <div className="text-sm font-medium text-red-500 dark:text-red-400 text-center">
              {errorMessage}
            </div>
          )}
        </CardContent>
        <CardFooter>
          <Button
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
            {isLoading ? "Redirecting to Microsoft..." : "Sign in with Microsoft"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
