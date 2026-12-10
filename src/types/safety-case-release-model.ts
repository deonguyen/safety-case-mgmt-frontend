import { ProjectModel } from "./project-model";

export interface SafetyCaseReleaseModel {
  /** Primary key ID inherited from AuditBaseModel */
  id: number;

  /** Release title */
  title: string;

  /** Detailed release description */
  description?: string;

  /** Foreign key referencing Project (db_column="project_id") */
  project_id?: number | null;

  /** Optional nested or ID reference depending on serializer representation */
  project?: ProjectModel | number | null;

  /** Release version identifier (e.g. '0.0.1', '1.0.0') */
  version?: string;

  /** Audit trail timestamps and user references inherited from AuditBaseModel */
  created_at?: Date | string;
  updated_at?: Date | string;
  created_by?: number | null;
  updated_by?: number | null;
  created_by_id?: number | null;
  updated_by_id?: number | null;
}