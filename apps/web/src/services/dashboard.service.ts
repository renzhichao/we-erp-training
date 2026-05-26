import request from './request';

export interface DashboardOverview {
  kpi: {
    todaySales: number;
    monthSales: number;
    monthSalesGrowth: number;
    inventoryTotal: number;
    inventoryCost: number;
    receivableAmount: number;
    pendingOrders: number;
  };
  salesTrend: Array<{ date: string; amount: number; count: number }>;
  categoryDistribution: Array<{
    categoryId: string;
    categoryName: string;
    count: number;
    amount: number;
  }>;
  topProducts: Array<{
    materialId: string;
    materialCode: string;
    name: string;
    saleCount: number;
  }>;
  topSellers: Array<{
    operatorId: string;
    operatorName: string;
    saleCount: number;
  }>;
  alerts: {
    lowStock: Array<{
      id: string;
      materialCode: string;
      name: string;
      quantity: number;
      warehouse: string;
    }>;
    overdueLent: Array<{
      id: string;
      materialCode: string;
      name: string;
      lentDays: number;
      warehouse: string;
    }>;
  };
  recentActivities: Array<{
    id: string;
    materialId: string;
    materialCode: string;
    materialName: string;
    action: string;
    remark: string;
    operatorId: string;
    createdAt: string;
  }>;
}

export function getDashboardOverview() {
  return request.get('/dashboard/overview').then(res => res.data);
}
