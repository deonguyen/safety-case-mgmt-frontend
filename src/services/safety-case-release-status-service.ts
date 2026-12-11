/**
 * @file Service module for fetching safety case release statuses from the backend.
 */
"use server";

import { cookies } from "next/headers";
import { auth } from "@/auth";
import { SafetyCaseReleaseStatusModel } from "@/src/types/safety-case-release-status-model";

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
 * Fetches safety case  statuses from the Django backend.
 * Supports optional pagination and keyword search.
 */
export async function getSafetyCaseReleaseStatuses(
  page?: number,
  pageSize?: number,
  search?: string,
): Promise<{
  safetyCaseReleaseStatuses?: SafetyCaseReleaseStatusModel[];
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
      ? `${DJANGO_API_HOST}/safetycasereleasestatuses/?${queryString}`
      : `${DJANGO_API_HOST}/safetycasereleasestatuses/`;

    const response = await fetch(url, {
      method: "GET",
      headers: authHeader.headers,
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        error: "Failed to fetch safety case release statuses.",
        status: response.status,
      };
    }

    const data = await response.json();
    if (data.results) {
      return {
        safetyCaseReleaseStatuses: data.results,
        count: data.count,
        status: 200,
      };
    }
    return {
      safetyCaseReleaseStatuses: Array.isArray(data) ? data : [],
      count: Array.isArray(data) ? data.length : 0,
      status: 200,
    };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Fetches a single safety case release status by ID.
 */
export async function getSafetyCaseReleaseStatusById(id: number): Promise<{
  safetyCaseReleaseStatus?: SafetyCaseReleaseStatusModel;
  error?: string;
  status?: number;
}> {
  const authHeader = await getAuthHeaders();
  if (authHeader.error) {
    return { error: authHeader.error, status: authHeader.status };
  }

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereleasestatuses/${id}/`,
      {
        method: "GET",
        headers: authHeader.headers,
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return {
        error: `Failed to fetch safety case release status #${id}.`,
        status: response.status,
      };
    }

    const data: SafetyCaseReleaseStatusModel = await response.json();
    return { safetyCaseReleaseStatus: data, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}