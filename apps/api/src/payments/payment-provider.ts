import type { PaymentMethod } from './entities/payment.entity';

export const PAYMENT_PROVIDER = Symbol('PaymentProvider');

export function sandboxEnabled() {
  const mode = process.env.PAYMENT_PROVIDER ?? (process.env.NODE_ENV === 'test' ? 'sandbox' : 'disabled');
  return mode === 'sandbox';
}

export function sandboxControlsEnabled() {
  return sandboxEnabled() && (process.env.NODE_ENV === 'test' ||
    (process.env.NODE_ENV === 'development' && process.env.PAYMENT_SANDBOX_CONTROLS === 'true'));
}

export interface GatewayChargeRequest {
  merchantReference: string;
  amount: number;
  method: PaymentMethod;
  mockOutcome?: 'SUCCESS' | 'FAILED' | 'PENDING';
}

export interface GatewayChargeResult {
  status: 'SUCCESS' | 'FAILED' | 'PENDING';
  transactionId: string;
  reason?: string;
}

export interface GatewayRefundRequest {
  merchantReference: string;
  refundKey: string;
  amount: number;
  mockOutcome?: 'SUCCESS' | 'FAILED' | 'PENDING';
}

export interface GatewayRefundResult {
  status: 'SUCCESS' | 'FAILED' | 'PENDING';
  refundTransactionId: string;
  reason?: string;
}

export interface PaymentProvider {
  charge(request: GatewayChargeRequest): Promise<GatewayChargeResult>;
  queryTransaction(merchantReference: string): Promise<GatewayChargeResult | null>;
  refund(request: GatewayRefundRequest): Promise<GatewayRefundResult>;
}
