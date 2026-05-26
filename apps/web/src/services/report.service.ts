import request from '@/services/request';

export interface SalesDetailItem {
  id: string;
  date: string;
  code: string;
  name: string;
  category: string;
  subCategory: string;
  vendor: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  cost: number;
  profit: number;
  material: string;
  weight: number;
  purity: string;
  size: string;
  color: string;
  certificate: string;
  salesMan: string;
  warehouse: string;
  status: string;
  remark: string;
  createdAt: string;
}

export interface MonthlySalesItem {
  month: string;
  salesAmount: number;
  yoyGrowth: number;
  targetAmount: number;
  orderCount: number;
  customerCount: number;
}

export interface MonthlySalesSummary {
  annualTotal: number;
  yoyGrowth: number;
  monthlyAvg: number;
  totalOrders: number;
}

export interface SalesCategoryItem {
  category: string;
  salesAmount: number;
  salesCount: number;
  proportion: number;
  growth: number;
}

export interface InventoryDetailItem {
  id: string;
  image: string;
  code: string;
  barcode: string;
  name: string;
  category: string;
  subCategory: string;
  material: string;
  purity: string;
  weight: number;
  size: string;
  color: string;
  gender: string;
  gemType: string;
  mainGemName: string;
  mainGemWeight: number;
  mainGemCount: number;
  subGemName: string;
  subGemWeight: number;
  subGemCount: number;
  lab: string;
  costPrice: number;
  retailPrice: number;
  wholesalePrice: number;
  goldPrice: number;
  laborCost: number;
  otherCost: number;
  totalCost: number;
  warehouse: string;
  location: string;
  stockQty: number;
  availableQty: number;
  lockedQty: number;
  inTransitQty: number;
  safetyStock: number;
  stockAmount: number;
  diffQty: number;
  supplier: string;
  supplierCode: string;
  purchaseDate: string;
  purchaseOrderNo: string;
  purchaseQty: number;
  purchasePrice: number;
  inboundDate: string;
  inboundNo: string;
  lastSaleDate: string;
  saleCount: number;
  lastSalePrice: number;
  totalSales: number;
  customer: string;
  saleOrderNo: string;
  saleDate: string;
  series: string;
  style: string;
  designStyle: string;
  tag: string;
  setting: string;
  chainLength: string;
  chainType: string;
  claspType: string;
  certNo: string;
  certType: string;
  status: string;
  qcStatus: string;
  shelfStatus: string;
  createdAt: string;
  updatedAt: string;
  operator: string;
}

export interface StockSummaryItem {
  warehouse: string;
  category: string;
  totalQty: number;
  totalAmount: number;
  avgPrice: number;
}

export interface StockSummaryTotal {
  totalQty: number;
  totalAmount: number;
  totalCategories: number;
  totalWarehouses: number;
}

export interface FlowRecordItem {
  id: string;
  code: string;
  name: string;
  type: string;
  operator: string;
  from: string;
  to: string;
  date: string;
  remark: string;
}

export interface ReceivablesAnalysisItem {
  customer: string;
  within30: number;
  between30And60: number;
  over60: number;
  total: number;
}

export interface ReceivablesSummary {
  totalReceivable: number;
  totalWithin30: number;
  totalBetween30And60: number;
  totalOver60: number;
}

export interface CashFlowItem {
  date: string;
  income: number;
  expense: number;
  netFlow: number;
}

export interface CashFlowSummary {
  totalIncome: number;
  totalExpense: number;
  totalNetFlow: number;
}

export const reportService = {
  getSalesDetail: (params: any) => request.get('/reports/sales-detail', { params }),
  getMonthlySales: (params: any) => request.get('/reports/monthly-sales', { params }),
  getSalesCategory: (params: any) => request.get('/reports/sales-category', { params }),
  getInventoryDetail: (params: any) => request.get('/reports/inventory-detail', { params }),
  getStockSummary: () => request.get('/reports/stock-summary'),
  getFlowRecords: (params: any) => request.get('/reports/flow-records', { params }),
  getReceivablesAnalysis: () => request.get('/reports/receivables-analysis'),
  getCashFlow: (params: any) => request.get('/reports/cash-flow', { params }),
  export: (type: string, params: any) => request.get(`/reports/export/${type}`, { params, responseType: 'blob' }),
};
