export interface BaseModel {
  id: number;
  created_time: Date;
  updated_time: Date;
  created_by_id?: number | null;
  updated_by_id?: number | null;
}
