export interface CommentTypeModel {
  /** Primary key ID inherited from AuditBaseModel */
  id: number;

  /** Unique comment type code (e.g. 'QUESTION', 'DEFECT', 'SUGGESTION') */
  code: string;

  /** Display name of the comment type */
  name: string;

  /** Audit trail timestamps and user references inherited from AuditBaseModel */
  created_at?: Date | string;
  updated_at?: Date | string;
  created_by?: number | null;
  updated_by?: number | null;
}