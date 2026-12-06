import { type ArgumentsHost, type ExecutionContext, Logger } from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';
import { AuthController } from './auth/auth.controller';
import { CredentialRateGuard, PrivateQueryErrors } from './http-security';

const request = (method: string, email = 'test@example.invalid') => ({
  getHandler: () => Object.getOwnPropertyDescriptor(AuthController.prototype,method)?.value,
  switchToHttp: () => ({
    getRequest: () => ({ ip: '192.0.2.3', body: { email } }),
    getResponse: () => ({ setHeader: jest.fn() }),
  }),
}) as unknown as ExecutionContext;

describe('Credential abuse controls', () => {
  it('keeps the public menu independent of the credential limiter', async () => {
    const query = jest.fn();
    const guard = new CredentialRateGuard({query} as unknown as DataSource, 'test');
    await expect(guard.canActivate(request('getProfile'))).resolves.toBe(true);
    expect(query).not.toHaveBeenCalled();
  });

  it('separates registration from login and never sends raw email or address to the limiter', async () => {
    const query = jest.fn().mockResolvedValue([{attempts:2}]);
    const guard = new CredentialRateGuard({query} as unknown as DataSource, 'test');
    await guard.canActivate(request('login'));
    await guard.canActivate(request('login',' TEST@EXAMPLE.INVALID '));
    await guard.canActivate(request('register'));
    expect(query.mock.calls[1][1][0]).toBe(query.mock.calls[3][1][0]);
    expect(query.mock.calls[1][1][0]).not.toBe(query.mock.calls[5][1][0]);
    expect(JSON.stringify(query.mock.calls)).not.toMatch(/example\.invalid|192\.0\.2\.3/i);
  });

  it('fails closed on database outage without echoing a driver diagnostic', async () => {
    const query = jest.fn().mockRejectedValue(new Error('secret diagnostic'));
    const guard = new CredentialRateGuard({query} as unknown as DataSource, 'test');
    await expect(guard.canActivate(request('login')))
      .rejects.toMatchObject({status:503,message:'Tạm thời không thể xác thực.'});
  });

  it('does not expose query parameters in logs or API responses', () => {
    const log=jest.spyOn(Logger,'error').mockImplementation(()=>undefined);
    try {
      const json=jest.fn();
      const status=jest.fn().mockReturnValue({json});
      const host={switchToHttp:()=>({getResponse:()=>({status})})} as unknown as ArgumentsHost;
      new PrivateQueryErrors().catch(new QueryFailedError('SELECT $1',['private-value'],new Error('private-value')),host);
      expect(status).toHaveBeenCalledWith(500);
      expect(log).toHaveBeenCalledTimes(1);
      expect(JSON.stringify([log.mock.calls,json.mock.calls])).not.toContain('private-value');
    } finally { log.mockRestore(); }
  });
});
