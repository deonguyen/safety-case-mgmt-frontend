import { BaseModel } from "./base-model";

export interface SafetyCaseReportNodeHistoryModel extends BaseModel {
  new_statement: string;
  old_statement: string;
  safety_case_id: number;
  safety_case_report_id: number;
  safety_case_report_node_id: number;
}