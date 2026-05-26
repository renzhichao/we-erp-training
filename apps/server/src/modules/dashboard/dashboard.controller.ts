import { Controller, Get, Query, UseGuards, ParseIntPipe } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { DashboardService } from './dashboard.service';
import { PurchaseDashboardService } from './purchase.service';
import { InventoryDashboardService } from './inventory.service';
import { FinanceDashboardService } from './finance.service';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/dashboard')
export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly purchaseDashboardService: PurchaseDashboardService,
    private readonly inventoryDashboardService: InventoryDashboardService,
    private readonly financeDashboardService: FinanceDashboardService,
  ) {}

  @Get('overview')
  getOverview() {
    return this.dashboardService.getOverview();
  }

  @Get('purchase/kpi')
  async getPurchaseKPI(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0);
    return this.purchaseDashboardService.getPurchaseKPI(start, end);
  }

  @Get('purchase/monthly-trend')
  getPurchaseMonthlyTrend(@Query('year', new ParseIntPipe({ optional: true })) year?: number) {
    const currentYear = new Date().getFullYear();
    return this.purchaseDashboardService.getMonthlyTrend(year || currentYear);
  }

  @Get('purchase/vendor-ranking')
  async getPurchaseVendorRanking(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    const now = new Date();
    const start = startDate ? new Date(startDate) : new Date(now.getFullYear(), now.getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return this.purchaseDashboardService.getVendorRanking(start, end, limit || 10);
  }

  @Get('purchase/category-distribution')
  async getPurchaseCategoryDistribution(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const now = new Date();
    const start = startDate ? new Date(startDate) : new Date(now.getFullYear(), now.getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return this.purchaseDashboardService.getCategoryDistribution(start, end);
  }

  @Get('purchase/details')
  async getPurchaseDetails(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('vendorId') vendorId?: string,
  ) {
    const now = new Date();
    const start = startDate ? new Date(startDate) : new Date(now.getFullYear(), now.getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return this.purchaseDashboardService.getPurchaseDetails(start, end, vendorId);
  }

  @Get('inventory/kpi')
  getInventoryKPI() {
    return this.inventoryDashboardService.getInventoryKPI();
  }

  @Get('inventory/stock-age')
  getStockAgeDistribution() {
    return this.inventoryDashboardService.getStockAgeDistribution();
  }

  @Get('inventory/category-distribution')
  getCategoryStockDistribution() {
    return this.inventoryDashboardService.getCategoryStockDistribution();
  }

  @Get('inventory/turnover-trend')
  getTurnoverTrend(@Query('months', new ParseIntPipe({ optional: true })) months?: number) {
    return this.inventoryDashboardService.getTurnoverTrend(months || 12);
  }

  @Get('inventory/slow-moving')
  getSlowMovingItems(@Query('thresholdDays', new ParseIntPipe({ optional: true })) thresholdDays?: number) {
    return this.inventoryDashboardService.getSlowMovingItems(thresholdDays || 180);
  }

  @Get('inventory/warehouse-summary')
  getWarehouseStockSummary() {
    return this.inventoryDashboardService.getWarehouseStockSummary();
  }

  @Get('finance/kpi')
  async getFinanceKPI(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0);
    return this.financeDashboardService.getFinanceKPI(start, end);
  }

  @Get('finance/cash-flow-trend')
  getCashFlowTrend(@Query('months', new ParseIntPipe({ optional: true })) months?: number) {
    return this.financeDashboardService.getCashFlowTrend(months || 12);
  }

  @Get('finance/receivable-aging')
  getReceivableAging() {
    return this.financeDashboardService.getReceivableAging();
  }

  @Get('finance/payable-aging')
  getPayableAging() {
    return this.financeDashboardService.getPayableAging();
  }

  @Get('finance/payment-method-distribution')
  async getPaymentMethodDistribution(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const now = new Date();
    const start = startDate ? new Date(startDate) : new Date(now.getFullYear(), now.getMonth(), 1);
    const end = endDate ? new Date(endDate) : new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return this.financeDashboardService.getPaymentMethodDistribution(start, end);
  }

  @Get('finance/overdue-receivables')
  getOverdueReceivables(@Query('thresholdDays', new ParseIntPipe({ optional: true })) thresholdDays?: number) {
    return this.financeDashboardService.getOverdueReceivables(thresholdDays || 30);
  }

  @Get('finance/overdue-payables')
  getOverduePayables(@Query('thresholdDays', new ParseIntPipe({ optional: true })) thresholdDays?: number) {
    return this.financeDashboardService.getOverduePayables(thresholdDays || 30);
  }
}