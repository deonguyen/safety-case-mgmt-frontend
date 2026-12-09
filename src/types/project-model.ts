import { BaseModel } from "./base-model";

export interface ProjectModel extends BaseModel {
  code: string;
  description: string;
  name: string;
  owner_user_id: number;
}
