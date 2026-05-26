import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { PrintService } from './print.service';

@UseGuards(JwtAuthGuard)
@Controller('api/v1/report/print')
export class PrintController {
  constructor(private readonly printService: PrintService) {}

  @Get('labels/:itemId')
  getLabelPrintData(@Param('itemId') itemId: string) {
    return this.printService.getLabelPrintData(itemId);
  }

  @Post('labels/batch')
  getBatchLabelPrintData(@Body('itemIds') itemIds: string[]) {
    return this.printService.getBatchLabelPrintData(itemIds);
  }

  @Get('sale-receipt/:saleId')
  getSaleReceiptPrintData(@Param('saleId') saleId: string) {
    return this.printService.getSaleReceiptPrintData(saleId);
  }

  @Post('barcode')
  generateBarcode(
    @Body('value') value: string,
    @Body('width') width?: number,
    @Body('height') height?: number,
    @Body('displayValue') displayValue?: boolean,
  ) {
    return this.printService.generateBarcode(value, { width, height, displayValue });
  }

  @Get('preview/:labelId')
  previewLabel(
    @Param('labelId') labelId: string,
    @Query('materialId') materialId?: string,
  ) {
    return this.printService.previewLabel(labelId, materialId);
  }

  @Put('labels/:itemId/status')
  updatePrintStatus(
    @Param('itemId') itemId: string,
    @Body('status') status: 'printed' | 'cancelled',
  ) {
    return this.printService.updatePrintStatus(itemId, status);
  }

  @Post('labels/batch-status')
  batchUpdatePrintStatus(
    @Body('itemIds') itemIds: string[],
    @Body('status') status: 'printed' | 'cancelled',
  ) {
    return this.printService.batchUpdatePrintStatus(itemIds, status);
  }

  @Get('templates')
  getPrintTemplates(@Query('type') type?: string) {
    return this.printService.getPrintTemplates(type);
  }

  @Get('templates/types')
  getAvailablePrintTypes() {
    return this.printService.getAvailablePrintTypes();
  }
}