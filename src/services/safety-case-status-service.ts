"use server";

import { auth } from "@/auth";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";

const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

/**
 * Fetches a list of safety case statuses from the Django API.
 * Supports pagination.
 *
 * @param page The page number to fetch.
 * @param pageSize The number of items per page.
 * @returns A promise resolving to the list of statuses, total count, or an error message.
 */
export async function getSafetyCaseStatuses(
  page?: number,
  pageSize?: number,
): Promise<{
  safetyCaseStatuses?: SafetyCaseStatusModel[];
  count?: number;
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
    if (page) params.append("page", page.toString());
    if (pageSize) params.append("page_size", pageSize.toString());

    const queryString = params.toString();
    const url = queryString
      ? `${DJANGO_API_HOST}/safetycasestatuses/?${queryString}`
      : `${DJANGO_API_HOST}/safetycasestatuses/`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        error: "Failed to fetch safety case statuses.",
        status: response.status,
      };
    }

    const data = await response.json();
    if (data.results) {
      return { safetyCaseStatuses: data.results, count: data.count, status: 200 };
    }
    return {
      safetyCaseStatuses: Array.isArray(data) ? data : [],
      count: Array.isArray(data) ? data.length : 0,
      status: 200,
    };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Fetches a single safety case status by ID.
 *
 * @param id The ID of the status to retrieve.
 * @returns A promise resolving to the status model or an error message.
 */
export async function getSafetyCaseStatusById(id: number): Promise<{
  safetyCaseStatus?: SafetyCaseStatusModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { error: "Unauthorized", status: 401 };
  }

  try {
    const response = await fetch(`${DJANGO_API_HOST}/safetycasestatuses/${id}/`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        error: "Failed to fetch safety case status.",
        status: response.status,
      };
    }

    const data = await response.json();
    return { safetyCaseStatus: data, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}