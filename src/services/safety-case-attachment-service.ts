/**
 * @file Service module for safety case attachment CRUD operations.
 */
"use server";

import { cookies } from "next/headers";
import { auth } from "@/auth";
import { SafetyCaseAttachmentModel } from "@/src/types/safety-case-attachment-model";
import { withCreateAudit, withUpdateAudit } from "./base-service";

const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

async function getAuthHeaders(): Promise<{
  headers: Record<string, string>;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const cookieStore = await cookies();
  const accessToken =
    sessionStore?.accessToken || cookieStore.get("accessToken")?.value;

  if (!accessToken) {
    return {
      headers: {},
      error: "Unauthorized",
      status: 401,
    };
  }

  return {
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
  };
}

/**
 * Fetches safety case attachments filtered by safety case ID and project ID.
 */
export async function getSafetyCaseAttachments(
  safetyCaseId: number,
  projectId: number,
  page?: number,
  pageSize?: number,
): Promise<{
  safetyCaseAttachments?: SafetyCaseAttachmentModel[];
  count?: number;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { error: authHeader.error, status: authHeader.status };
  }

  if (!safetyCaseId || !projectId) {
    return { error: "Safety Case ID and Project ID are required.", status: 400 };
  }

  try {
    const params = new URLSearchParams();
    params.append("project_id", String(projectId));
    params.append("safety_case_id", String(safetyCaseId));
    if (page) params.append("page", page.toString());
    if (pageSize) params.append("page_size", pageSize.toString());

    const queryString = params.toString();
    const url = queryString
      ? `${DJANGO_API_HOST}/safetycaseattachments/?${queryString}`
      : `${DJANGO_API_HOST}/safetycaseattachments/`;

    const response = await fetch(url, {
      method: "GET",
      headers: authHeader.headers,
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        error: "Failed to fetch safety case attachments.",
        status: response.status,
      };
    }

    const data = await response.json();
    if (data.results) {
      return {
        safetyCaseAttachments: data.results,
        count: data.count,
        status: 200,
      };
    }
    return {
      safetyCaseAttachments: Array.isArray(data) ? data : [],
      count: Array.isArray(data) ? data.length : 0,
      status: 200,
    };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Fetches a single safety case attachment by ID.
 */
export async function getSafetyCaseAttachmentById(id: number): Promise<{
  safetyCaseAttachment?: SafetyCaseAttachmentModel;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { error: authHeader.error, status: authHeader.status };
  }

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycaseattachments/${id}/`,
      {
        method: "GET",
        headers: authHeader.headers,
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return {
        error: `Failed to fetch safety case attachment #${id}.`,
        status: response.status,
      };
    }

    const data: SafetyCaseAttachmentModel = await response.json();
    return { safetyCaseAttachment: data, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Creates a new safety case attachment.
 */
export async function createSafetyCaseAttachment(
  payload: Partial<SafetyCaseAttachmentModel> & {
    project_id: number;
    safety_case_id: number;
    link: string;
  },
): Promise<{
  success: boolean;
  safetyCaseAttachment?: SafetyCaseAttachmentModel;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { success: false, error: authHeader.error, status: authHeader.status };
  }

  const rawPayload = {
    ...payload,
    safety_case: payload.safety_case_id,
  };
  const auditedPayload = await withCreateAudit(rawPayload as any);

  try {
    const response = await fetch(`${DJANGO_API_HOST}/safetycaseattachments/`, {
      method: "POST",
      headers: authHeader.headers,
      body: JSON.stringify(auditedPayload),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errorData.detail || "Failed to create safety case attachment.",
        status: response.status,
      };
    }

    const data: SafetyCaseAttachmentModel = await response.json();
    return { success: true, safetyCaseAttachment: data, status: 201 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { success: false, error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Updates an existing safety case attachment.
 */
export async function updateSafetyCaseAttachment(
  id: number,
  data: Partial<SafetyCaseAttachmentModel> | Record<string, unknown>,
): Promise<{
  success: boolean;
  safetyCaseAttachment?: SafetyCaseAttachmentModel;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { success: false, error: authHeader.error, status: authHeader.status };
  }

  const auditedPayload = await withUpdateAudit(data as any);

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycaseattachments/${id}/`,
      {
        method: "PATCH",
        headers: authHeader.headers,
        body: JSON.stringify(auditedPayload),
      },
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errorData.detail || "Failed to update safety case attachment.",
        status: response.status,
      };
    }

    const updated: SafetyCaseAttachmentModel = await response.json();
    return { success: true, safetyCaseAttachment: updated, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { success: false, error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Deletes a safety case attachment.
 */
export async function deleteSafetyCaseAttachment(id: number): Promise<{
  success: boolean;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { success: false, error: authHeader.error, status: authHeader.status };
  }

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycaseattachments/${id}/`,
      {
        method: "DELETE",
        headers: authHeader.headers,
      },
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errorData.detail || "Failed to delete safety case attachment.",
        status: response.status,
      };
    }

    return { success: true, status: 204 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { success: false, error: "An unexpected error occurred.", status: 500 };
  }
}