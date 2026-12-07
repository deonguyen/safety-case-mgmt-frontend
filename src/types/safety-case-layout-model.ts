export interface NodePosition {
  x: number;
  y: number;
}

export interface SafetyCaseLayoutModel {
  /** Primary key ID inherited from AuditBaseModel */
  id: number;

  /** Unique layout name */
  name: string;

  /** Saved diagram layout mapping node IDs to coordinates or layout properties */
  layout: Record<string, NodePosition> | Record<string, unknown>;

  /** Foreign key reference to Project */
  project_id: number;
  
  /** Foreign key referencing the user who owns this layout (db_column="user_id") */
  user_id?: number | null;

  /** Audit trail timestamps and user references inherited from AuditBaseModel */
  created_at?: Date | string;
  updated_at?: Date | string;
  created_by?: number | null;
  updated_by?: number | null;
}