"use server";

import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { SafetyCaseCommentModel } from "@/src/types/safety-case-comment-model";

const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

/**
 * Fetches a list of safety case comments from the Django API.
 * Supports filtering by safetyCaseId, pagination, and text search.
 */
export async function getSafetyCaseComments(
  page?: number,
  pageSize?: number,
  safetyCaseId?: number,
  search?: string,
): Promise<{
  safetyCaseComments?: SafetyCaseCommentModel[];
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
    if (page) params.append("page", page.toString());
    if (pageSize) params.append("page_size", pageSize.toString());
    if (safetyCaseId) params.append("safety_case_id", safetyCaseId.toString());
    if (search) params.append("search", search);

    const queryString = params.toString();
    const url = queryString
      ? `${DJANGO_API_HOST}/safetycasecomments/?${queryString}`
      : `${DJANGO_API_HOST}/safetycasecomments/`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        error: "Failed to fetch safety case comments.",
        status: response.status,
      };
    }

    const data = await response.json();
    if (data.results) {
      return {
        safetyCaseComments: data.results,
        count: data.count,
        status: 200,
      };
    }
    return {
      safetyCaseComments: Array.isArray(data) ? data : [],
      count: Array.isArray(data) ? data.length : 0,
      status: 200,
    };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Fetches a single safety case comment by ID.
 */
export async function getSafetyCaseCommentById(id: number): Promise<{
  safetyCaseComment?: SafetyCaseCommentModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { error: "Unauthorized", status: 401 };
  }

  try {
    const response = await fetch(`${DJANGO_API_HOST}/safetycasecomments/${id}/`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        error: "Failed to fetch safety case comment.",
        status: response.status,
      };
    }

    const data = await response.json();
    return { safetyCaseComment: data, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Creates a new safety case comment record.
 */
export async function createSafetyCaseComment(
  data: Partial<SafetyCaseCommentModel>,
): Promise<{
  success: boolean;
  safetyCaseComment?: SafetyCaseCommentModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { success: false, error: "Unauthorized", status: 401 };
  }

  const userId = Number(sessionStore?.user?.id) || null;
  const payload = {
    ...data,
    safety_case: data.safety_case_id ?? (typeof data.safety_case === "object" ? data.safety_case?.id : data.safety_case),
    created_at: new Date(),
    updated_at: new Date(),
    created_by: userId,
    updated_by: userId,
  };

  try {
    const response = await fetch(`${DJANGO_API_HOST}/safetycasecomments/`, {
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
        error: errorData.detail || "Failed to create safety case comment.",
        status: response.status,
      };
    }

    const created = await response.json();
    revalidatePath("/home");
    return { success: true, safetyCaseComment: created, status: 201 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { success: false, error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Updates an existing safety case comment by ID.
 */
export async function updateSafetyCaseComment(
  id: number,
  data: Partial<SafetyCaseCommentModel>,
): Promise<{
  success: boolean;
  safetyCaseComment?: SafetyCaseCommentModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { success: false, error: "Unauthorized", status: 401 };
  }

  const userId = Number(sessionStore?.user?.id) || null;
  const payload = {
    ...data,
    updated_at: new Date(),
    updated_by: userId,
  };

  try {
    const response = await fetch(`${DJANGO_API_HOST}/safetycasecomments/${id}/`, {
      method: "PATCH",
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
        error: errorData.detail || "Failed to update safety case comment.",
        status: response.status,
      };
    }

    const updated = await response.json();
    revalidatePath("/home");
    return { success: true, safetyCaseComment: updated, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { success: false, error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Deletes a safety case comment by ID.
 */
export async function deleteSafetyCaseComment(id: number): Promise<{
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
    const response = await fetch(`${DJANGO_API_HOST}/safetycasecomments/${id}/`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      return {
        success: false,
        error: "Failed to delete safety case comment.",
        status: response.status,
      };
    }

    revalidatePath("/home");
    return { success: true, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { success: false, error: "An unexpected error occurred.", status: 500 };
  }
}