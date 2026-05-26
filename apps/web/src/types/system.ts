export interface Role {
  id: string;
  name: string;
  code: string;
  description?: string;
  status: string;
  permissions: Permission[];
  createdAt: string;
}

export interface Permission {
  id: string;
  code: string;
  name: string;
  module: string;
  type: string;
  parentId?: string;
  sortOrder?: number;
}

export interface PermissionNode extends Permission {
  children: PermissionNode[];
}

export interface User {
  id: string;
  username: string;
  realName: string;
  phone: string;
  email: string;
  avatar?: string;
  status: string;
  orgId?: string;
  organization?: { id: string; name: string; code: string };
  roles: Role[];
  lastLoginAt?: string;
  createdAt: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CreateRoleDto {
  name: string;
  code: string;
  description?: string;
  status?: string;
}

export interface UpdateRoleDto {
  name?: string;
  code?: string;
  description?: string;
  status?: string;
}

export interface CreatePermissionDto {
  code: string;
  name: string;
  module: string;
  type: string;
  parentId?: string;
  sortOrder?: number;
}

export interface UpdatePermissionDto {
  code?: string;
  name?: string;
  module?: string;
  type?: string;
  parentId?: string;
  sortOrder?: number;
}

export interface CreateUserDto {
  username: string;
  realName: string;
  phone: string;
  email: string;
  password?: string;
  roleIds: string[];
  status?: string;
}

export interface UpdateUserDto {
  username?: string;
  realName?: string;
  phone?: string;
  email?: string;
  roleIds?: string[];
  status?: string;
}
