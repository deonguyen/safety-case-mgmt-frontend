export interface BaseModel {
  id: number;
  created_by_id?: number | null;
  created_by_name?: string | null;
  created_time: Date;
  updated_by_id?: number | null;
  updated_by_name?: string | null;
  updated_time: Date;
}
