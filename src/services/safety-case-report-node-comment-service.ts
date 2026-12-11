"use server";

import { auth } from "@/auth";
import { SafetyCaseReportNodeCommentModel } from "../types/safety-case-report-node-comment-model";
import { withUpdateAudit } from "./base-service";

const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

/**
 * Retrieves comments for a specific safety case report node.
 * @param safetyCaseReportNodeId The ID of the safety case report node.
 * @param projectId Optional project ID.
 * @returns A promise that resolves to the list of comments or an error message.
 */
export async function getSafetyCaseReportNodeComments(
  safetyCaseReportNodeId: number,
  projectId?: number,
): Promise<{
  safetyCaseReportNodeComments?: SafetyCaseReportNodeCommentModel[];
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { error: "Unauthorized", status: 401 };
  }

  try {
    const params = new URLSearchParams({
      safety_case_report_node_id: String(safetyCaseReportNodeId),
    });

    if (projectId !== undefined && projectId !== null) {
      params.append("project_id", String(projectId));
    }

    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereportnodecomments/?${params.toString()}`,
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
        error: "Failed to fetch safety case report node comments.",
        status: response.status,
      };
    }

    const data = await response.json();
    const comments: SafetyCaseReportNodeCommentModel[] = Array.isArray(data)
      ? data
      : data.results || [];

    return { safetyCaseReportNodeComments: comments, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: `An unexpected error occurred: ${error}`, status: 500 };
  }
}

/**
 * Creates a new comment for a safety case report node.
 * @param payload The comment data to create.
 * @returns A promise that resolves to the created comment or an error message.
 */
export async function createSafetyCaseReportNodeComment(
  payload: Partial<SafetyCaseReportNodeCommentModel> & {
    safety_case_report_node_id: number;
    comment: string;
  },
): Promise<{
  comment?: SafetyCaseReportNodeCommentModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { error: "Unauthorized", status: 401 };
  }

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereportnodecomments/`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      },
    );

    if (!response.ok) {
      return { error: "Failed to create comment.", status: response.status };
    }

    const comment: SafetyCaseReportNodeCommentModel = await response.json();
    return { comment, status: 201 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: `An unexpected error occurred: ${error}`, status: 500 };
  }
}

export async function updateSafetyCaseReportNodeComment(
  id: number,
  data: Partial<SafetyCaseReportNodeCommentModel> | Record<string, unknown>,
): Promise<{
  success: boolean;
  comment?: SafetyCaseReportNodeCommentModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { success: false, error: "Unauthorized", status: 401 };
  }

  if (!id) {
    return { success: false, error: "Comment ID is required.", status: 400 };
  }

  const payload = await withUpdateAudit(data as any);

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereportnodecomments/${id}/`,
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
        error:
          errorData.detail ||
          errorData.message ||
          "Failed to update safety case report node comment.",
        status: response.status,
      };
    }

    const updated = await response.json();
    return { success: true, comment: updated, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return {
      success: false,
      error: "An unexpected error occurred while updating the comment.",
      status: 500,
    };
  }
}