export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface SalesDetailRow {
  saleNo: string;
  createdAt: Date;
  customerName: string;
  materialCode: string;
  materialName: string;
  categoryName: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  actualPrice: number;
  totalAmount: number;
  paymentStatus: string;
  salesPerson: string;
}

export interface MonthlySalesRow {
  year: number;
  month: number;
  totalAmount: number;
  orderCount: number;
  同比: number;
}

export interface SalesCategoryRow {
  categoryName: string;
  totalAmount: number;
  percentage: number;
  orderCount: number;
}

export interface PieChartData {
  name: string;
  value: number;
}

export interface BarChartData {
  category: string;
  销售额: number;
  订单数: number;
}

export interface InventoryDetailRow {
  materialCode: string;
  barcode: string;
  name: string;
  categoryName: string;
  styleName: string;
  warehouseName: string;
  status: string;
  costPrice: number;
  salePrice: number;
  weight: number;
  material: string;
  color: string;
  clarity: string;
  certNo: string;
  location: string;
  quantity: number;
  tagPrice: number;
  createdAt: Date;
}

export interface StockSummaryRow {
  categoryName: string;
  warehouseName: string;
  totalCount: number;
  totalCost: number;
  totalValue: number;
}

export interface FlowRecordRow {
  createdAt: Date;
  materialName: string;
  barcode: string;
  type: string;
  quantity: number;
  referenceNo: string;
  operator: string;
  remark: string;
}

export interface ReceivablesAnalysisRow {
  customerName: string;
  totalReceivable: number;
  within30Days: number;
  within60Days: number;
  over60Days: number;
  overdueAmount: number;
  totalReceived: number;
}

export interface CashFlowRow {
  date: string;
  incomeAmount: number;
  expenseAmount: number;
  netAmount: number;
  incomeCount: number;
  expenseCount: number;
}
