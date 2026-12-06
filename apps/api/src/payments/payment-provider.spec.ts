import { sandboxControlsEnabled, sandboxEnabled } from './payment-provider';

describe('sandbox environment selection', () => {
  const prior = process.env;
  afterEach(() => { process.env = prior; });

  it('disables sandbox payment and test controls by default in staging and production', () => {
    process.env = { NODE_ENV: 'production' };
    expect(sandboxEnabled()).toBe(false);
    expect(sandboxControlsEnabled()).toBe(false);
  });

  it('requires signed provider results in a production build explicitly configured for sandbox', () => {
    process.env = { NODE_ENV: 'production', PAYMENT_PROVIDER: 'sandbox', PAYMENT_SANDBOX_CONTROLS: 'true' };
    expect(sandboxEnabled()).toBe(true);
    expect(sandboxControlsEnabled()).toBe(false);
  });

  it('requires a separate development opt-in for frontend test outcomes', () => {
    process.env = { NODE_ENV: 'development', PAYMENT_PROVIDER: 'sandbox' };
    expect(sandboxControlsEnabled()).toBe(false);
    process.env.PAYMENT_SANDBOX_CONTROLS = 'true';
    expect(sandboxControlsEnabled()).toBe(true);
  });
});
