"use server";

import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { SafetyCaseLayoutModel } from "@/src/types/safety-case-layout-model";
import { withCreateAudit, withUpdateAudit } from "./base-service";

const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

/**
 * Fetches a list of safety case layouts from the Django API.
 */
export async function getSafetyCaseLayouts(
  projectId: number,
  page?: number,
  pageSize?: number,
  search?: string,
): Promise<{
  safetyCaseLayouts?: SafetyCaseLayoutModel[];
  count?: number;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { error: "Unauthorized", status: 401 };
  }

  try {
    const params = new URLSearchParams();
    if (projectId) params.append("project_id", projectId.toString());
    if (page) params.append("page", page.toString());
    if (pageSize) params.append("page_size", pageSize.toString());
    if (search) params.append("search", search);

    const queryString = params.toString();
    const url = queryString
      ? `${DJANGO_API_HOST}/safetycaselayouts/?${queryString}`
      : `${DJANGO_API_HOST}/safetycaselayouts/`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        error: "Failed to fetch safety case layouts.",
        status: response.status,
      };
    }

    const data = await response.json();
    if (data.results) {
      return {
        safetyCaseLayouts: data.results,
        count: data.count,
        status: 200,
      };
    }
    return {
      safetyCaseLayouts: Array.isArray(data) ? data : [],
      count: Array.isArray(data) ? data.length : 0,
      status: 200,
    };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Fetches a single safety case layout by ID.
 */
export async function getSafetyCaseLayoutByUserId(
  projectId: number,
  userId: number,
): Promise<{
  safetyCaseLayout?: SafetyCaseLayoutModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { error: "Unauthorized", status: 401 };
  }

  try {
    const params = new URLSearchParams();
    if (projectId) params.append("project_id", String(projectId));
    if (userId) params.append("user_id", String(userId));
    const queryString = params.toString() ? `?${params.toString()}` : "";
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycaselayouts/${queryString}`,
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
        error: "Failed to fetch safety case layout.",
        status: response.status,
      };
    }

    const data = await response.json();
    return { safetyCaseLayout: data[0], status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Creates a new safety case layout record.
 */
export async function createSafetyCaseLayout(
  data: Partial<SafetyCaseLayoutModel>,
): Promise<{
  success: boolean;
  safetyCaseLayout?: SafetyCaseLayoutModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { success: false, error: "Unauthorized", status: 401 };
  }

  const userId = Number(sessionStore?.user?.id) || null;
  const payload = await withCreateAudit({
    ...data,
    user: data.user_id ?? userId,
    user_id: data.user_id ?? userId,
  });

  try {
    const response = await fetch(`${DJANGO_API_HOST}/safetycaselayouts/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errorData.detail || "Failed to create safety case layout.",
        status: response.status,
      };
    }

    const created = await response.json();
    revalidatePath("/home");
    return { success: true, safetyCaseLayout: created, status: 201 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return {
      success: false,
      error: "An unexpected error occurred.",
      status: 500,
    };
  }
}

/**
 * Updates an existing safety case layout by ID.
 */
export async function updateSafetyCaseLayout(
  id: number,
  data: Partial<SafetyCaseLayoutModel>,
): Promise<{
  success: boolean;
  safetyCaseLayout?: SafetyCaseLayoutModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { success: false, error: "Unauthorized", status: 401 };
  }

  const payload = await withUpdateAudit(data);

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycaselayouts/${id}/`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      },
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errorData.detail || "Failed to update safety case layout.",
        status: response.status,
      };
    }

    const updated = await response.json();
    revalidatePath("/home");
    return { success: true, safetyCaseLayout: updated, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return {
      success: false,
      error: "An unexpected error occurred.",
      status: 500,
    };
  }
}

/**
 * Deletes a safety case layout by ID.
 */
export async function deleteSafetyCaseLayout(id: number): Promise<{
  success: boolean;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { success: false, error: "Unauthorized", status: 401 };
  }

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycaselayouts/${id}/`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    );

    if (!response.ok) {
      return {
        success: false,
        error: "Failed to delete safety case layout.",
        status: response.status,
      };
    }

    revalidatePath("/home");
    return { success: true, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return {
      success: false,
      error: "An unexpected error occurred.",
      status: 500,
    };
  }
}
