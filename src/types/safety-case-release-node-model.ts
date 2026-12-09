import { BaseModel } from "./base-model";
import { GsnElementModel } from "./gsn-element-model";
import { ProjectModel } from "./project-model";
import { SafetyCaseLevelModel } from "./safety-case-level-model";
import { SafetyCaseReleaseModel } from "./safety-case-release-model";
import { UserModel } from "./user-model";

export interface SafetyCaseReleaseNodeModel extends BaseModel {

  /** Unique safety case release node code (e.g. 'G1_1', 'SC-001') */
  code: string;

  /** Display title or node label */
  name: string;

  /** Primary claim, argument statement, or description */
  statement?: string;

  /** Release node version identifier (e.g. '0.0.1', '1.0.0') */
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
  parent?: SafetyCaseReleaseNodeModel | number | null;

  /** Foreign key referencing ProjectModel (db_column="project_id") */
  project_id?: number | null;
  /** Optional nested or ID reference depending on serializer representation */
  project?: ProjectModel | number | null;

  /** Foreign key referencing SafetyCaseReleaseModel (db_column="safety_case_release_id") */
  safety_case_release_id?: number | null;
  /** Optional nested or ID reference depending on serializer representation */
  safety_case_release?: SafetyCaseReleaseModel | number | null;

  /** Foreign key referencing GsnElementModel (db_column="type_id") */
  type_id?: number | null;
  /** Optional nested or ID reference depending on serializer representation */
  type?: GsnElementModel | number | null;
}