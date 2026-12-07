export interface SafetyCaseModel {
  /** Primary key ID inherited from AuditBaseModel */
  id: number;

  /** Unique safety case code (e.g., 'SC-001') */
  code: string;

  /** Display name of the safety case */
  name: string;

  /** Primary argument statement / claim of the safety case */
  statement: string;
  
  /** Foreign key reference to SafetyCaseStatusModel */
  status_id: number;
  status_code: string;

  /** Foreign key reference to Project */
  project_id: number;

  /** Foreign key reference to SafetyCaseLevelModel */
  level_id: number;

  /** Foreign key reference to User (owner) */
  owner_id: number;

  /** Foreign key reference to SafetyCaseTypeModel */
  type_id: number;

  parent_id?: number | null;

  /** Audit trail timestamps and user references inherited from AuditBaseModel */
  created_at?: Date | string;
  updated_at?: Date | string;
  created_by?: number | null;
  updated_by?: number | null;
}