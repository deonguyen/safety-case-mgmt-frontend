"use server";

import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { SafetyCaseReportLayoutModel } from "@/src/types/safety-case-report-layout-model";
import { withCreateAudit, withUpdateAudit } from "./base-service";

const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

/**
 * Fetches a list of safety case layouts from the Django API.
 */
export async function getSafetyCaseReportLayoutBySafetyCaseReportId(
  safetyCaseReportId: number,
  projectId: number,
): Promise<{
  success: boolean;
  safetyCaseLayout?: SafetyCaseReportLayoutModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { success: false, error: "Unauthorized", status: 401 };
  }

  try {
    const params = new URLSearchParams();
    if (projectId) params.append("project_id", projectId.toString());
    if (safetyCaseReportId)
      params.append("safety_case_report_id", safetyCaseReportId.toString());
    
    const queryString = params.toString();
    const url = queryString
      ? `${DJANGO_API_HOST}/safetycasereportlayouts/?${queryString}`
      : `${DJANGO_API_HOST}/safetycasereportlayouts/`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        success: false,
        error: "Failed to fetch safety case layouts.",
        status: response.status,
      };
    }

    const data = await response.json();
    const results: SafetyCaseReportLayoutModel[] = Array.isArray(data)
      ? data
      : Array.isArray(data.results)
      ? data.results
      : data
      ? [data]
      : [];

    const reportLayoutName = `safety_case_report_layout_${safetyCaseReportId}`;
    let matched =
      results.find(
        (l: any) =>
          Number(l.safety_case_report_id) === Number(safetyCaseReportId) ||
          l.name === reportLayoutName,
      ) || results[0];

    if (!matched && projectId) {
      const fallbackRes = await fetch(
        `${DJANGO_API_HOST}/safetycasereportlayouts/?project_id=${projectId}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          cache: "no-store",
        },
      );
      if (fallbackRes.ok) {
        const fallbackData = await fallbackRes.json();
        const fallbackList: SafetyCaseReportLayoutModel[] = Array.isArray(fallbackData)
          ? fallbackData
          : Array.isArray(fallbackData.results)
          ? fallbackData.results
          : [];
        matched = fallbackList.find(
          (l: any) =>
            Number(l.safety_case_report_id) === Number(safetyCaseReportId) ||
            l.name === reportLayoutName,
        );
      }
    }

    return {
      success: true,
      safetyCaseLayout: matched || undefined,
      status: 200,
    };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { success: false, error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Fetches a single safety case layout by ID.
 */
export async function getSafetyCaseReportLayoutById(id: number): Promise<{
  success: boolean;
  safetyCaseLayout?: SafetyCaseReportLayoutModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { success: false, error: "Unauthorized", status: 401 };
  }

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereportlayouts/${id}/`,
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
        success: false,
        error: "Failed to fetch safety case layout.",
        status: response.status,
      };
    }

    const data = await response.json();
    return { success: true, safetyCaseLayout: data, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { success: false, error: "An unexpected error occurred.", status: 500 };
  }
}

/**
 * Creates a new safety case layout record.
 */
export async function createSafetyCaseReportLayout(
  data: Partial<SafetyCaseReportLayoutModel>,
): Promise<{
  success: boolean;
  safetyCaseLayout?: SafetyCaseReportLayoutModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { success: false, error: "Unauthorized", status: 401 };
  }

  const userId = Number(sessionStore?.user?.id) || null;
  const payload = await withCreateAudit({
    ...data,
    user: data.user_id ?? userId,
    user_id: data.user_id ?? userId,
  });

  try {
    const response = await fetch(`${DJANGO_API_HOST}/safetycasereportlayouts/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return {
        success: false,
        error: errorData.detail || "Failed to create safety case layout.",
        status: response.status,
      };
    }

    const created = await response.json();
    revalidatePath("/home");
    return { success: true, safetyCaseLayout: created, status: 201 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return {
      success: false,
      error: "An unexpected error occurred.",
      status: 500,
    };
  }
}

/**
 * Updates an existing safety case layout by ID.
 */
export async function updateSafetyCaseReportLayout(
  id: number,
  data: Partial<SafetyCaseReportLayoutModel>,
): Promise<{
  success: boolean;
  safetyCaseLayout?: SafetyCaseReportLayoutModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { success: false, error: "Unauthorized", status: 401 };
  }

  const payload = await withUpdateAudit(data);

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereportlayouts/${id}/`,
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
        error: errorData.detail || "Failed to update safety case layout.",
        status: response.status,
      };
    }

    const updated = await response.json();
    revalidatePath("/home");
    return { success: true, safetyCaseLayout: updated, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return {
      success: false,
      error: "An unexpected error occurred.",
      status: 500,
    };
  }
}

/**
 * Deletes a safety case layout by ID.
 */
export async function deleteSafetyCaseReportLayout(id: number): Promise<{
  success: boolean;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { success: false, error: "Unauthorized", status: 401 };
  }

  try {
    const response = await fetch(
      `${DJANGO_API_HOST}/safetycasereportlayouts/${id}/`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    );

    if (!response.ok) {
      return {
        success: false,
        error: "Failed to delete safety case layout.",
        status: response.status,
      };
    }

    revalidatePath("/home");
    return { success: true, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return {
      success: false,
      error: "An unexpected error occurred.",
      status: 500,
    };
  }
}
