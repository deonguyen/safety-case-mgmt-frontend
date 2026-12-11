import { BaseModel } from "./base-model";
import { NodePosition } from "./safety-case-layout-model";
import { ProjectModel } from "./project-model";
import { SafetyCaseReleaseModel } from "./safety-case-release-model";
import { UserModel } from "./user-model";

export interface SafetyCaseReleaseLayoutModel extends BaseModel {
layout: Record<string, NodePosition> | Record<string, unknown> | string;
  project_id: number;
  safety_case_release_id: number;
  user_id: number;
}