/**
 * @file This module handles server-side actions for safety case report node attachments.
 * Communicates with the Django API backend and manages authentication and auditing.
 */
"use server";

import { auth } from "@/auth";
import { SafetyCaseReportNodeAttachmentModel } from "@/src/types/safety-case-report-node-attachment-model";
import { withCreateAudit, withUpdateAudit } from "./base-service";

const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

/**
 * Retrieves attachments for a specific safety case report node or safety case ID.
 * @param safetyCaseId Optional ID of the associated safety case.
 * @returns A promise resolving to the attachments list or an error.
 */
export async function getSafetyCaseReportNodeAttachments(
  safetyCaseId?: number,
): Promise<{
  safetyCaseReportNodeAttachments?: SafetyCaseReportNodeAttachmentModel[];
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
    if (safetyCaseId !== undefined && safetyCaseId !== null) {
      params.append("safety_case_id", String(safetyCaseId));
    }

    const queryString = params.toString();
    const url = queryString
      ? `${DJANGO_API_HOST}/safetycasereportnodeattachments/?${queryString}`
      : `${DJANGO_API_HOST}/safetycasereportnodeattachments/`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        error: "Failed to fetch safety case report node attachments.",
        status: response.status,
      };
    }

    const data = await response.json();
    const attachments: SafetyCaseReportNodeAttachmentModel[] = Array.isArray(data)
      ? data
      : data.results || [];

    return { safetyCaseReportNodeAttachments: attachments, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: `An unexpected error occurred: ${error}`, status: 500 };
  }
}

/**
 * Creates a new attachment for a safety case report node.
 * @param payload The attachment payload containing safety_case_id and link.
 * @returns A promise resolving to the created attachment.
 */
export async function createSafetyCaseReportNodeAttachment(
  payload: Partial<SafetyCaseReportNodeAttachmentModel> & {
    safety_case_id: number;
    link: string;
  },
): Promise<{
  success: boolean;
  safetyCaseReportNodeAttachment?: SafetyCaseReportNodeAttachmentModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { success: false, error: "Unauthorized", status: 401 };
  }

  try {
    const auditedPayload = await withCreateAudit(payload as any);

    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereportnodeattachments/`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(auditedPayload),
      },
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errorData.detail || errorData.message || "Failed to create attachment.",
        status: response.status,
      };
    }

    const attachment: SafetyCaseReportNodeAttachmentModel = await response.json();
    return { success: true, safetyCaseReportNodeAttachment: attachment, status: 201 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return {
      success: false,
      error: `An unexpected error occurred: ${error}`,
      status: 500,
    };
  }
}

/**
 * Updates an existing safety case report node attachment.
 * @param id The ID of the attachment to update.
 * @param data The updated fields.
 */
export async function updateSafetyCaseReportNodeAttachment(
  id: number,
  data: Partial<SafetyCaseReportNodeAttachmentModel> | Record<string, unknown>,
): Promise<{
  success: boolean;
  safetyCaseReportNodeAttachment?: SafetyCaseReportNodeAttachmentModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { success: false, error: "Unauthorized", status: 401 };
  }

  if (!id) {
    return { success: false, error: "Attachment ID is required.", status: 400 };
  }

  try {
    const payload = await withUpdateAudit(data as any);
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereportnodeattachments/${id}/`,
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
        error: errorData.detail || errorData.message || "Failed to update attachment.",
        status: response.status,
      };
    }

    const updated = await response.json();
    return { success: true, safetyCaseReportNodeAttachment: updated, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { success: false, error: `An unexpected error occurred: ${error}`, status: 500 };
  }
}

/**
 * Deletes an existing safety case report node attachment.
 * @param id The ID of the attachment to delete.
 */
export async function deleteSafetyCaseReportNodeAttachment(
  id: number,
): Promise<{ success: boolean; error?: string; status?: number }> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { success: false, error: "Unauthorized", status: 401 };
  }

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereportnodeattachments/${id}/`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errorData.detail || "Failed to delete attachment.",
        status: response.status,
      };
    }

    return { success: true, status: response.status };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { success: false, error: `An unexpected error occurred: ${error}`, status: 500 };
  }
}