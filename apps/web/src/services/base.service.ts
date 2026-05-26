import request from './request';

export function getCategories(params: { page?: number; pageSize?: number; keyword?: string }) {
  return request.get('/base/categories', { params }).then(res => res.data);
}

export function getCategoryTree() {
  return request.get('/base/categories/tree').then(res => res.data);
}

export function getCategory(id: string) {
  return request.get(`/base/categories/${id}`).then(res => res.data);
}

export function createCategory(data: any) {
  return request.post('/base/categories', data).then(res => res.data);
}

export function updateCategory(id: string, data: any) {
  return request.put(`/base/categories/${id}`, data).then(res => res.data);
}

export function deleteCategory(id: string) {
  return request.delete(`/base/categories/${id}`).then(res => res.data);
}

export function getStyles(params: { page?: number; pageSize?: number; keyword?: string; categoryId?: string }) {
  return request.get('/base/styles', { params }).then(res => res.data);
}

export function getStyle(id: string) {
  return request.get(`/base/styles/${id}`).then(res => res.data);
}

export function createStyle(data: any) {
  return request.post('/base/styles', data).then(res => res.data);
}

export function updateStyle(id: string, data: any) {
  return request.put(`/base/styles/${id}`, data).then(res => res.data);
}

export function deleteStyle(id: string) {
  return request.delete(`/base/styles/${id}`).then(res => res.data);
}

export function getVendors(params: { page?: number; pageSize?: number; keyword?: string; type?: string }) {
  return request.get('/base/vendors', { params }).then(res => res.data);
}

export function getVendor(id: string) {
  return request.get(`/base/vendors/${id}`).then(res => res.data);
}

export function createVendor(data: any) {
  return request.post('/base/vendors', data).then(res => res.data);
}

export function updateVendor(id: string, data: any) {
  return request.put(`/base/vendors/${id}`, data).then(res => res.data);
}

export function deleteVendor(id: string) {
  return request.delete(`/base/vendors/${id}`).then(res => res.data);
}

export function getConfigs(params?: { page?: number; pageSize?: number; groupName?: string }) {
  return request.get('/base/configs', { params }).then(res => res.data);
}

export function getConfigsByGroup(groupName: string) {
  return request.get(`/base/configs/group/${groupName}`).then(res => res.data);
}

export function getConfig(id: string) {
  return request.get(`/base/configs/${id}`).then(res => res.data);
}

export function createConfig(data: any) {
  return request.post('/base/configs', data).then(res => res.data);
}

export function updateConfig(id: string, data: any) {
  return request.put(`/base/configs/${id}`, data).then(res => res.data);
}

export function deleteConfig(id: string) {
  return request.delete(`/base/configs/${id}`).then(res => res.data);
}

export function getWarehouses(params?: { page?: number; pageSize?: number; keyword?: string }) {
  return request.get('/base/warehouses', { params }).then(res => res.data);
}

export function getWarehouse(id: string) {
  return request.get(`/base/warehouses/${id}`).then(res => res.data);
}

export function createWarehouse(data: any) {
  return request.post('/base/warehouses', data).then(res => res.data);
}

export function updateWarehouse(id: string, data: any) {
  return request.put(`/base/warehouses/${id}`, data).then(res => res.data);
}

export function deleteWarehouse(id: string) {
  return request.delete(`/base/warehouses/${id}`).then(res => res.data);
}
