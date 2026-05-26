import request from './request';

export interface SaleItem {
  id: string;
  saleId: string;
  materialId: string;
  material?: {
    id: string;
    code: string;
    name: string;
    barcode?: string;
  };
  quantity: number;
  unitPrice: number;
  discount: number;
  actualPrice: number;
  subtotal: number;
  remark?: string;
}

export interface PaymentRecord {
  id: string;
  saleId: string;
  method: string;
  amount: number;
  referenceNo?: string;
  paidAt?: string;
  remark?: string;
  createdAt: string;
}

export interface SaleOrder {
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
  status: 'draft' | 'confirmed' | 'cancelled';
  paymentStatus: 'unpaid' | 'partial' | 'paid';
  totalAmount: number;
  discountAmount: number;
  actualAmount: number;
  currency: string;
  exchangeRate: number;
  remark?: string;
  items: SaleItem[];
  payments: PaymentRecord[];
  createdAt: string;
  updatedAt: string;
}

export function getSales(params: {
  page?: number;
  pageSize?: number;
  keyword?: string;
  status?: string;
  paymentStatus?: string;
  customerId?: string;
  warehouseId?: string;
  startDate?: string;
  endDate?: string;
}) {
  return request.get('/sale/orders', { params }).then(res => res.data);
}

export function getSale(id: string) {
  return request.get(`/sale/orders/${id}`).then(res => res.data);
}

export function createSale(data: {
  customerId: string;
  warehouseId: string;
  currency?: string;
  exchangeRate?: number;
  remark?: string;
  items: Array<{
    materialId: string;
    quantity: number;
    unitPrice: number;
    discount: number;
    actualPrice: number;
    remark?: string;
  }>;
}) {
  return request.post('/sale/orders', data).then(res => res.data);
}

export function confirmSale(id: string) {
  return request.post(`/sale/orders/${id}/confirm`).then(res => res.data);
}

export function cancelSale(id: string) {
  return request.post(`/sale/orders/${id}/cancel`).then(res => res.data);
}

export function addPayment(saleId: string, data: {
  method: string;
  amount: number;
  referenceNo?: string;
  remark?: string;
}) {
  return request.post(`/sale/orders/${saleId}/payments`, data).then(res => res.data);
}

export function getPayments(saleId: string) {
  return request.get(`/sale/orders/${saleId}/payments`).then(res => res.data);
}
