import request from './request';

export interface DashboardOverview {
  todaySales: { amount: number; changePercent: number };
  monthSales: { amount: number; target: number };
  inventoryTotal: number;
  receivableAmount: number;
  pendingOrders: number;
  salesTrend: Array<{ date: string; amount: number }>;
  categoryDistribution: Array<{ name: string; value: number }>;
  topProducts: Array<{ rank: number; name: string; sales: number }>;
  topSellers: Array<{ rank: number; name: string; amount: number }>;
  alerts: Array<{ id: string; type: string; message: string; link?: string }>;
  recentActivities: Array<{ id: string; user: string; action: string; target: string; time: string }>;
}

export function getDashboardOverview() {
  return request.get('/dashboard/overview').then(res => res.data);
}
