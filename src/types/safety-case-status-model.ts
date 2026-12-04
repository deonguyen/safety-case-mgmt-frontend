export interface SafetyCaseStatusModel {
  /** Primary key ID inherited from AuditBaseModel */
  id: number;

  /** Unique safety case code (e.g., 'SC-001') */
  code: string;

  /** Display name of the safety case */
  name: string;

  /** Audit trail timestamps and user references inherited from AuditBaseModel */
  created_at?: Date | string;
  updated_at?: Date | string;
  created_by?: number | null;
  updated_by?: number | null;
}