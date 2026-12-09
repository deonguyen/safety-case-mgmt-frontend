"use server";

import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { withCreateAudit, withUpdateAudit } from "./base-service";

const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

/* =========================================================================
   Safety Case Model Services
   ========================================================================= */

export async function getSafetyCases(
  page?: number,
  pageSize?: number,
  projectId?: number,
  levelId?: number,
  typeId?: number,
  search?: string,
): Promise<{
  safetyCases?: SafetyCaseModel[];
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
    if (projectId) params.append("project_id", projectId.toString());
    if (levelId) params.append("level_id", levelId.toString());
    if (typeId) params.append("type_id", typeId.toString());
    if (search) params.append("search", search);

    const queryString = params.toString();
    const url = queryString
      ? `${DJANGO_API_HOST}/safetycases/?${queryString}`
      : `${DJANGO_API_HOST}/safetycases/`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return { error: "Failed to fetch safety cases.", status: response.status };
    }

    const data = await response.json();
    if (data.results) {
      return { safetyCases: data.results, count: data.count, status: 200 };
    }
    return { safetyCases: Array.isArray(data) ? data : [], count: Array.isArray(data) ? data.length : 0, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}

export async function getSafetyCaseById(id: number): Promise<{
  safetyCase?: SafetyCaseModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { error: "Unauthorized", status: 401 };
  }

  try {
    const response = await fetch(`${DJANGO_API_HOST}/safetycases/${id}/`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return { error: "Failed to fetch safety case.", status: response.status };
    }

    const data = await response.json();
    return { safetyCase: data, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}

export async function createSafetyCase(data: Partial<SafetyCaseModel>): Promise<{
  success: boolean;
  safetyCase?: SafetyCaseModel;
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
    owner_id: data.owner_id ?? userId,
  });

  try {
    const response = await fetch(`${DJANGO_API_HOST}/safetycases/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return { success: false, error: errorData.detail || "Failed to create safety case.", status: response.status };
    }

    const created = await response.json();
    revalidatePath("/home");
    return { success: true, safetyCase: created, status: 201 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { success: false, error: "An unexpected error occurred.", status: 500 };
  }
}

export async function updateSafetyCase(
  id: number,
  data: Partial<SafetyCaseModel>,
): Promise<{
  success: boolean;
  safetyCase?: SafetyCaseModel;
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
    const response = await fetch(`${DJANGO_API_HOST}/safetycases/${id}/`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return { success: false, error: errorData.detail || "Failed to update safety case.", status: response.status };
    }

    const updated = await response.json();
    revalidatePath("/home");
    return { success: true, safetyCase: updated, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { success: false, error: "An unexpected error occurred.", status: 500 };
  }
}

export async function deleteSafetyCase(id: number): Promise<{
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
    const response = await fetch(`${DJANGO_API_HOST}/safetycases/${id}/`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      return { success: false, error: "Failed to delete safety case.", status: response.status };
    }

    revalidatePath("/home");
    return { success: true, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { success: false, error: "An unexpected error occurred.", status: 500 };
  }
}

/* =========================================================================
   Safety Case Level Model Services
   ========================================================================= */

export async function getSafetyCaseLevels(
  page?: number,
  pageSize?: number,
): Promise<{
  safetyCaseLevels?: SafetyCaseLevelModel[];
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
      ? `${DJANGO_API_HOST}/safetycaselevels/?${queryString}`
      : `${DJANGO_API_HOST}/safetycaselevels/`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return { error: "Failed to fetch safety case levels.", status: response.status };
    }

    const data = await response.json();
    if (data.results) {
      return { safetyCaseLevels: data.results, count: data.count, status: 200 };
    }
    return { safetyCaseLevels: Array.isArray(data) ? data : [], count: Array.isArray(data) ? data.length : 0, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}

export async function getSafetyCaseLevelById(id: number): Promise<{
  safetyCaseLevel?: SafetyCaseLevelModel;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;

  if (!accessToken) {
    return { error: "Unauthorized", status: 401 };
  }

  try {
    const response = await fetch(`${DJANGO_API_HOST}/safetycaselevels/${id}/`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return { error: "Failed to fetch safety case level.", status: response.status };
    }

    const data = await response.json();
    return { safetyCaseLevel: data, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}