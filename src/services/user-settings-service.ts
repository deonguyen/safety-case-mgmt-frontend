/**
 * @file This module contains server-side actions for user settings operations,
 * including fetching and saving user preferences.
 */
"use server";

import { UserSettingModel } from "@/src/types/user-setting-model";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import { withCreateAudit, withUpdateAudit } from "./base-service";

const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

/**
 * Retrieves the user's settings from the Django backend.
 * @returns A promise that resolves to the user settings or an error message.
 */
export async function getUserSetting() {
  console.log("Fetching user settings...");
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;
  const cookieStore = await cookies();
  const userId =
    sessionStore?.user_id ?? cookieStore.get("user_id")?.value ?? null;
  console.log("User ID:", userId);
  console.log("Django API Host:", DJANGO_API_HOST);
  if (!accessToken || !userId) {
    return { error: "Unauthorized", status: 401 };
  }

  try {
    // 1. Fetch user settings from the API.
    const response = await fetch(
      `${DJANGO_API_HOST}/usersettings/?user_id=${userId}`,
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
        error: "Failed to fetch user settings.",
        status: response.status,
      };
    }

    const userSettings: UserSettingModel = await response.json();
    return { userSettings, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: `An unexpected error occurred: ${error}`, status: 500 };
  }
}

/**
 * Saves the updated user settings to the backend and synchronizes relevant cookies.
 * @param userSettingsData The updated settings to save.
 * @returns A promise indicating success, along with the saved settings or an error message.
 */
export async function saveUserSetting(
  userSettingsData: Partial<UserSettingModel>,
): Promise<{
  success: boolean;
  userSettings?: UserSettingModel;
  error?: string;
  status?: number;
}> {
  console.log("Saving user settings...");
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;
  const cookieStore = await cookies();
  const userId = sessionStore?.user_id ?? cookieStore.get("user_id")?.value;
  const userSettingsId =
    userSettingsData.id ?? cookieStore.get("user_settings_id")?.value;

  if (!accessToken || !userId) {
    return { success: false, error: "Unauthorized", status: 401 };
  }

  const { id, ...data } = userSettingsData;
  const parsedUserId = Number(userId) || userId;
  const payload = {
    ...data,
    user: userSettingsData.user_id ?? parsedUserId,
    user_id: userSettingsData.user_id ?? parsedUserId,
  };

  try {
    let response: Response;

    if (userSettingsId) {
      const auditedPayload = await withUpdateAudit(
        payload,
        typeof parsedUserId === "number" ? parsedUserId : null,
      );
      // 1. Update existing settings
      response = await fetch(
        `${DJANGO_API_HOST}/usersettings/${userSettingsId}/`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(auditedPayload),
        },
      );

      // If the setting was not found on the backend (e.g. stale ID), fallback to create
      if (response.status === 404) {
        const createAuditedPayload = await withCreateAudit(
          payload,
          typeof parsedUserId === "number" ? parsedUserId : null,
        );
        response = await fetch(`${DJANGO_API_HOST}/usersettings/`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(createAuditedPayload),
        });
      }
    } else {
      const auditedPayload = await withCreateAudit(
        payload,
        typeof parsedUserId === "number" ? parsedUserId : null,
      );
      // 2. Create new settings
      response = await fetch(`${DJANGO_API_HOST}/usersettings/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(auditedPayload),
      });
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errorData.detail || "Failed to save user settings.",
        status: response.status,
      };
    }

    const userSettings: UserSettingModel = await response.json();

    // 3. Keep cookies in sync with newly saved settings for immediate client-side updates.
    if (userSettings.id) {
      cookieStore.set("user_setting_id", userSettings.id.toString(), {
        path: "/",
        maxAge: 60 * 60 * 24 * 30, // 30 days
        sameSite: "lax",
      });
    }
    if (userSettings.theme) {
      cookieStore.set("theme", userSettings.theme, {
        path: "/",
        maxAge: 60 * 60 * 24 * 30, // 30 days
        sameSite: "lax",
      });
    }
    if (userSettings.page_size) {
      cookieStore.set("page_size", userSettings.page_size.toString(), {
        path: "/",
        maxAge: 60 * 60 * 24 * 30, // 30 days
        sameSite: "lax",
      });
    }
    if (userSettings.project_id) {
      cookieStore.set("project_id", userSettings.project_id.toString(), {
        path: "/",
        maxAge: 60 * 60 * 24 * 30, // 30 days
        sameSite: "lax",
      });
    }

    // 4. Return the successful response.
    return { success: true, userSettings, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return {
      success: false,
      error: `An unexpected error occurred: ${error}`,
      status: 500,
    };
  }
}
