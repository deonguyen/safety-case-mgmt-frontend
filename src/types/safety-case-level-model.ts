import { BaseModel } from "./base-model";

export interface SafetyCaseLevelModel extends BaseModel {
  code: string;
  description: string;
  name: string;
}
