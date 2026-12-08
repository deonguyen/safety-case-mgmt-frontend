"use server";

import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { CommentTypeModel } from "@/src/types/comment-type-model";

const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

/**
 * Fetches a list of comment types from the Django API.
 * Supports pagination and keyword search.
 */
export async function getCommentTypes(
  page?: number,
  pageSize?: number,
  search?: string,
): Promise<{
  commentTypes?: CommentTypeModel[];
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
    if (search) params.append("search", search);

    const queryString = params.toString();
    const url = queryString
      ? `${DJANGO_API_HOST}/commenttypes/?${queryString}`
      : `${DJANGO_API_HOST}/commenttypes/`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        error: "Failed to fetch comment types.",
        status: response.status,
      };
    }

    const data = await response.json();
    if (data.results) {
      return {
        commentTypes: data.results,
        count: data.count,
        status: 200,
      };
    }
    return {
      commentTypes: Array.isArray(data) ? data : [],
      count: Array.isArray(data) ? data.length : 0,
      status: 200,
    };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Fetches a single comment type by ID.
 */
export async function getCommentTypeById(id: number): Promise<{
  commentType?: CommentTypeModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { error: "Unauthorized", status: 401 };
  }

  try {
    const response = await fetch(`${DJANGO_API_HOST}/commenttypes/${id}/`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        error: "Failed to fetch comment type.",
        status: response.status,
      };
    }

    const data = await response.json();
    return { commentType: data, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Creates a new comment type.
 */
export async function createCommentType(
  data: Partial<CommentTypeModel>,
): Promise<{
  success: boolean;
  commentType?: CommentTypeModel;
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
    created_at: new Date(),
    updated_at: new Date(),
    created_by: userId,
    updated_by: userId,
  };

  try {
    const response = await fetch(`${DJANGO_API_HOST}/commenttypes/`, {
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
        error: errorData.detail || "Failed to create comment type.",
        status: response.status,
      };
    }

    const created = await response.json();
    revalidatePath("/home");
    return { success: true, commentType: created, status: 201 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { success: false, error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Updates an existing comment type by ID.
 */
export async function updateCommentType(
  id: number,
  data: Partial<CommentTypeModel>,
): Promise<{
  success: boolean;
  commentType?: CommentTypeModel;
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
    const response = await fetch(`${DJANGO_API_HOST}/commenttypes/${id}/`, {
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
        error: errorData.detail || "Failed to update comment type.",
        status: response.status,
      };
    }

    const updated = await response.json();
    revalidatePath("/home");
    return { success: true, commentType: updated, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { success: false, error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Creates or updates a comment type depending on whether an `id` is present.
 */
export async function saveCommentType(
  data: Partial<CommentTypeModel>,
): Promise<{
  success: boolean;
  commentType?: CommentTypeModel;
  error?: string;
  status?: number;
}> {
  if (data.id) {
    return updateCommentType(data.id, data);
  }
  return createCommentType(data);
}

/**
 * Deletes a comment type by ID.
 */
export async function deleteCommentType(id: number): Promise<{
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
    const response = await fetch(`${DJANGO_API_HOST}/commenttypes/${id}/`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      return {
        success: false,
        error: "Failed to delete comment type.",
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