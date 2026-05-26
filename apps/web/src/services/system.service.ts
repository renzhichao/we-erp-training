import request from './request';
import type {
  Role,
  Permission,
  PermissionNode,
  User,
  PaginatedResult,
  CreateRoleDto,
  UpdateRoleDto,
  CreatePermissionDto,
  UpdatePermissionDto,
  CreateUserDto,
  UpdateUserDto,
} from '@/types/system';

export function getRoles(params: {
  page: number;
  pageSize: number;
  keyword?: string;
}): Promise<PaginatedResult<Role>> {
  return request.get('/system/roles', { params }).then((res) => res.data);
}

export function getRole(id: string): Promise<Role> {
  return request.get(`/system/roles/${id}`).then((res) => res.data);
}

export function createRole(data: CreateRoleDto): Promise<Role> {
  return request.post('/system/roles', data).then((res) => res.data);
}

export function updateRole(id: string, data: UpdateRoleDto): Promise<Role> {
  return request.put(`/system/roles/${id}`, data).then((res) => res.data);
}

export function deleteRole(id: string): Promise<void> {
  return request.delete(`/system/roles/${id}`).then((res) => res.data);
}

export function assignPermissions(
  id: string,
  permissionIds: string[],
): Promise<void> {
  return request
    .post(`/system/roles/${id}/permissions`, { permissionIds })
    .then((res) => res.data);
}

export function getPermissionTree(): Promise<PermissionNode[]> {
  return request.get('/system/permissions/tree').then((res) => res.data);
}

export function getPermissions(): Promise<Permission[]> {
  return request.get('/system/permissions').then((res) => res.data);
}

export function createPermission(
  data: CreatePermissionDto,
): Promise<Permission> {
  return request.post('/system/permissions', data).then((res) => res.data);
}

export function updatePermission(
  id: string,
  data: UpdatePermissionDto,
): Promise<Permission> {
  return request.put(`/system/permissions/${id}`, data).then((res) => res.data);
}

export function deletePermission(id: string): Promise<void> {
  return request.delete(`/system/permissions/${id}`).then((res) => res.data);
}

export function getUsers(params: {
  page: number;
  pageSize: number;
  keyword?: string;
  roleId?: string;
  status?: string;
}): Promise<PaginatedResult<User>> {
  return request.get('/system/users', { params }).then((res) => res.data);
}

export function getUser(id: string): Promise<User> {
  return request.get(`/system/users/${id}`).then((res) => res.data);
}

export function createUser(data: CreateUserDto): Promise<User> {
  return request.post('/system/users', data).then((res) => res.data);
}

export function updateUser(id: string, data: UpdateUserDto): Promise<User> {
  return request.put(`/system/users/${id}`, data).then((res) => res.data);
}

export function deleteUser(id: string): Promise<void> {
  return request.delete(`/system/users/${id}`).then((res) => res.data);
}

export function resetPassword(
  id: string,
): Promise<{ tempPassword: string }> {
  return request
    .post(`/system/users/${id}/reset-password`)
    .then((res) => res.data);
}

export function toggleUserStatus(id: string): Promise<User> {
  return request.patch(`/system/users/${id}/status`).then((res) => res.data);
}
