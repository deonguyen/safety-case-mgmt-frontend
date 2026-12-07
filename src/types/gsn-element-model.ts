export interface GsnElementModel {
  /** Primary key ID inherited from AuditBaseModel */
  id: number;
  /** Unique GSN element type (e.g., 'goal', 'strategy', 'evidence', 'context') */
  type: string;
  /** Visual node shape (e.g., 'rectangle', 'parallelogram', 'circle', 'rounded-rectangle') */
  shape: string;
  /** Optional description for the GSN element */
  description: string | null;
  /** Audit trail timestamps and user references inherited from AuditBaseModel */
  created_at?: Date | string;
  updated_at?: Date | string;
  created_by?: number | null;
  updated_by?: number | null;
}