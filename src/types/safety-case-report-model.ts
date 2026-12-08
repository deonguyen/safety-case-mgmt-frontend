import { ProjectModel } from "./project-model";
import { UserModel } from "./user-model";

export interface SafetyCaseReportModel {
  /** Primary key ID inherited from AuditBaseModel */
  id: number;

  /** Report title */
  title: string;

  /** Detailed report description */
  description?: string;

  /** Foreign key referencing User (db_column="reporter_id") */
  reporter_id?: number | null;

  /** Optional nested or ID reference depending on serializer representation */
  reporter?: UserModel | number | null;

  /** Optional convenience fields populated by backend serializer */
  reporter_name?: string | null;
  reporter_email?: string | null;

  /** Foreign key referencing User (db_column="reviewer_id") */
  reviewer_id?: number | null;

  /** Optional nested or ID reference depending on serializer representation */
  reviewer?: UserModel | number | null;

  /** Optional convenience fields populated by backend serializer */
  reviewer_name?: string | null;
  reviewer_email?: string | null;

  /** Foreign key referencing Project (db_column="project_id") */
  project_id?: number | null;

  /** Optional nested or ID reference depending on serializer representation */
  project?: ProjectModel | number | null;

  /** Report version identifier (e.g. '0.0.1', '1.0.0') */
  version?: string;

  /** Audit trail timestamps and user references inherited from AuditBaseModel */
  created_at?: Date | string;
  updated_at?: Date | string;
  created_by_id?: number | null;
  updated_by_id?: number | null;
}