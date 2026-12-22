"use server";

import { cookies } from "next/headers";
import { auth } from "@/auth";
import { SafetyCaseReleaseNodeModel } from "@/src/types/safety-case-release-node-model";
import { withCreateAudit, withUpdateAudit } from "./base-service";
const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

export interface SafetyCaseReleaseNodeResponse {
  node?: SafetyCaseReleaseNodeModel;
  safetyCaseNode?: any;
  data?: any;
  success: boolean;
  safetyCaseReleaseNode?: SafetyCaseReleaseNodeModel;
  safetyCaseReleaseNodes?: SafetyCaseReleaseNodeModel[];
  count?: number;
  error?: string;
  status?: number;
}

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

function extractErrorMessage(error: any): string {
  if (error?.response?.data) {
    const data = error.response.data;
    if (typeof data === "string") return data;
    if (data.detail) return data.detail;
    if (data.message) return data.message;
    if (data.error) return data.error;
    if (typeof data === "object") {
      const messages = Object.entries(data)
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`)
        .join("; ");
      if (messages) return messages;
    }
  }
  return error?.message || "An unexpected error occurred.";
}

export async function getSafetyCaseReleaseNodes(
  safetyCaseReleaseId: number,
  projectId: number,
): Promise<SafetyCaseReleaseNodeResponse> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return {
      success: false,
      safetyCaseReleaseNodes: [],
      error: authHeader.error,
      status: authHeader.status,
    };
  }

  const params = new URLSearchParams();
  if (safetyCaseReleaseId) params.append("safety_case_release_id", String(safetyCaseReleaseId));
  if (projectId) params.append("project_id", String(projectId));

  const queryString = params.toString() ? `?${params.toString()}` : "";

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereleasenodes/${queryString}`,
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
        safetyCaseReleaseNodes: [],
        error:
          errData.detail ||
          errData.message ||
          "Failed to fetch safety case release nodes.",
        status: response.status,
      };
    }

    const data = await response.json();
    const nodes: SafetyCaseReleaseNodeModel[] = Array.isArray(data)
      ? data
      : Array.isArray(data?.results)
      ? data.results
      : Array.isArray(data?.safetyCaseReleaseNodes)
      ? data.safetyCaseReleaseNodes
      : [];

    return {
      success: true,
      safetyCaseReleaseNodes: nodes,
      count: typeof data?.count === "number" ? data.count : nodes.length,
      status: response.status,
    };
  } catch (error: any) {
    return {
      success: false,
      safetyCaseReleaseNodes: [],
      error: extractErrorMessage(error),
      status: 500,
    };
  }
}

export async function getSafetyCaseReleaseNodeById(
  nodeId: number,
): Promise<SafetyCaseReleaseNodeResponse> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return {
      success: false,
      error: authHeader.error,
      status: authHeader.status,
    };
  }

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereleasenodes/${nodeId}/`,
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
        error:
          errData.detail ||
          errData.message ||
          `Failed to fetch release node #${nodeId}.`,
        status: response.status,
      };
    }

    const data = await response.json();
    const node = data?.safetyCaseReleaseNode || data;
    return {
      success: true,
      safetyCaseReleaseNode: node,
      status: response.status,
    };
  } catch (error: any) {
    return {
      success: false,
      error: extractErrorMessage(error),
      status: 500,
    };
  }
}

export async function createSafetyCaseReleaseNode(
  payload: Partial<SafetyCaseReleaseNodeModel>,
): Promise<SafetyCaseReleaseNodeResponse> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return {
      success: false,
      error: authHeader.error,
      status: authHeader.status,
    };
  }

  const auditedPayload = await withCreateAudit(payload);

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereleasenodes/`,
      {
        method: "POST",
        headers: authHeader.headers,
        body: JSON.stringify(auditedPayload),
      },
    );

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        error:
          errData.detail ||
          errData.message ||
          "Failed to create safety case release node.",
        status: response.status,
      };
    }

    const data = await response.json();
    const node = data?.safetyCaseReleaseNode || data;
    return {
      success: true,
      safetyCaseReleaseNode: node,
      status: response.status,
    };
  } catch (error: any) {
    return {
      success: false,
      error: extractErrorMessage(error),
      status: 500,
    };
  }
}

export async function createSafetyCaseReleaseNodesBulk(
  nodes: Partial<SafetyCaseReleaseNodeModel>[],
): Promise<SafetyCaseReleaseNodeResponse> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return {
      success: false,
      error: authHeader.error,
      status: authHeader.status,
    };
  }

  const auditedNodes = await Promise.all(
    nodes.map((node) => withCreateAudit(node)),
  );

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereleasenodes/bulk_create/`,
      {
        method: "POST",
        headers: authHeader.headers,
        body: JSON.stringify(auditedNodes),
      },
    );

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        error:
          errData.detail ||
          errData.message ||
          "Failed to bulk create release nodes.",
        status: response.status,
      };
    }

    const data = await response.json();
    const items = Array.isArray(data)
      ? data
      : Array.isArray(data?.results)
      ? data.results
      : [];

    return {
      success: true,
      safetyCaseReleaseNodes: items,
      count: items.length,
      status: response.status,
    };
  } catch (bulkErr: any) {
    return {
      success: false,
      error: extractErrorMessage(bulkErr),
      status: 500,
    };
  }
}

export async function updateSafetyCaseReleaseNode(
  nodeId: number,
  payload: Partial<SafetyCaseReleaseNodeModel>,
): Promise<SafetyCaseReleaseNodeResponse> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return {
      success: false,
      error: authHeader.error,
      status: authHeader.status,
    };
  }

  const auditedPayload = await withUpdateAudit(payload);

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereleasenodes/${nodeId}/`,
      {
        method: "PUT",
        headers: authHeader.headers,
        body: JSON.stringify(auditedPayload),
      },
    );

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        error:
          errData.detail ||
          errData.message ||
          `Failed to update release node #${nodeId}.`,
        status: response.status,
      };
    }

    const data = await response.json();
    const node = data?.safetyCaseReleaseNode || data;
    return {
      success: true,
      safetyCaseReleaseNode: node,
      status: response.status,
    };
  } catch (error: any) {
    return {
      success: false,
      error: extractErrorMessage(error),
      status: 500,
    };
  }
}

export async function deleteSafetyCaseReleaseNode(
  nodeId: number,
): Promise<SafetyCaseReleaseNodeResponse> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return {
      success: false,
      error: authHeader.error,
      status: authHeader.status,
    };
  }

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereleasenodes/${nodeId}/`,
      {
        method: "DELETE",
        headers: authHeader.headers,
      },
    );

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        error:
          errData.detail ||
          errData.message ||
          `Failed to delete release node #${nodeId}.`,
        status: response.status,
      };
    }

    return {
      success: true,
      status: response.status,
    };
  } catch (error: any) {
    return {
      success: false,
      error: extractErrorMessage(error),
      status: 500,
    };
  }
}