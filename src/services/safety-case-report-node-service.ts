/**
 * @file Service module for SafetyCaseReportNodeModel CRUD and bulk operations.
 */
"use server";

import { cookies } from "next/headers";
import { auth } from "@/auth";
import { SafetyCaseReportNodeModel } from "@/src/types/safety-case-report-node-model";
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
 * Retrieves report nodes filtered by safety_case_report_id or project_id.
 */
export async function getSafetyCaseReportNodes(
  safetyCaseReportId?: number,
  projectId?: number,
): Promise<{
  success: boolean;
  safetyCaseReportNodes?: SafetyCaseReportNodeModel[];
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { success: false, error: authHeader.error, status: authHeader.status };
  }

  const params = new URLSearchParams();
  if (safetyCaseReportId !== undefined && safetyCaseReportId !== null) {
    params.append("safety_case_report_id", String(safetyCaseReportId));
  }
  if (projectId !== undefined && projectId !== null) {
    params.append("project_id", String(projectId));
  }

  const queryString = params.toString() ? `?${params.toString()}` : "";

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereportnodes/${queryString}`,
      {
        method: "GET",
        headers: authHeader.headers,
        cache: "no-store",
      },
    );

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errData.detail || "Failed to fetch report nodes.",
        status: response.status,
      };
    }

    const data = await response.json();
    const safetyCaseReportNodes: SafetyCaseReportNodeModel[] = Array.isArray(data)
      ? data
      : data.results || [];

    return { success: true, safetyCaseReportNodes, status: 200 };
  } catch (err) {
    console.error("Error fetching safety case report nodes:", err);
    return { success: false, error: `Connection error: ${err}`, status: 500 };
  }
}

/**
 * Retrieves a single report node by ID.
 */
export async function getSafetyCaseReportNodeById(
  id: number,
): Promise<{
  success: boolean;
  safetyCaseReportNode?: SafetyCaseReportNodeModel;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { success: false, error: authHeader.error, status: authHeader.status };
  }

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereportnodes/${id}/`,
      {
        method: "GET",
        headers: authHeader.headers,
        cache: "no-store",
      },
    );

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errData.detail || `Failed to fetch report node #${id}.`,
        status: response.status,
      };
    }

    const safetyCaseReportNode: SafetyCaseReportNodeModel = await response.json();
    return { success: true, safetyCaseReportNode, status: 200 };
  } catch (err) {
    console.error(`Error fetching safety case report node #${id}:`, err);
    return { success: false, error: `Connection error: ${err}`, status: 500 };
  }
}

/**
 * Creates a single report node.
 */
export async function createSafetyCaseReportNode(
  nodeData: Partial<SafetyCaseReportNodeModel>,
): Promise<{
  success: boolean;
  safetyCaseReportNode?: SafetyCaseReportNodeModel;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { success: false, error: authHeader.error, status: authHeader.status };
  }

  const auditedPayload = await withCreateAudit(nodeData);

  try {
    const response = await fetch(`${DJANGO_API_HOST}/safetycasereportnodes/`, {
      method: "POST",
      headers: authHeader.headers,
      body: JSON.stringify(auditedPayload),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errData.detail || "Failed to create report node.",
        status: response.status,
      };
    }

    const safetyCaseReportNode: SafetyCaseReportNodeModel = await response.json();
    return { success: true, safetyCaseReportNode, status: 201 };
  } catch (err) {
    console.error("Error creating safety case report node:", err);
    return { success: false, error: `Connection error: ${err}`, status: 500 };
  }
}

/**
 * Bulk creates multiple report nodes in a single request.
 */
export async function createSafetyCaseReportNodesBulk(
  nodes: Partial<SafetyCaseReportNodeModel>[],
): Promise<{
  success: boolean;
  safetyCaseReportNodes?: SafetyCaseReportNodeModel[];
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { success: false, error: authHeader.error, status: authHeader.status };
  }

  const auditedNodes = await Promise.all(
    nodes.map((node) => withCreateAudit(node)),
  );

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereportnodes/bulk_create/`,
      {
        method: "POST",
        headers: authHeader.headers,
        body: JSON.stringify({ nodes: auditedNodes }),
      },
    );

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errData.detail || "Failed to bulk create report nodes.",
        status: response.status,
      };
    }

    const data = await response.json();
    const safetyCaseReportNodes: SafetyCaseReportNodeModel[] = Array.isArray(data)
      ? data
      : data.nodes || data.results || [];

    return { success: true, safetyCaseReportNodes, status: 201 };
  } catch (err) {
    console.error("Error bulk creating safety case report nodes:", err);
    return { success: false, error: `Connection error: ${err}`, status: 500 };
  }
}

/**
 * Updates an existing report node.
 */
export async function updateSafetyCaseReportNode(
  id: number,
  nodeData: Partial<SafetyCaseReportNodeModel>,
): Promise<{
  success: boolean;
  safetyCaseReportNode?: SafetyCaseReportNodeModel;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { success: false, error: authHeader.error, status: authHeader.status };
  }

  const auditedPayload = await withUpdateAudit(nodeData);

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereportnodes/${id}/`,
      {
        method: "PATCH",
        headers: authHeader.headers,
        body: JSON.stringify(auditedPayload),
      },
    );

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errData.detail || `Failed to update report node #${id}.`,
        status: response.status,
      };
    }

    const safetyCaseReportNode: SafetyCaseReportNodeModel = await response.json();
    return { success: true, safetyCaseReportNode, status: 200 };
  } catch (err) {
    console.error(`Error updating safety case report node #${id}:`, err);
    return { success: false, error: `Connection error: ${err}`, status: 500 };
  }
}

/**
 * Deletes a report node by ID.
 */
export async function deleteSafetyCaseReportNode(
  id: number,
): Promise<{ success: boolean; error?: string; status?: number }> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { success: false, error: authHeader.error, status: authHeader.status };
  }

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereportnodes/${id}/`,
      {
        method: "DELETE",
        headers: authHeader.headers,
      },
    );

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errData.detail || `Failed to delete report node #${id}.`,
        status: response.status,
      };
    }

    return { success: true, status: 204 };
  } catch (err) {
    console.error(`Error deleting safety case report node #${id}:`, err);
    return { success: false, error: `Connection error: ${err}`, status: 500 };
  }
}