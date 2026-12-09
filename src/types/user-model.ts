import { BaseModel } from "./base-model";

export interface UserModel extends BaseModel {
  bio: string;
  email: string;
  first_name: string;
  is_active: boolean;
  last_name: string;
  password: string;
  phone_number: string;
  username: string;
}
