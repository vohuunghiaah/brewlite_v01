import {
  type ArgumentsHost, type CanActivate, Catch, type ExceptionFilter, type ExecutionContext,
  HttpException, HttpStatus, Logger, ServiceUnavailableException,
} from '@nestjs/common';
import { createHmac } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { DataSource, QueryFailedError } from 'typeorm';
import { AuthController } from './auth/auth.controller';
import { CustomerController } from './customer/customer.controller';

export function apiHeaders(_request: Request, response: Response, next: NextFunction) {
  response.removeHeader('X-Powered-By');
  response.set({
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'private, no-store',
  });
  next();
}

@Catch(QueryFailedError)
export class PrivateQueryErrors implements ExceptionFilter {
  catch(_error: QueryFailedError, host: ArgumentsHost) {
    // QueryFailedError includes the SQL parameters, which can contain credentials.
    Logger.error('Database operation failed', 'Database');
    host.switchToHttp().getResponse<Response>().status(500).json({
      statusCode: 500, message: 'Không thể xử lý yêu cầu lúc này.',
    });
  }
}

export class CredentialRateGuard implements CanActivate {
  constructor(private readonly db: DataSource, private readonly key: string) {}

  async canActivate(context: ExecutionContext) {
    const handler = context.getHandler();
    const operation = handler === AuthController.prototype.login ? 'login'
      : handler === AuthController.prototype.register ? 'register'
      : handler === CustomerController.prototype.reset ? 'reset' : null;
    if (!operation) return true;

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    // Express does not trust client-supplied forwarding headers. A shared proxy
    // therefore shares the network ceiling but still has distinct account limits.
    const address = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    const digest = (parts: string[]) =>
      createHmac('sha256', this.key).update(JSON.stringify(['credentials-v1', operation, ...parts])).digest('hex');
    const network = digest(['network', address]);
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const principal = email && email.length <= 254 && operation !== 'reset'
      ? digest(['account',email]) : undefined;

    try {
      const take = async (bucket: string, ceiling: number) => {
        const [row] = await this.db.query(`
          INSERT INTO recovery_request_limits AS lim(bucket,attempts,window_start)
          VALUES($1,1,statement_timestamp())
          ON CONFLICT(bucket) DO UPDATE SET
            attempts=CASE WHEN lim.window_start <= statement_timestamp()-interval '1 minute'
              THEN 1 ELSE least(lim.attempts+1,$2::int+1) END,
            window_start=CASE WHEN lim.window_start <= statement_timestamp()-interval '1 minute'
              THEN statement_timestamp() ELSE lim.window_start END
          RETURNING attempts, greatest(1,ceil(extract(epoch FROM
            window_start+interval '1 minute'-statement_timestamp())))::int AS retry`, [bucket,ceiling]);
        if (row.attempts > ceiling) {
          http.getResponse<Response>().setHeader('Retry-After', String(row.retry));
          throw new HttpException('Quá nhiều yêu cầu. Vui lòng thử lại sau.', HttpStatus.TOO_MANY_REQUESTS);
        }
        return row.attempts;
      };
      const attempts = await take(network, operation === 'reset' ? 30 : 120);
      if (attempts === 1) {
        await this.db.query(`DELETE FROM recovery_request_limits WHERE bucket IN (
          SELECT bucket FROM recovery_request_limits WHERE window_start < statement_timestamp()-interval '1 hour'
          LIMIT 256 FOR UPDATE SKIP LOCKED)`);
      }
      if (principal) await take(principal, operation === 'login' ? 10 : 5);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException('Tạm thời không thể xác thực.');
    }
    return true;
  }
}
