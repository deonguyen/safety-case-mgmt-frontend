import { BaseModel } from "./base-model";
import { ProjectModel } from "./project-model";
import { SafetyCaseReportModel } from "./safety-case-report-model";

export interface SafetyCaseReleaseModel extends BaseModel {
  description?: string | null;
  project_id: number;
  safety_case_report_id: number;
  title: string;
  version?: string;
}