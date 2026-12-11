/**
 * @file This module contains server-side actions for user-related operations,
 * including fetching the user profile.
 */
"use server";

import { cookies } from "next/headers";
import { UserModel } from "../types/user-model";
import { auth, unstable_update } from "@/auth";

/**
 * Retrieves the user's profile information.
 * @returns A promise that resolves to the user profile or an error message.
 */
export async function getUserProfile(): Promise<{
  user?: UserModel | null;
  error?: string;
  status?: number;
}> {
  console.log("Fetching user profile...");
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;
  const email = sessionStore?.email ?? sessionStore?.user?.email;
  const DJANGO_API_HOST = process.env.DJANGO_API_HOST;
  if (!accessToken || !email) {
    return { error: "Unauthorized", status: 401 };
  }

  try {
    // 1. Fetch user profile from the API.
    const response = await fetch(
      `${DJANGO_API_HOST}/users/get_user_by_email/?email=${email}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      },
    );

    // 2. Handle failed fetch attempts.
    if (!response.ok) {
      return {
        error: "Failed to fetch user profile.",
        status: response.status,
      };
    }

    const user: UserModel = await response.json();

    // 3. Save user_id to session store and sync cookie
    if (user?.id) {
      const cookieStore = await cookies();
      cookieStore.set("user_id", String(user.id), {
        path: "/",
        maxAge: 60 * 60 * 24 * 30, // 30 days
        sameSite: "lax",
      });

      try {
        await unstable_update({
          user_id: user.id,
          user: { id: String(user.id), user_id: user.id },
        });
      } catch (err) {
        console.warn("Could not update session store:", err);
      }
    }

    return { user, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: `An unexpected error occurred: ${error}`, status: 500 };
  }
}

/**
 * Retrieves a user by their email address.
 * @param email The user's email address.
 * @returns A promise that resolves to the user or an error message.
 */
export async function getUserByEmail(email: string): Promise<{
  user?: UserModel | null;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;
  const DJANGO_API_HOST = process.env.DJANGO_API_HOST;
  if (!accessToken) {
    return { error: "Unauthorized", status: 401 };
  }

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/users/get_user_by_email/?email=${encodeURIComponent(email)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return {
        error: "User not found with the provided email.",
        status: response.status,
      };
    }

    const user: UserModel = await response.json();
    return { user, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: `An unexpected error occurred: ${error}`, status: 500 };
  }
}
