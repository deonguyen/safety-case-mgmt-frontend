"use server";

import { cookies } from "next/headers";
import { auth } from "@/auth";
import { GsnElementModel } from "@/src/types/gsn-element-model";

const DJANGO_API_HOST = process.env.DJANGO_API_HOST;

export async function getGsnElements(
  page?: number,
  pageSize?: number,
): Promise<{
  gsnElements?: GsnElementModel[];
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
      ? `${DJANGO_API_HOST}/gsnelements/?${queryString}`
      : `${DJANGO_API_HOST}/gsnelements/`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return { error: "Failed to fetch GSN elements.", status: response.status };
    }

    const data = await response.json();
    if (data.results) {
      return { gsnElements: data.results, count: data.count, status: 200 };
    }
    return { gsnElements: Array.isArray(data) ? data : [], count: Array.isArray(data) ? data.length : 0, status: 200 };
  } catch (error) {
    console.error("Cannot connect to backend API:", error);
    return { error: "An unexpected error occurred.", status: 500 };
  }
}