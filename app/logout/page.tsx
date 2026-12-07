"use client";

import { useEffect, useRef } from "react";
import { signOut } from "next-auth/react";
import { logout } from "@/src/services/auth-service";

export default function LogoutPage() {
  const isLoggingOut = useRef(false);

  useEffect(() => {
    if (isLoggingOut.current) return;
    isLoggingOut.current = true;

    const handleLogout = async () => {
      try {
        await logout();
      } catch (error) {
        console.error("Failed to clean up backend session during logout:", error);
      } finally {
        await signOut({ callbackUrl: "/login" });
      }
    };

    handleLogout();
  }, []);

  return (
    <div className="flex h-screen w-full items-center justify-center">
      <div className="flex flex-col items-center gap-2">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-sm text-muted-foreground">Signing out...</p>
      </div>
    </div>
  );
}
