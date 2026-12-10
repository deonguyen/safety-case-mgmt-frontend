import { BaseModel } from "./base-model";

export interface CommentTypeModel extends BaseModel {
  code: string;
  description?: string | null;
  name: string;
}