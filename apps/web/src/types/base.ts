export interface Category {
  id: string;
  name: string;
  code: string;
  parentId?: string;
  level: number;
  sortOrder: number;
  status: string;
  children?: Category[];
  createdAt: string;
}

export interface Style {
  id: string;
  name: string;
  code: string;
  categoryId: string;
  category?: Category;
  description?: string;
  status: string;
  createdAt: string;
}

export interface Vendor {
  id: string;
  name: string;
  code: string;
  type: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  idCard?: string;
  level?: string;
  status: string;
  remark?: string;
  pointsBalance?: number;
  pointsTotal?: number;
  bodyData?: Record<string, any>;
  createdAt: string;
}

export interface Config {
  id: string;
  key: string;
  value: any;
  groupName: string;
  type: string;
  label: string;
  options?: Record<string, any>;
  sortOrder: number;
  remark?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface Warehouse {
  id: string;
  name: string;
  code: string;
  address?: string;
  contactPerson?: string;
  phone?: string;
  status: string;
  remark?: string;
  createdAt: string;
}
