import { BaseModel } from "./base-model";

export interface SafetyCaseReleaseNodeModel extends BaseModel {
  code: string;
  level_id: number;
  name: string;
  owner_id: number;
  parent_id?: number | null;
  project_id: number;
  safety_case_id: number;
  safety_case_release_id: number;
  safety_case_report_id: number;
  safety_case_report_node_id: number;
  statement: string;
  status_code: string;
  status_id: number;
  type_id: number;
  version: string;
}