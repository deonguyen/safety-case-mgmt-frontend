import { BaseModel } from "./base-model";

export interface ProjectSettingsModel extends BaseModel {
  github_url: string;
  jama_project_id: number;
  jama_url: string;
  project_id: number;
  project_name: string;
}
