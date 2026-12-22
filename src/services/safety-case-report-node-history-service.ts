/**
 * @file Service module for managing safety case report node histories.
 */
"use server";

import { BaseService, ServiceResponse } from "./base-service";
import { SafetyCaseReportNodeHistoryModel } from "@/src/types/safety-case-report-node-history-model";

const service = new BaseService<SafetyCaseReportNodeHistoryModel>(
  "safetycasereportnodehistories",
);

/**
 * Retrieves a list of safety case report node history records with optional filters.
 */
export async function getSafetyCaseReportNodeHistories(
  queryParams?: Record<string, any>,
): Promise<
  ServiceResponse<SafetyCaseReportNodeHistoryModel> & {
    safetyCaseReportNodeHistories?: SafetyCaseReportNodeHistoryModel[];
  }
> {
  const res = await service.list(queryParams);
  return {
    ...res,
    safetyCaseReportNodeHistories: res.results,
  };
}

/**
 * Retrieves a single safety case report node history record by its ID.
 */
export async function getSafetyCaseReportNodeHistoryById(
  id: number,
): Promise<
  ServiceResponse<SafetyCaseReportNodeHistoryModel> & {
    safetyCaseReportNodeHistory?: SafetyCaseReportNodeHistoryModel;
  }
> {
  const res = await service.getById(id);
  return {
    ...res,
    safetyCaseReportNodeHistory: res.data,
  };
}

/**
 * Retrieves all history records for a specific safety case report node.
 */
export async function getSafetyCaseReportNodeHistoriesByReportNodeId(
  reportNodeId: number,
): Promise<
  ServiceResponse<SafetyCaseReportNodeHistoryModel> & {
    safetyCaseReportNodeHistories?: SafetyCaseReportNodeHistoryModel[];
  }
> {
  return getSafetyCaseReportNodeHistories({
    safety_case_report_node_id: reportNodeId,
  });
}

/**
 * Creates a new safety case report node history record.
 */
export async function createSafetyCaseReportNodeHistory(
  payload: Partial<SafetyCaseReportNodeHistoryModel>,
): Promise<
  ServiceResponse<SafetyCaseReportNodeHistoryModel> & {
    safetyCaseReportNodeHistory?: SafetyCaseReportNodeHistoryModel;
  }
> {
  const res = await service.create(payload);
  return {
    ...res,
    safetyCaseReportNodeHistory: res.data,
  };
}

/**
 * Updates an existing safety case report node history record.
 */
export async function updateSafetyCaseReportNodeHistory(
  id: number,
  payload: Partial<SafetyCaseReportNodeHistoryModel>,
): Promise<
  ServiceResponse<SafetyCaseReportNodeHistoryModel> & {
    safetyCaseReportNodeHistory?: SafetyCaseReportNodeHistoryModel;
  }
> {
  const res = await service.update(id, payload);
  return {
    ...res,
    safetyCaseReportNodeHistory: res.data,
  };
}

/**
 * Deletes a safety case report node history record by its ID.
 */
export async function deleteSafetyCaseReportNodeHistory(
  id: number,
): Promise<ServiceResponse<null>> {
  return service.delete(id);
}