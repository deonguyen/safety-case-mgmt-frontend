import { BaseModel } from "./base-model";

export interface SafetyCaseReportNodeHistoryModel extends BaseModel {
  new_statement: string;
  old_statement: string;
  project_id: number;
  safety_case_id: number;
  safety_case_report_id: number;
  safety_case_report_node_id: number;
  update_by_name?: string;
  updated_by_name?: string;
}