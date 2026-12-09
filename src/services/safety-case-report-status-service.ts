/**
 * @file Service module for fetching safety case report statuses from the backend.
 */
"use server";

import { cookies } from "next/headers";
import { auth } from "@/auth";
import { SafetyCaseReportStatusModel } from "@/src/types/safety-case-report-status-model";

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
 * Fetches safety case report statuses from the Django backend.
 * Supports optional pagination and keyword search.
 */
export async function getSafetyCaseReportStatuses(
  page?: number,
  pageSize?: number,
  search?: string,
): Promise<{
  safetyCaseReportStatuses?: SafetyCaseReportStatusModel[];
  count?: number;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { error: authHeader.error, status: authHeader.status };
  }

  try {
    const params = new URLSearchParams();
    if (page) params.append("page", page.toString());
    if (pageSize) params.append("page_size", pageSize.toString());
    if (search) params.append("search", search);

    const queryString = params.toString();
    const url = queryString
      ? `${DJANGO_API_HOST}/safetycasereportstatuses/?${queryString}`
      : `${DJANGO_API_HOST}/safetycasereportstatuses/`;

    const response = await fetch(url, {
      method: "GET",
      headers: authHeader.headers,
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        error: "Failed to fetch safety case report statuses.",
        status: response.status,
      };
    }

    const data = await response.json();
    if (data.results) {
      return {
        safetyCaseReportStatuses: data.results,
        count: data.count,
        status: 200,
      };
    }
    return {
      safetyCaseReportStatuses: Array.isArray(data) ? data : [],
      count: Array.isArray(data) ? data.length : 0,
      status: 200,
    };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Fetches a single safety case report status by ID.
 */
export async function getSafetyCaseReportStatusById(id: number): Promise<{
  safetyCaseReportStatus?: SafetyCaseReportStatusModel;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { error: authHeader.error, status: authHeader.status };
  }

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereportstatuses/${id}/`,
      {
        method: "GET",
        headers: authHeader.headers,
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return {
        error: `Failed to fetch safety case report status #${id}.`,
        status: response.status,
      };
    }

    const data: SafetyCaseReportStatusModel = await response.json();
    return { safetyCaseReportStatus: data, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}