import { CommentTypeModel } from "./comment-type-model";
import { ProjectModel } from "./project-model";
import { SafetyCaseModel } from "./safety-case-model";

export interface SafetyCaseCommentModel {
  /** Primary key ID inherited from AuditBaseModel */
  id: number;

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

  /** Audit trail timestamps and user references inherited from AuditBaseModel */
  created_at?: Date | string;
  updated_at?: Date | string;
  created_by?: number | null;
  updated_by?: number | null;
}