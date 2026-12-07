import { GsnElementModel } from "./gsn-element-model";
import { ProjectModel } from "./project-model";
import { SafetyCaseLevelModel } from "./safety-case-level-model";
import { SafetyCaseReportModel } from "./safety-case-report-model";
import { SafetyCaseStatusModel } from "./safety-case-status-model";
import { UserModel } from "./user-model";

export interface SafetyCaseReportNodeModel {
  /** Primary key ID inherited from AuditBaseModel */
  id: number;

  /** Unique safety case code (e.g. 'G1_1', 'SC-001') */
  code: string;

  /** Display title or node label */
  name: string;

  /** Primary claim, argument statement, or description */
  statement?: string;

  /** Report node version identifier (e.g. '0.0.1', '1.0.0') */
  version: string;

  /** Foreign key referencing SafetyCaseLevelModel (db_column="level_id") */
  level_id?: number | null;
  /** Optional nested or ID reference depending on serializer representation */
  level?: SafetyCaseLevelModel | number | null;

  /** Foreign key referencing User (db_column="owner_id") */
  owner_id?: number | null;
  /** Optional nested or ID reference depending on serializer representation */
  owner?: UserModel | number | null;

  /** Foreign key referencing parent node in self-referential hierarchy (db_column="parent_id") */
  parent_id?: number | null;
  /** Optional nested or ID reference depending on serializer representation */
  parent?: SafetyCaseReportNodeModel | number | null;

  /** Foreign key referencing ProjectModel (db_column="project_id") */
  project_id?: number | null;
  /** Optional nested or ID reference depending on serializer representation */
  project?: ProjectModel | number | null;

  /** Foreign key referencing SafetyCaseReportModel (db_column="safety_case_report_id") */
  safety_case_report_id?: number | null;
  /** Optional nested or ID reference depending on serializer representation */
  safety_case_report?: SafetyCaseReportModel | number | null;

  /** Foreign key referencing SafetyCaseStatusModel (db_column="status_id") */
  status_id?: number | null;
  /** Optional nested, string code, or ID reference depending on serializer representation */
  status?: SafetyCaseStatusModel | string | number | null;
  /** Optional status code convenience attribute */
  status_code?: string | null;
  /** Optional status name convenience attribute */
  status_name?: string | null;

  /** Foreign key referencing GsnElementModel (db_column="type_id") */
  type_id?: number | null;
  /** Optional nested or ID reference depending on serializer representation */
  type?: GsnElementModel | number | null;

  /** Audit trail timestamps and user references inherited from AuditBaseModel */
  created_at?: Date | string;
  updated_at?: Date | string;
  created_by?: number | null;
  updated_by?: number | null;
}