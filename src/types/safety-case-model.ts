import { BaseModel } from "./base-model";

export interface SafetyCaseModel extends BaseModel {
  code: string;
  level_id: number;
  name: string;
  owner_id: number;
  parent_id?: number | null;
  project_id: number;
  statement: string;
  status_code: string;
  status_id: number;
  type_id: number;
}
