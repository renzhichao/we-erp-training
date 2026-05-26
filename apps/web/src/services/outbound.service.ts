import request from './request';

export interface LendOrderItem {
  id: string;
  orderId: string;
  materialId: string;
  material?: {
    id: string;
    code: string;
    name: string;
    barcode?: string;
  };
  quantity: number;
  returnedQuantity: number;
  soldQuantity: number;
  saleOrderId?: string;
  remark?: string;
}

export interface LendOrder {
  id: string;
  orderNo: string;
  customerId: string;
  customer?: {
    id: string;
    name: string;
    code: string;
    phone?: string;
  };
  warehouseId: string;
  warehouse?: {
    id: string;
    name: string;
    code: string;
  };
  status: 'DRAFT' | 'LENT' | 'PARTIALLY_RETURNED' | 'RETURNED';
  totalQuantity: number;
  returnedQuantity: number;
  expectedReturnDate?: string;
  remark?: string;
  items: LendOrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ModifyOrder {
  id: string;
  orderNo: string;
  materialId: string;
  material?: {
    id: string;
    code: string;
    name: string;
  };
  newMaterialId?: string;
  newMaterial?: {
    id: string;
    code: string;
    name: string;
  };
  newName?: string;
  newCategoryId?: string;
  cost?: number;
  status: 'DRAFT' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED';
  remark?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DisposeOrderItem {
  id: string;
  orderId: string;
  materialId: string;
  material?: {
    id: string;
    code: string;
    name: string;
  };
  quantity: number;
  unitPrice?: number;
  subtotal: number;
  remark?: string;
}

export interface DisposeOrder {
  id: string;
  orderNo: string;
  warehouseId: string;
  warehouse?: {
    id: string;
    name: string;
    code: string;
  };
  disposeType: 'SCRAP' | 'DISCOUNT' | 'DONATE' | 'LOST';
  status: 'DRAFT' | 'CONFIRMED';
  totalAmount: number;
  remark?: string;
  items: DisposeOrderItem[];
  createdAt: string;
  updatedAt: string;
}

// Lend
export function getLendOrders(params?: any) {
  return request.get('/outbound/lend', { params }).then(res => res.data);
}

export function getLendOrder(id: string) {
  return request.get(`/outbound/lend/${id}`).then(res => res.data);
}

export function createLendOrder(data: any) {
  return request.post('/outbound/lend', data).then(res => res.data);
}

export function updateLendOrder(id: string, data: any) {
  return request.put(`/outbound/lend/${id}`, data).then(res => res.data);
}

export function deleteLendOrder(id: string) {
  return request.delete(`/outbound/lend/${id}`).then(res => res.data);
}

export function lendOut(id: string) {
  return request.post(`/outbound/lend/${id}/lend`).then(res => res.data);
}

export function returnItems(id: string, data: any) {
  return request.post(`/outbound/lend/${id}/return`, data).then(res => res.data);
}

// Modify
export function getModifyOrders(params?: any) {
  return request.get('/outbound/modify', { params }).then(res => res.data);
}

export function getModifyOrder(id: string) {
  return request.get(`/outbound/modify/${id}`).then(res => res.data);
}

export function createModifyOrder(data: any) {
  return request.post('/outbound/modify', data).then(res => res.data);
}

export function updateModifyOrder(id: string, data: any) {
  return request.put(`/outbound/modify/${id}`, data).then(res => res.data);
}

export function deleteModifyOrder(id: string) {
  return request.delete(`/outbound/modify/${id}`).then(res => res.data);
}

export function startModify(id: string) {
  return request.post(`/outbound/modify/${id}/start`).then(res => res.data);
}

export function completeModify(id: string, data: any) {
  return request.post(`/outbound/modify/${id}/complete`, data).then(res => res.data);
}

// Dispose
export function getDisposeOrders(params?: any) {
  return request.get('/outbound/dispose', { params }).then(res => res.data);
}

export function getDisposeOrder(id: string) {
  return request.get(`/outbound/dispose/${id}`).then(res => res.data);
}

export function createDisposeOrder(data: any) {
  return request.post('/outbound/dispose', data).then(res => res.data);
}

export function updateDisposeOrder(id: string, data: any) {
  return request.put(`/outbound/dispose/${id}`, data).then(res => res.data);
}

export function deleteDisposeOrder(id: string) {
  return request.delete(`/outbound/dispose/${id}`).then(res => res.data);
}

export function confirmDispose(id: string) {
  return request.post(`/outbound/dispose/${id}/confirm`).then(res => res.data);
}
