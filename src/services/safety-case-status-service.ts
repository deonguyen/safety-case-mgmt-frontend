"use server";

import { auth } from "@/auth";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";

const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

/**
 * Fetches safety case statuses from the Django API backend.
 * @returns A promise that resolves to a list of statuses or an error.
 */
export async function getSafetyCaseStatuses(): Promise<{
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
    const response = await fetch(`${DJANGO_API_HOST}/safetycasestatuses/`, {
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