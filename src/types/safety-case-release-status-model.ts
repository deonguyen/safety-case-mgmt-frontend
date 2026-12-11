import { BaseModel } from "./base-model";

export interface SafetyCaseReleaseStatusModel extends BaseModel {
  code: string;
  description?: string | null;
  name: string;
}