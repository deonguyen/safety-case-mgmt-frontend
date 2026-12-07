export interface SafetyCaseLevelModel {
  /** Primary key ID inherited from AuditBaseModel */
  id: number;

  /** Unique safety case level code */
  code: string;

  /** Display name of the safety case level */
  name: string;

  /** Optional description explaining the scope or criteria for this level */
  description?: string | null;

  /** Audit trail timestamps and user references inherited from AuditBaseModel */
  created_at?: Date | string;
  updated_at?: Date | string;
  created_by?: number | null;
  updated_by?: number | null;
}