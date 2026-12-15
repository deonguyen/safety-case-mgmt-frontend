import { BaseModel } from "./base-model";
import { CommentTypeModel } from "./comment-type-model";
import { ProjectModel } from "./project-model";
import { SafetyCaseReportNodeModel } from "./safety-case-report-node-model";

export interface SafetyCaseReportNodeCommentModel extends BaseModel {
  comment: string;
  is_resolved?: boolean;
  project_id: number;
  safety_case_report_node_id: number;
  type_id: number;

  // Optional nested relation representations if serialized
  project?: ProjectModel;
  safety_case_report_node?: SafetyCaseReportNodeModel;
  type?: CommentTypeModel;
  author_id: number;
  author_email: string;
  author_firstname: string;
  author_lastname: string;
}
