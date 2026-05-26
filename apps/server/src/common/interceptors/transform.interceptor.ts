import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Request } from 'express';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export class SuccessResponse<T> {
  code: number;
  message: string;
  data: T;

  constructor(data: T, code = 200, message = 'success') {
    this.code = code;
    this.message = message;
    this.data = data;
  }
}

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, SuccessResponse<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<SuccessResponse<T>> {
    return next.handle().pipe(
      map((data) => {
        if (
          data &&
          typeof data === 'object' &&
          'items' in data &&
          'total' in data
        ) {
          const request = context.switchToHttp().getRequest<Request>();
          const query = request.query as Record<string, string>;
          return {
            code: 200,
            message: 'success',
            data: {
              ...(data as any),
              page: (data as any).page ?? (query.page ? Number(query.page) : 1),
              pageSize:
                (data as any).pageSize ??
                (query.pageSize ? Number(query.pageSize) : (data as any).total),
            },
          };
        }
        return new SuccessResponse(data);
      }),
    );
  }
}
