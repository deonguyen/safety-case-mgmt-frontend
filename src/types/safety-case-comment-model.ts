import { BaseModel } from "./base-model";
import { CommentTypeModel } from "./comment-type-model";
import { ProjectModel } from "./project-model";
import { SafetyCaseModel } from "./safety-case-model";

export interface SafetyCaseCommentModel extends BaseModel {
  /** Comment body text */
  comment: string;

  /** Indicates whether the comment issue has been resolved */
  is_resolved?: boolean;

  /** Foreign key reference to Project */
  project_id: number;

  /** Foreign key referencing the associated safety case (db_column="safety_case_id") */
  safety_case_id: number;

  /** Foreign key reference to CommentTypeModel (db_column="type_id") */
  type_id: number;
}