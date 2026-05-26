import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

@Catch(QueryFailedError)
export class QueryFailedFilter implements ExceptionFilter {
  catch(exception: QueryFailedError, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const driverError = exception.driverError as
      | { code?: string }
      | undefined;
    const pgCode = driverError?.code;

    let httpStatus: number;
    let code: number;
    let message: string;

    switch (pgCode) {
      case '23505':
        httpStatus = HttpStatus.CONFLICT;
        code = 40901;
        message = '数据重复，请检查唯一字段';
        break;
      case '23503':
        httpStatus = HttpStatus.CONFLICT;
        code = 40902;
        message = '操作失败，存在关联引用';
        break;
      default:
        httpStatus = HttpStatus.INTERNAL_SERVER_ERROR;
        code = 50000;
        message = '数据库操作失败';
        break;
    }

    response.status(httpStatus).json({
      code,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
