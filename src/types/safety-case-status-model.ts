import { BaseModel } from "./base-model";

export interface SafetyCaseStatusModel extends BaseModel {
  code: string;
  description: string;
  name: string;
}