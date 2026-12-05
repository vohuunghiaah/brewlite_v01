import { PaymentsRecoveryWorker } from './payments-recovery.worker';
import { PaymentsService } from './payments.service';

it('drains active reconciliation before shutdown and rejects new work', async () => {
  let resolve!: (value: { reconciledCount: number }) => void;
  const pending = new Promise<{ reconciledCount: number }>(done => { resolve = done; });
  const reconcilePendingPayments = jest.fn().mockReturnValue(pending);
  const worker = new PaymentsRecoveryWorker({ reconcilePendingPayments } as unknown as PaymentsService);
  const active = worker.runRecovery();
  let drained = false;
  const closing = worker.beforeApplicationShutdown().then(() => { drained = true; });
  await expect(worker.runRecovery()).resolves.toEqual({ reconciledCount: 0 });
  expect(drained).toBe(false);
  resolve({ reconciledCount: 1 });
  await expect(active).resolves.toEqual({ reconciledCount: 1 });
  await closing;
  expect(reconcilePendingPayments).toHaveBeenCalledTimes(1);
});
