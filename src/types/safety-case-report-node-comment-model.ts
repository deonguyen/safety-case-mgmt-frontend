import { CommentTypeModel } from "./comment-type-model";

export interface SafetyCaseReportNodeCommentModel {
  id: number;
  safety_case_report_node_id: number;
  comment_type_id?: number;
  comment_type?: CommentTypeModel | string;
  comment?: string;
  statement?: string;
  content?: string;
  created_time?: string;
  created_at?: string;
  updated_time?: string;
  author_id?: number;
  author_name?: string;
  author_email?: string;
  created_by?: string;
  user?: {
    first_name?: string;
    last_name?: string;
    email?: string;
  };
}