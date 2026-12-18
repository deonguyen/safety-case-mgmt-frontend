import { BaseModel } from "./base-model";
import { SafetyCaseModel } from "./safety-case-model";

export interface SafetyCaseReleaseNodeAttachmentModel extends BaseModel {
  /** Foreign key reference to SafetyCaseModel */
  safety_case_id: number;
  /** Target URL or link to attachment resource */
  link: string;
}