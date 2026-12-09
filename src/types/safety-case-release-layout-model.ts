import { NodePosition } from "./safety-case-layout-model";
import { ProjectModel } from "./project-model";
import { SafetyCaseReleaseModel } from "./safety-case-release-model";
import { UserModel } from "./user-model";

export interface SafetyCaseReleaseLayoutModel {
  /** Primary key ID inherited from AuditBaseModel */
  id: number;

  /** Diagram layout mapping node IDs to coordinates, edges, or layout metadata */
  layout: Record<string, NodePosition> | Record<string, unknown> | string;

  /** Foreign key referencing Project (db_column="project_id") */
  project_id?: number | null;

  /** Optional nested or ID reference depending on serializer representation */
  project?: ProjectModel | number | null;

  /** Foreign key referencing User (db_column="user_id") */
  user_id?: number | null;

  /** Optional nested or ID reference depending on serializer representation */
  user?: UserModel | number | null;

  /** Foreign key referencing SafetyCaseReleaseModel (db_column="safety_case_release_id") */
  safety_case_release_id?: number | null;

  /** Optional nested or ID reference depending on serializer representation */
  safety_case_release?: SafetyCaseReleaseModel | number | null;

  /** Audit trail timestamps and user references inherited from AuditBaseModel */
  created_at?: Date | string;
  updated_at?: Date | string;
  created_by?: number | null;
  updated_by?: number | null;
  created_by_id?: number | null;
  updated_by_id?: number | null;
}