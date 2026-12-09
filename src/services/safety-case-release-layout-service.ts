"use server";

import { cookies } from "next/headers";
import { auth } from "@/auth";
import { SafetyCaseReleaseLayoutModel } from "@/src/types/safety-case-release-layout-model";
import { withCreateAudit, withUpdateAudit } from "./base-service";
const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

export interface SafetyCaseReleaseLayoutResponse {
  success: boolean;
  safetyCaseReleaseLayout?: SafetyCaseReleaseLayoutModel;
  safetyCaseReleaseLayouts?: SafetyCaseReleaseLayoutModel[];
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

export async function getSafetyCaseReleaseLayouts(
  projectId?: number,
  safetyCaseReleaseId?: number,
  page?: number,
  limit?: number,
): Promise<SafetyCaseReleaseLayoutResponse> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return {
      success: false,
      safetyCaseReleaseLayouts: [],
      error: authHeader.error,
      status: authHeader.status,
    };
  }

  const params = new URLSearchParams();
  if (projectId) params.append("project_id", String(projectId));
  if (safetyCaseReleaseId)
    params.append("safety_case_release_id", String(safetyCaseReleaseId));
  if (page) params.append("page", String(page));
  if (limit) params.append("limit", String(limit));

  const queryString = params.toString() ? `?${params.toString()}` : "";

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereleaselayouts/${queryString}`,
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
        safetyCaseReleaseLayouts: [],
        error:
          errData.detail ||
          errData.message ||
          "Failed to fetch safety case release layouts.",
        status: response.status,
      };
    }

    const data = await response.json();
    const layouts: SafetyCaseReleaseLayoutModel[] = Array.isArray(data)
      ? data
      : Array.isArray(data?.results)
      ? data.results
      : Array.isArray(data?.safetyCaseReleaseLayouts)
      ? data.safetyCaseReleaseLayouts
      : [];

    return {
      success: true,
      safetyCaseReleaseLayouts: layouts,
      count: typeof data?.count === "number" ? data.count : layouts.length,
      status: response.status,
    };
  } catch (error: any) {
    return {
      success: false,
      safetyCaseReleaseLayouts: [],
      error: extractErrorMessage(error),
      status: 500,
    };
  }
}

export async function getSafetyCaseReleaseLayoutById(
  layoutId: number,
): Promise<SafetyCaseReleaseLayoutResponse> {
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
      `${DJANGO_API_HOST}/safetycasereleaselayouts/${layoutId}/`,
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
          `Failed to fetch release layout #${layoutId}.`,
        status: response.status,
      };
    }

    const data = await response.json();
    const layout = data?.safetyCaseReleaseLayout || data;
    return {
      success: true,
      safetyCaseReleaseLayout: layout,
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

export async function getSafetyCaseReleaseLayoutByReleaseId(
  safetyCaseReleaseId: number,
  projectId?: number,
): Promise<SafetyCaseReleaseLayoutResponse> {
  const res = await getSafetyCaseReleaseLayouts(
    projectId,
    safetyCaseReleaseId,
    1,
    1,
  );
  return {
    success: res.success,
    safetyCaseReleaseLayout: res.safetyCaseReleaseLayouts?.[0] || undefined,
    error: res.error,
    status: res.status,
  };
}

export async function createSafetyCaseReleaseLayout(
  payload: Partial<SafetyCaseReleaseLayoutModel>,
): Promise<SafetyCaseReleaseLayoutResponse> {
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
      `${DJANGO_API_HOST}/safetycasereleaselayouts/`,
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
          "Failed to create safety case release layout.",
        status: response.status,
      };
    }

    const data = await response.json();
    const layout = data?.safetyCaseReleaseLayout || data;
    return {
      success: true,
      safetyCaseReleaseLayout: layout,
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

export async function updateSafetyCaseReleaseLayout(
  layoutId: number,
  payload: Partial<SafetyCaseReleaseLayoutModel>,
): Promise<SafetyCaseReleaseLayoutResponse> {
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
      `${DJANGO_API_HOST}/safetycasereleaselayouts/${layoutId}/`,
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
          `Failed to update release layout #${layoutId}.`,
        status: response.status,
      };
    }

    const data = await response.json();
    const layout = data?.safetyCaseReleaseLayout || data;
    return {
      success: true,
      safetyCaseReleaseLayout: layout,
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

export async function deleteSafetyCaseReleaseLayout(
  layoutId: number,
): Promise<SafetyCaseReleaseLayoutResponse> {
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
      `${DJANGO_API_HOST}/safetycasereleaselayouts/${layoutId}/`,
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
          `Failed to delete release layout #${layoutId}.`,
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