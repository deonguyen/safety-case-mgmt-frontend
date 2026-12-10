import { BaseModel } from "./base-model";

export interface UserSettingModel extends BaseModel {
  page_size: number;
  project_id: number;
  theme: string;
  user_id: number;
}
