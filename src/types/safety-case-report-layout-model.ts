import { BaseModel } from "./base-model";

export interface NodePosition {
  x: number;
  y: number;
}

export interface SafetyCaseReportLayoutModel extends BaseModel {
  layout: Record<string, NodePosition> | Record<string, unknown>;
  project_id: number;
  user_id: number;
}