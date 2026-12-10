import { BaseModel } from "./base-model";

export interface GsnElementModel extends BaseModel {
  /** Unique GSN element type (e.g., 'goal', 'strategy', 'evidence', 'context') */
  type: string;
  /** Visual node shape (e.g., 'rectangle', 'parallelogram', 'circle', 'rounded-rectangle') */
  shape: string;
  /** Optional description for the GSN element */
  description?: string | null;
}