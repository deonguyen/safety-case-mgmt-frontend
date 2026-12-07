export interface SafetyCaseLevelModel {
  /** Primary key ID inherited from AuditBaseModel */
  id: number;

  /** Unique safety case level code */
  code: string;

  /** Description of the safety case level */
  description?: string | null;

  /** Display name of the safety case level */
  name: string;

  /** Audit trail timestamps and user references inherited from AuditBaseModel */
  created_at?: Date | string;
  updated_at?: Date | string;
  created_by?: number | null;
  updated_by?: number | null;
}
