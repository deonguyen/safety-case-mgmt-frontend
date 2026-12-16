/**
 * @file Service module for SafetyCaseReportModel CRUD operations.
 */
"use server";

import { cookies } from "next/headers";
import { auth } from "@/auth";
import { SafetyCaseReportModel } from "@/src/types/safety-case-report-model";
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
 * Retrieves safety case reports filtered by project and pagination.
 */
export async function getSafetyCaseReportsByStatusId(
  statusId: number,
  projectId: number,
  page?: number,
  pageSize?: number,
): Promise<{
  success: boolean;
  safetyCaseReports?: SafetyCaseReportModel[];
  total?: number;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { success: false, error: authHeader.error, status: authHeader.status };
  }

  const params = new URLSearchParams();
  if (statusId !== undefined && statusId !== null) {
    params.append("status_id", String(statusId));
  }
  if (projectId !== undefined && projectId !== null) {
    params.append("project_id", String(projectId));
  }
  if (page !== undefined && page !== null) {
    params.append("page", String(page));
  }
  if (pageSize !== undefined && pageSize !== null) {
    params.append("page_size", String(pageSize));
  }

  const queryString = params.toString() ? `?${params.toString()}` : "";

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereports/${queryString}`,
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
        error: errData.detail || "Failed to fetch safety case reports.",
        status: response.status,
      };
    }

    const data = await response.json();
    const safetyCaseReports: SafetyCaseReportModel[] = Array.isArray(data)
      ? data
      : data.results || [];
    const total = Array.isArray(data) ? data.length : data.count || safetyCaseReports.length;

    return { success: true, safetyCaseReports, total, status: 200 };
  } catch (err) {
    console.error("Error fetching safety case reports:", err);
    return { success: false, error: `Connection error: ${err}`, status: 500 };
  }
}

/**
 * Retrieves safety case reports filtered by project and pagination.
 */
export async function getSafetyCaseReports(
  projectId: number,
  page?: number,
  pageSize?: number,
): Promise<{
  success: boolean;
  safetyCaseReports?: SafetyCaseReportModel[];
  total?: number;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { success: false, error: authHeader.error, status: authHeader.status };
  }

  const params = new URLSearchParams();
  if (projectId !== undefined && projectId !== null) {
    params.append("project_id", String(projectId));
  }
  if (page !== undefined && page !== null) {
    params.append("page", String(page));
  }
  if (pageSize !== undefined && pageSize !== null) {
    params.append("page_size", String(pageSize));
  }

  const queryString = params.toString() ? `?${params.toString()}` : "";

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereports/${queryString}`,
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
        error: errData.detail || "Failed to fetch safety case reports.",
        status: response.status,
      };
    }

    const data = await response.json();
    const safetyCaseReports: SafetyCaseReportModel[] = Array.isArray(data)
      ? data
      : data.results || [];
    const total = Array.isArray(data) ? data.length : data.count || safetyCaseReports.length;

    return { success: true, safetyCaseReports, total, status: 200 };
  } catch (err) {
    console.error("Error fetching safety case reports:", err);
    return { success: false, error: `Connection error: ${err}`, status: 500 };
  }
}

/**
 * Retrieves a single safety case report by ID.
 */
export async function getSafetyCaseReportById(
  id: number,
): Promise<{
  success: boolean;
  safetyCaseReport?: SafetyCaseReportModel;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { success: false, error: authHeader.error, status: authHeader.status };
  }

  try {
    const response = await fetch(`${DJANGO_API_HOST}/safetycasereports/${id}/`, {
      method: "GET",
      headers: authHeader.headers,
      cache: "no-store",
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errData.detail || `Failed to fetch report #${id}.`,
        status: response.status,
      };
    }

    const safetyCaseReport: SafetyCaseReportModel = await response.json();
    return { success: true, safetyCaseReport, status: 200 };
  } catch (err) {
    console.error(`Error fetching safety case report #${id}:`, err);
    return { success: false, error: `Connection error: ${err}`, status: 500 };
  }
}

/**
 * Creates a new safety case report.
 */
export async function createSafetyCaseReport(
  reportData: Partial<SafetyCaseReportModel>,
): Promise<{
  success: boolean;
  safetyCaseReport?: SafetyCaseReportModel;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { success: false, error: authHeader.error, status: authHeader.status };
  }

  const auditedPayload = await withCreateAudit(reportData);

  try {
    const response = await fetch(`${DJANGO_API_HOST}/safetycasereports/`, {
      method: "POST",
      headers: authHeader.headers,
      body: JSON.stringify(auditedPayload),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errData.detail || "Failed to create safety case report.",
        status: response.status,
      };
    }

    const safetyCaseReport: SafetyCaseReportModel = await response.json();
    return { success: true, safetyCaseReport, status: 201 };
  } catch (err) {
    console.error("Error creating safety case report:", err);
    return { success: false, error: `Connection error: ${err}`, status: 500 };
  }
}

/**
 * Updates an existing safety case report.
 */
export async function updateSafetyCaseReport(
  id: number,
  reportData: Partial<SafetyCaseReportModel>,
): Promise<{
  success: boolean;
  safetyCaseReport?: SafetyCaseReportModel;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { success: false, error: authHeader.error, status: authHeader.status };
  }

  const auditedPayload = await withUpdateAudit(reportData);

  try {
    const response = await fetch(`${DJANGO_API_HOST}/safetycasereports/${id}/`, {
      method: "PATCH",
      headers: authHeader.headers,
      body: JSON.stringify(auditedPayload),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errData.detail || `Failed to update safety case report #${id}.`,
        status: response.status,
      };
    }

    const safetyCaseReport: SafetyCaseReportModel = await response.json();
    return { success: true, safetyCaseReport, status: 200 };
  } catch (err) {
    console.error(`Error updating safety case report #${id}:`, err);
    return { success: false, error: `Connection error: ${err}`, status: 500 };
  }
}

/**
 * Deletes a safety case report by ID.
 */
export async function deleteSafetyCaseReport(
  id: number,
): Promise<{ success: boolean; error?: string; status?: number }> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { success: false, error: authHeader.error, status: authHeader.status };
  }

  try {
    const response = await fetch(`${DJANGO_API_HOST}/safetycasereports/${id}/`, {
      method: "DELETE",
      headers: authHeader.headers,
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errData.detail || `Failed to delete report #${id}.`,
        status: response.status,
      };
    }

    return { success: true, status: 204 };
  } catch (err) {
    console.error(`Error deleting safety case report #${id}:`, err);
    return { success: false, error: `Connection error: ${err}`, status: 500 };
  }
}