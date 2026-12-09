import { BaseModel } from "./base-model";

export interface SafetyCaseReportStatusModel extends BaseModel {
  code: string;
  description?: string | null;
  name: string;
}