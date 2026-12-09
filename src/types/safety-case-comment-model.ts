import { BaseModel } from "./base-model";
import { CommentTypeModel } from "./comment-type-model";
import { ProjectModel } from "./project-model";
import { SafetyCaseModel } from "./safety-case-model";

export interface SafetyCaseCommentModel extends BaseModel {
  comment: string;
  is_resolved: boolean;
  project_id: number;
  safety_case_id: number;
  type_code: string;
  type_id: number;
}