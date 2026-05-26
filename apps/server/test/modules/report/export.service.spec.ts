import { BadRequestException } from '@nestjs/common';
import { ExportService } from '@/modules/report/export.service';
import { ReportService } from '@/modules/report/report.service';

describe('ExportService', () => {
  let service: ExportService;
  let reportService: jest.Mocked<ReportService>;

  const mockData = [
    {
      year: 2026,
      month: 5,
      totalAmount: 50000,
      orderCount: 10,
      同比: 25,
    },
  ];

  beforeEach(() => {
    reportService = {
      getMonthlySales: jest.fn(),
      getSalesDetail: jest.fn(),
      getSalesCategory: jest.fn(),
      getInventoryDetail: jest.fn(),
      getStockSummary: jest.fn(),
      getFlowRecords: jest.fn(),
      getReceivablesAnalysis: jest.fn(),
      getCashFlow: jest.fn(),
    } as any;

    service = new ExportService(reportService as any);
    jest.clearAllMocks();
  });

  describe('export', () => {
    it('should generate a valid Excel buffer for monthly-sales report', async () => {
      reportService.getMonthlySales.mockResolvedValue(mockData);

      const result = await service.export('monthly-sales', { format: 'excel' } as any);

      expect(result.stream).toBeDefined();
      expect(result.filename).toMatch(/^monthly-sales_\d+\.xlsx$/);
    });

    it('should generate a valid PDF stream for monthly-sales report', async () => {
      reportService.getMonthlySales.mockResolvedValue(mockData);

      const result = await service.export('monthly-sales', { format: 'pdf' } as any);

      expect(result.stream).toBeDefined();
      expect(result.filename).toMatch(/^monthly-sales_\d+\.pdf$/);
    });

    it('should route sales-detail to getSalesDetail', async () => {
      reportService.getSalesDetail.mockResolvedValue({ items: mockData, total: 1, page: 1, pageSize: 10 });

      await service.export('sales-detail', { format: 'excel' } as any);

      expect(reportService.getSalesDetail).toHaveBeenCalled();
    });

    it('should route sales-category to getSalesCategory', async () => {
      reportService.getSalesCategory.mockResolvedValue(mockData);

      await service.export('sales-category', { format: 'excel' } as any);

      expect(reportService.getSalesCategory).toHaveBeenCalled();
    });

    it('should route inventory-detail to getInventoryDetail', async () => {
      reportService.getInventoryDetail.mockResolvedValue({ items: mockData, total: 1, page: 1, pageSize: 10 });

      await service.export('inventory-detail', { format: 'excel' } as any);

      expect(reportService.getInventoryDetail).toHaveBeenCalled();
    });

    it('should route stock-summary to getStockSummary', async () => {
      reportService.getStockSummary.mockResolvedValue(mockData);

      await service.export('stock-summary', { format: 'excel' } as any);

      expect(reportService.getStockSummary).toHaveBeenCalled();
    });

    it('should route flow-records to getFlowRecords', async () => {
      reportService.getFlowRecords.mockResolvedValue({ items: mockData, total: 1, page: 1, pageSize: 10 });

      await service.export('flow-records', { format: 'excel' } as any);

      expect(reportService.getFlowRecords).toHaveBeenCalled();
    });

    it('should route receivables-analysis to getReceivablesAnalysis', async () => {
      reportService.getReceivablesAnalysis.mockResolvedValue(mockData);

      await service.export('receivables-analysis', { format: 'excel' } as any);

      expect(reportService.getReceivablesAnalysis).toHaveBeenCalled();
    });

    it('should route cash-flow to getCashFlow', async () => {
      reportService.getCashFlow.mockResolvedValue(mockData);

      await service.export('cash-flow', { format: 'excel' } as any);

      expect(reportService.getCashFlow).toHaveBeenCalled();
    });

    it('should throw BadRequestException for unknown report type', async () => {
      await expect(
        service.export('unknown-type', { format: 'excel' } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when data exceeds MAX_ROWS limit', async () => {
      const largeData = Array.from({ length: 100001 }, (_, i) => ({ id: i }));
      reportService.getMonthlySales.mockResolvedValue(largeData);

      await expect(
        service.export('monthly-sales', { format: 'excel' } as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('should default to excel format when not specified', async () => {
      reportService.getMonthlySales.mockResolvedValue(mockData);

      const result = await service.export('monthly-sales', {} as any);

      expect(result.filename).toMatch(/\.xlsx$/);
    });
  });
});
