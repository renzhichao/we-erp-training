import request from './request';

export interface Material {
  id: string;
  code: string;
  name: string;
  barcode?: string;
  categoryId: string;
  category?: {
    id: string;
    name: string;
    code: string;
  };
  bigCateId: string;
  bigCate?: { id: string; name: string; code: string };
  smallCateId: string;
  smallCate?: { id: string; name: string; code: string };
  styleId?: string;
  style?: { id: string; name: string; code: string };
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string };
  status: 'in_stock' | 'lent' | 'sold' | 'disposed' | 'modifying';
  costPrice: number;
  salePrice: number;
  weight?: number;
  goldWeight?: number;
  stoneWeight?: number;
  certNo?: string;
  certType?: string;
  attributes?: Record<string, any>;
  supplierId?: string;
  supplier?: { id: string; name: string; code: string };
  inboundAt?: string;
  soldAt?: string;
  remark?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StockLog {
  id: string;
  materialId: string;
  action: string;
  fromWarehouse?: string;
  toWarehouse?: string;
  fromStatus?: string;
  toStatus?: string;
  operator?: string;
  operatorName?: string;
  remark?: string;
  createdAt: string;
}

export interface InventoryAlert {
  id: string;
  materialId: string;
  material?: { id: string; code: string; name: string };
  type: 'low_stock' | 'expiry' | 'anomaly';
  level: 'info' | 'warning' | 'critical';
  message: string;
  createdAt: string;
}

export function getMaterials(params: {
  page?: number;
  pageSize?: number;
  keyword?: string;
  bigCateId?: string;
  smallCateId?: string;
  warehouseId?: string;
  status?: string;
  minPrice?: number;
  maxPrice?: number;
  startDate?: string;
  endDate?: string;
}) {
  return request.get('/inventory/materials', { params }).then(res => res.data);
}

export function getMaterial(id: string) {
  return request.get(`/inventory/materials/${id}`).then(res => res.data);
}

export function batchPriceAdjust(ids: string[], costPrice: number) {
  return request.post('/inventory/materials/batch/price', { ids, costPrice }).then(res => res.data);
}

export function batchTransfer(ids: string[], warehouseId: string) {
  return request.post('/inventory/materials/batch/transfer', { ids, warehouseId }).then(res => res.data);
}

export function batchStatusChange(ids: string[], status: string) {
  return request.post('/inventory/materials/batch/status', { ids, status }).then(res => res.data);
}

export function getCategorySummary() {
  return request.get('/inventory/summary/category').then(res => res.data);
}

export function getWarehouseSummary() {
  return request.get('/inventory/summary/warehouse').then(res => res.data);
}

export function getAlerts() {
  return request.get('/inventory/alerts').then(res => res.data);
}

export function getMaterialTrace(id: string) {
  return request.get(`/inventory/materials/${id}/trace`).then(res => res.data);
}

export interface StockCheckItem {
  id: string;
  stockCheckId: string;
  materialId: string;
  material?: {
    id: string;
    code: string;
    name: string;
    barcode?: string;
  };
  systemQuantity: number;
  actualQuantity: number | null;
  difference: number | null;
  status: 'pending' | 'matched' | 'excess' | 'shortage';
  scannedAt?: string;
}

export interface StockCheck {
  id: string;
  checkNo: string;
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string };
  status: 'draft' | 'counting' | 'comparing' | 'completed';
  totalItems: number;
  countedItems: number;
  excessCount: number;
  shortageCount: number;
  remark?: string;
  items?: StockCheckItem[];
  createdAt: string;
  updatedAt: string;
}

export const stockCheckService = {
  getList(params?: Record<string, any>) {
    return request.get('/inventory/stock-checks', { params }).then(res => res.data);
  },
  getDetail(id: string) {
    return request.get(`/inventory/stock-checks/${id}`).then(res => res.data);
  },
  create(data: { warehouseId: string; remark?: string }) {
    return request.post('/inventory/stock-checks', data).then(res => res.data);
  },
  update(id: string, data: Record<string, any>) {
    return request.put(`/inventory/stock-checks/${id}`, data).then(res => res.data);
  },
  delete(id: string) {
    return request.delete(`/inventory/stock-checks/${id}`).then(res => res.data);
  },
  startCounting(id: string) {
    return request.post(`/inventory/stock-checks/${id}/start`).then(res => res.data);
  },
  scanItem(id: string, data: { barcode: string; actualQuantity: number }) {
    return request.post(`/inventory/stock-checks/${id}/scan`, data).then(res => res.data);
  },
  compare(id: string) {
    return request.post(`/inventory/stock-checks/${id}/compare`).then(res => res.data);
  },
  complete(id: string) {
    return request.post(`/inventory/stock-checks/${id}/complete`).then(res => res.data);
  },
};
