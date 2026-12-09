"use server";

import { cookies } from "next/headers";
import { auth } from "@/auth";
import { SafetyCaseReleaseModel } from "@/src/types/safety-case-release-model";
import { withCreateAudit, withUpdateAudit } from "./base-service";
const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

export interface SafetyCaseReleaseResponse {
  success: boolean;
  safetyCaseRelease?: SafetyCaseReleaseModel;
  safetyCaseReleases?: SafetyCaseReleaseModel[];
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

export async function getSafetyCaseReleases(
  projectId?: number,
  page?: number,
  limit?: number,
): Promise<SafetyCaseReleaseResponse> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return {
      success: false,
      safetyCaseReleases: [],
      error: authHeader.error,
      status: authHeader.status,
    };
  }

  const params = new URLSearchParams();
  if (projectId) params.append("project_id", String(projectId));
  if (page) params.append("page", String(page));
  if (limit) params.append("limit", String(limit));

  const queryString = params.toString() ? `?${params.toString()}` : "";

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereleases/${queryString}`,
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
        safetyCaseReleases: [],
        error:
          errData.detail ||
          errData.message ||
          "Failed to fetch safety case releases.",
        status: response.status,
      };
    }

    const data = await response.json();
    const releases: SafetyCaseReleaseModel[] = Array.isArray(data)
      ? data
      : Array.isArray(data?.results)
      ? data.results
      : Array.isArray(data?.safetyCaseReleases)
      ? data.safetyCaseReleases
      : [];

    return {
      success: true,
      safetyCaseReleases: releases,
      count: typeof data?.count === "number" ? data.count : releases.length,
      status: response.status,
    };
  } catch (error: any) {
    return {
      success: false,
      safetyCaseReleases: [],
      error: extractErrorMessage(error),
      status: 500,
    };
  }
}

export async function getSafetyCaseReleaseById(
  releaseId: number,
): Promise<SafetyCaseReleaseResponse> {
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
      `${DJANGO_API_HOST}/safetycasereleases/${releaseId}/`,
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
          `Failed to fetch release #${releaseId}.`,
        status: response.status,
      };
    }

    const data = await response.json();
    const release = data?.safetyCaseRelease || data;
    return {
      success: true,
      safetyCaseRelease: release,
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

export async function createSafetyCaseRelease(
  payload: Partial<SafetyCaseReleaseModel>,
): Promise<SafetyCaseReleaseResponse> {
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
    const response = await fetch(`${DJANGO_API_HOST}/safetycasereleases/`, {
      method: "POST",
      headers: authHeader.headers,
      body: JSON.stringify(auditedPayload),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        error:
          errData.detail ||
          errData.message ||
          "Failed to create safety case release.",
        status: response.status,
      };
    }

    const data = await response.json();
    const release = data?.safetyCaseRelease || data;
    return {
      success: true,
      safetyCaseRelease: release,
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

export async function updateSafetyCaseRelease(
  releaseId: number,
  payload: Partial<SafetyCaseReleaseModel>,
): Promise<SafetyCaseReleaseResponse> {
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
      `${DJANGO_API_HOST}/safetycasereleases/${releaseId}/`,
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
          `Failed to update release #${releaseId}.`,
        status: response.status,
      };
    }

    const data = await response.json();
    const release = data?.safetyCaseRelease || data;
    return {
      success: true,
      safetyCaseRelease: release,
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

export async function deleteSafetyCaseRelease(
  releaseId: number,
): Promise<SafetyCaseReleaseResponse> {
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
      `${DJANGO_API_HOST}/safetycasereleases/${releaseId}/`,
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
          `Failed to delete release #${releaseId}.`,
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