import { Injectable, BadRequestException } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import {
  ImportSchema,
  ImportResult,
  ImportRowResult,
} from './dto/import-result.dto';

@Injectable()
export class ImportService {
  private readonly MAX_ROWS = 5000;
  private readonly FORMULA_PATTERN = /^[=+\-@]/;

  async parseExcel(
    file: Express.Multer.File,
    schema: ImportSchema,
  ): Promise<ImportResult> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(file.buffer as any);
    const worksheet = workbook.worksheets[0];

    if (!worksheet) {
      throw new BadRequestException('Excel 文件为空');
    }

    const rowCount = worksheet.rowCount;
    if (rowCount <= 1) {
      return {
        total: 0,
        successCount: 0,
        failCount: 0,
        results: [],
      };
    }

    const dataRowCount = rowCount - 1;
    if (dataRowCount > this.MAX_ROWS) {
      throw new BadRequestException(`单次导入最多 ${this.MAX_ROWS} 行`);
    }

    const results: ImportRowResult[] = [];
    let successCount = 0;
    let failCount = 0;

    for (let rowIndex = 2; rowIndex <= rowCount; rowIndex++) {
      const row = worksheet.getRow(rowIndex);
      const rowNum = rowIndex;
      const errors: string[] = [];
      const data: Record<string, any> = {};

      if (this.isRowEmpty(row, schema.fields.length)) {
        continue;
      }

      for (const field of schema.fields) {
        const cell = row.getCell(field.columnIndex);
        const cellValue = cell.value;

        const safeValue = this.sanitizeValue(cellValue);

        if (field.required && this.isEmptyValue(safeValue)) {
          errors.push(`"${field.label}" 为必填项`);
          continue;
        }

        if (!this.isEmptyValue(safeValue)) {
          if (field.type === 'number') {
            const num = Number(safeValue);
            if (isNaN(num)) {
              errors.push(`"${field.label}" 必须是数字`);
              continue;
            }
            data[field.key] = num;
          } else if (field.type === 'date') {
            if (safeValue instanceof Date) {
              data[field.key] = safeValue;
            } else {
              const parsedDate = new Date(String(safeValue));
              if (isNaN(parsedDate.getTime())) {
                errors.push(`"${field.label}" 必须是有效日期`);
                continue;
              }
              data[field.key] = parsedDate;
            }
          } else {
            const strVal = String(safeValue);
            if (field.maxLength && strVal.length > field.maxLength) {
              errors.push(`"${field.label}" 长度不能超过 ${field.maxLength}`);
              continue;
            }
            data[field.key] = strVal;
          }
        } else {
          data[field.key] = field.type === 'number' ? 0 : null;
        }
      }

      if (errors.length === 0 && schema.uniqueKey && schema.duplicateCheck) {
        const uniqueValue = data[schema.uniqueKey];
        if (uniqueValue !== undefined && uniqueValue !== null) {
          const duplicate = await schema.duplicateCheck(uniqueValue);
          if (duplicate) {
            errors.push(`"${schema.uniqueKey}" 值为 "${uniqueValue}" 的记录已存在`);
          }
        }
      }

      if (errors.length > 0) {
        failCount++;
        results.push({ row: rowNum, success: false, errors, data });
      } else {
        successCount++;
        results.push({ row: rowNum, success: true, data });
      }
    }

    return {
      total: results.length,
      successCount,
      failCount,
      results,
    };
  }

  private isRowEmpty(row: ExcelJS.Row, fieldCount: number): boolean {
    for (let i = 1; i <= fieldCount; i++) {
      const cell = row.getCell(i);
      if (cell.value !== null && cell.value !== undefined && cell.value !== '') {
        return false;
      }
    }
    return true;
  }

  private isEmptyValue(value: any): boolean {
    return value === undefined || value === null || value === '';
  }

  private sanitizeValue(value: any): any {
    if (typeof value === 'string') {
      if (this.FORMULA_PATTERN.test(value)) {
        return value.replace(this.FORMULA_PATTERN, '');
      }
    }
    return value;
  }
}
