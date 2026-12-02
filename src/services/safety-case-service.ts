"use server";

import { cookies } from "next/headers";
import { auth } from "@/auth";
import { GsnNode } from "@/src/app/home/types";

const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

export async function createSafetyCaseNode(node: GsnNode): Promise<{
  success: boolean;
  data?: any;
  error?: string;
  status?: number;
}> {
  const sessionStore = await auth();
  const accessToken = sessionStore?.accessToken;
  const cookieStore = await cookies();
  const projectId = cookieStore.get("project_id")?.value;

  if (!accessToken) {
    return { success: false, error: "Unauthorized. Please log in.", status: 401 };
  }

  const payload = {
    node_id: node.id,
    pillar_id: node.pillarId,
    type: node.type,
    title: node.title,
    description: node.description,
    parent_id: node.parentId || null,
    project_id: projectId ? parseInt(projectId, 10) : null,
  };

  try {
    let response = await fetch(`${DJANGO_API_HOST}/safetycases/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });

    if (response.status === 404) {
      response = await fetch(`${DJANGO_API_HOST}/sefetycases/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      });
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return { success: false, error: errorData.detail || errorData.error || "Failed to save safety case node.", status: response.status };
    }

    const data = await response.json().catch(() => null);
    return { success: true, data, status: response.status };
  } catch (error) {
    return { success: false, error: "An unexpected error occurred while connecting to the backend.", status: 500 };
  }
}