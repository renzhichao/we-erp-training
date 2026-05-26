import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { RequestContext } from '../context/request-context';

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const requestId = (req.headers['x-request-id'] as string) || uuidv4();

    // Store in AsyncLocalStorage for access anywhere in the request lifecycle
    RequestContext.run({ requestId }, () => {
      // Also attach to request and response for convenience
      (req as any).requestId = requestId;
      res.setHeader('X-Request-Id', requestId);
      next();
    });
  }
}
