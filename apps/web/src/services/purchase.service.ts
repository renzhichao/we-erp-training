import request from './request';

export interface PurchaseOrderItem {
  id: string;
  orderId: string;
  styleId: string;
  style?: {
    id: string;
    name: string;
    code: string;
  };
  quantity: number;
  unitPrice: number;
  subtotal: number;
  inboundQuantity: number;
  remark?: string;
  sortOrder: number;
}

export interface PurchaseOrder {
  id: string;
  orderNo: string;
  vendorId: string;
  vendor?: {
    id: string;
    name: string;
    code: string;
  };
  warehouseId: string;
  warehouse?: {
    id: string;
    name: string;
    code: string;
  };
  status: 'draft' | 'confirmed' | 'inbound' | 'closed';
  totalAmount: number;
  currency: string;
  exchangeRate: number;
  remark?: string;
  items: PurchaseOrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface InboundOrderItem {
  id: string;
  orderId: string;
  purchaseOrderItemId?: string;
  materialId?: string;
  styleId?: string;
  bigCateId: string;
  smallCateId: string;
  quantity: number;
  weight?: number;
  costPrice: number;
  subtotal: number;
  certNo?: string;
  attributes?: Record<string, any>;
  remark?: string;
}

export interface InboundOrder {
  id: string;
  orderNo: string;
  vendorId: string;
  vendor?: {
    id: string;
    name: string;
    code: string;
  };
  purchaseOrderId?: string;
  purchaseOrder?: {
    id: string;
    orderNo: string;
    status: string;
  };
  warehouseId: string;
  warehouse?: {
    id: string;
    name: string;
    code: string;
  };
  status: 'draft' | 'confirmed' | 'closed';
  inboundType: string;
  totalQuantity: number;
  totalAmount: number;
  currency: string;
  exchangeRate: number;
  remark?: string;
  items: InboundOrderItem[];
  createdAt: string;
  updatedAt: string;
}

export function getPurchaseOrders(params: {
  page?: number;
  pageSize?: number;
  keyword?: string;
  status?: string;
  vendorId?: string;
  warehouseId?: string;
}) {
  return request.get('/purchase/orders', { params }).then(res => res.data);
}

export function getPurchaseOrder(id: string) {
  return request.get(`/purchase/orders/${id}`).then(res => res.data);
}

export function createPurchaseOrder(data: {
  vendorId: string;
  warehouseId: string;
  currency?: string;
  exchangeRate?: number;
  remark?: string;
  items: Array<{
    styleId: string;
    quantity: number;
    unitPrice: number;
    remark?: string;
  }>;
}) {
  return request.post('/purchase/orders', data).then(res => res.data);
}

export function updatePurchaseOrder(id: string, data: {
  vendorId?: string;
  warehouseId?: string;
  currency?: string;
  exchangeRate?: number;
  remark?: string;
  items?: Array<{
    styleId: string;
    quantity: number;
    unitPrice: number;
    remark?: string;
  }>;
}) {
  return request.put(`/purchase/orders/${id}`, data).then(res => res.data);
}

export function deletePurchaseOrder(id: string) {
  return request.delete(`/purchase/orders/${id}`).then(res => res.data);
}

export function confirmPurchaseOrder(id: string) {
  return request.post(`/purchase/orders/${id}/confirm`).then(res => res.data);
}

export function closePurchaseOrder(id: string) {
  return request.post(`/purchase/orders/${id}/close`).then(res => res.data);
}

export function getPurchaseOrderInboundSummary(id: string) {
  return request.get(`/purchase/orders/${id}/inbound-summary`).then(res => res.data);
}

export function getInboundOrders(params: {
  page?: number;
  pageSize?: number;
  orderNo?: string;
  vendorId?: string;
  warehouseId?: string;
  purchaseOrderId?: string;
  status?: string;
  inboundType?: string;
  startDate?: string;
  endDate?: string;
}) {
  return request.get('/inbound/orders', { params }).then(res => res.data);
}

export function getInboundOrder(id: string) {
  return request.get(`/inbound/orders/${id}`).then(res => res.data);
}

export function createInboundOrder(data: {
  vendorId: string;
  purchaseOrderId?: string;
  warehouseId: string;
  inboundType?: string;
  currency?: string;
  exchangeRate?: number;
  remark?: string;
  items: Array<{
    purchaseOrderItemId?: string;
    styleId?: string;
    bigCateId: string;
    smallCateId: string;
    quantity: number;
    weight?: number;
    costPrice: number;
    certNo?: string;
    attributes?: Record<string, any>;
    remark?: string;
  }>;
}) {
  return request.post('/inbound/orders', data).then(res => res.data);
}

export function updateInboundOrder(id: string, data: {
  vendorId?: string;
  purchaseOrderId?: string;
  warehouseId?: string;
  currency?: string;
  exchangeRate?: number;
  remark?: string;
  items?: Array<{
    purchaseOrderItemId?: string;
    styleId?: string;
    bigCateId: string;
    smallCateId: string;
    quantity: number;
    weight?: number;
    costPrice: number;
    certNo?: string;
    attributes?: Record<string, any>;
    remark?: string;
  }>;
}) {
  return request.put(`/inbound/orders/${id}`, data).then(res => res.data);
}

export function deleteInboundOrder(id: string) {
  return request.delete(`/inbound/orders/${id}`).then(res => res.data);
}

export function confirmInboundOrder(id: string) {
  return request.post(`/inbound/orders/${id}/confirm`).then(res => res.data);
}
