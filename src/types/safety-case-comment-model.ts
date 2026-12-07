import { SafetyCaseModel } from "./safety-case-model";

export interface SafetyCaseCommentModel {
  /** Primary key ID inherited from AuditBaseModel */
  id: number;

  /** Foreign key referencing the associated safety case (db_column="safety_case_id") */
  safety_case_id: number;

  /** Optional nested or ID reference depending on serializer representation */
  safety_case?: SafetyCaseModel | number;

  /** Reason or classification for the comment (Blocker/Defect, Question, Suggestion) */
  block_reason?: string;

  /** Comment body text */
  comment: string;

  /** Foreign key reference to Project */
  project_id: number;

  /** Optional author username or name if populated by serializer */
  user_name?: string;

  /** Audit trail timestamps and user references inherited from AuditBaseModel */
  created_at?: Date | string;
  updated_at?: Date | string;
  created_by?: number | null;
  updated_by?: number | null;
}