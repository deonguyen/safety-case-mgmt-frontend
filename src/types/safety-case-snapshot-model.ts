export interface SafetyCaseSnapshotModel {
  /** Primary key ID inherited from AuditBaseModel */
  id: number;

  /** Unique safety case code (e.g., 'SC-001') */
  code: string;

  /** Display name of the safety case */
  name: string;

  /** Primary argument statement / claim of the safety case */
  statement: string;

  /** Lifecycle status of the safety case (e.g., 'Draft', 'Under Review', 'Approved') */
  status?: string | null;

  /** Foreign key reference to SafetyCaseStatusModel */
  status_id?: number | null;

  /** Foreign key reference to Project */
  project_id: number;

  /** Foreign key reference to SafetyCaseLevelModel */
  level_id?: number | null;

  /** Foreign key reference to User (owner) */
  owner_id?: number | null;

  /** Foreign key reference to SafetyCaseTypeModel */
  type_id?: number | null;

  parent_id?: number | null;

  version: string;

  /** Audit trail timestamps and user references inherited from AuditBaseModel */
  created_at?: Date | string;
  updated_at?: Date | string;
  created_by?: number | null;
  updated_by?: number | null;
}
