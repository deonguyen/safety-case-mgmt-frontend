import { auth } from "@/auth";
import { cookies } from "next/headers";
import { BaseModel } from "@/src/types/base-model";

const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

export interface ServiceResponse<T> {
  success: boolean;
  data?: T;
  results?: T[];
  count?: number;
  error?: string;
  status?: number;
}

/**
 * Resolves the authenticated user ID from Auth.js session or cookies.
 */
export async function getCurrentUserId(): Promise<number | null> {
  try {
    const sessionStore = await auth();
    const cookieStore = await cookies();
    const id =
      sessionStore?.user_id ??
      sessionStore?.user?.id ??
      cookieStore.get("user_id")?.value;

    return id ? Number(id) : null;
  } catch {
    return null;
  }
}

/**
 * Injects creation audit attributes into the model payload:
 * - created_time: Date
 * - updated_time: Date
 * - created_by_id: number | null
 * - updated_by_id: number | null
 */
export async function withCreateAudit<T extends Partial<BaseModel>>(
  data: T,
  explicitUserId?: number | null,
): Promise<T> {
  const userId =
    explicitUserId !== undefined ? explicitUserId : await getCurrentUserId();
  const now = new Date();

  return {
    ...data,
    created_time: data.created_time ?? now,
    updated_time: now,
    created_by_id: data.created_by_id ?? userId,
    updated_by_id: userId,
  };
}

/**
 * Injects update audit attributes into the model payload:
 * - updated_time: Date
 * - updated_by_id: number | null
 */
export async function withUpdateAudit<T extends Partial<BaseModel>>(
  data: T,
  explicitUserId?: number | null,
): Promise<T> {
  const userId =
    explicitUserId !== undefined ? explicitUserId : await getCurrentUserId();
  const now = new Date();

  return {
    ...data,
    updated_time: now,
    updated_by_id: userId,
  };
}

/**
 * Abstract/Generic base service providing standardized CRUD operations
 * with automatic auditing for entities extending BaseModel.
 */
export class BaseService<T extends BaseModel> {
  protected basePath: string;

  constructor(basePath: string) {
    this.basePath = basePath.replace(/^\/+|\/+$/g, "");
  }

  protected async getAuthHeaders(): Promise<{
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

  async list(queryParams?: Record<string, any>): Promise<ServiceResponse<T>> {
    const authInfo = await this.getAuthHeaders();
    if (authInfo.error) {
      return { success: false, error: authInfo.error, status: authInfo.status };
    }

    const params = new URLSearchParams();
    if (queryParams) {
      Object.entries(queryParams).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== "") {
          params.append(key, String(val));
        }
      });
    }

    const queryString = params.toString() ? `?${params.toString()}` : "";
    const url = `${DJANGO_API_HOST}/${this.basePath}/${queryString}`;

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: authInfo.headers,
        cache: "no-store",
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        return {
          success: false,
          error: errData.detail || `Failed to fetch ${this.basePath}.`,
          status: response.status,
        };
      }

      const data = await response.json();
      const results: T[] = Array.isArray(data) ? data : data.results || [];
      const count = Array.isArray(data) ? data.length : data.count ?? results.length;

      return { success: true, results, count, status: 200 };
    } catch (err) {
      console.error(`Error fetching ${this.basePath}:`, err);
      return { success: false, error: "An unexpected error occurred.", status: 500 };
    }
  }

  async getById(id: number): Promise<ServiceResponse<T>> {
    const authInfo = await this.getAuthHeaders();
    if (authInfo.error) {
      return { success: false, error: authInfo.error, status: authInfo.status };
    }

    try {
      const response = await fetch(`${DJANGO_API_HOST}/${this.basePath}/${id}/`, {
        method: "GET",
        headers: authInfo.headers,
        cache: "no-store",
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        return {
          success: false,
          error: errData.detail || `Failed to fetch item #${id}.`,
          status: response.status,
        };
      }

      const data: T = await response.json();
      return { success: true, data, status: 200 };
    } catch (err) {
      console.error(`Error fetching item #${id}:`, err);
      return { success: false, error: "An unexpected error occurred.", status: 500 };
    }
  }

  async create(payload: Partial<T>): Promise<ServiceResponse<T>> {
    const authInfo = await this.getAuthHeaders();
    if (authInfo.error) {
      return { success: false, error: authInfo.error, status: authInfo.status };
    }

    const auditedPayload = await withCreateAudit(payload);

    try {
      const response = await fetch(`${DJANGO_API_HOST}/${this.basePath}/`, {
        method: "POST",
        headers: authInfo.headers,
        body: JSON.stringify(auditedPayload),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        return {
          success: false,
          error: errData.detail || `Failed to create in ${this.basePath}.`,
          status: response.status,
        };
      }

      const created: T = await response.json();
      return { success: true, data: created, status: 201 };
    } catch (err) {
      console.error(`Error creating in ${this.basePath}:`, err);
      return { success: false, error: "An unexpected error occurred.", status: 500 };
    }
  }

  async update(id: number, payload: Partial<T>): Promise<ServiceResponse<T>> {
    const authInfo = await this.getAuthHeaders();
    if (authInfo.error) {
      return { success: false, error: authInfo.error, status: authInfo.status };
    }

    const auditedPayload = await withUpdateAudit(payload);

    try {
      const response = await fetch(`${DJANGO_API_HOST}/${this.basePath}/${id}/`, {
        method: "PATCH",
        headers: authInfo.headers,
        body: JSON.stringify(auditedPayload),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        return {
          success: false,
          error: errData.detail || `Failed to update item #${id}.`,
          status: response.status,
        };
      }

      const updated: T = await response.json();
      return { success: true, data: updated, status: 200 };
    } catch (err) {
      console.error(`Error updating item #${id}:`, err);
      return { success: false, error: "An unexpected error occurred.", status: 500 };
    }
  }

  async delete(id: number): Promise<ServiceResponse<null>> {
    const authInfo = await this.getAuthHeaders();
    if (authInfo.error) {
      return { success: false, error: authInfo.error, status: authInfo.status };
    }

    try {
      const response = await fetch(`${DJANGO_API_HOST}/${this.basePath}/${id}/`, {
        method: "DELETE",
        headers: authInfo.headers,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        return {
          success: false,
          error: errData.detail || `Failed to delete item #${id}.`,
          status: response.status,
        };
      }

      return { success: true, status: 204 };
    } catch (err) {
      console.error(`Error deleting item #${id}:`, err);
      return { success: false, error: "An unexpected error occurred.", status: 500 };
    }
  }
}