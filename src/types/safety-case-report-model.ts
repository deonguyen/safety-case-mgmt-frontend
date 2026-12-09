import { BaseModel } from "./base-model";

export interface SafetyCaseReportModel extends BaseModel {
  description?: string | null;
  project_id: number;
  reporter_id: number;
  reviewer_email?: string | null;
  reviewer_id?: number | null;
  status_code: string;
  status_id: number;
  title: string;
  version: string;
}
