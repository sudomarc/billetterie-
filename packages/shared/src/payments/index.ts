export interface PaymentInitiation {
  provider: 'orange_money' | 'mtn_momo';
  amountCents: number;
  currency: string;
  reference: string;
  redirectUrl?: string;
};

export interface PaymentProviderAdapter {
  name: 'orange_money' | 'mtn_momo';
  initiatePayment(input: { amountCents: number; currency: string; reference: string }): Promise<PaymentInitiation>;
  verifyPayment(reference: string): Promise<{ status: 'pending' | 'succeeded' | 'failed' }>;
}

export class MockOrangeMoneyProvider implements PaymentProviderAdapter {
  name = 'orange_money' as const;
  async initiatePayment(input: { amountCents: number; currency: string; reference: string }): Promise<PaymentInitiation> {
    return await Promise.resolve({ provider: 'orange_money', amountCents: input.amountCents, currency: input.currency, reference: input.reference });
  }
  async verifyPayment(): Promise<{ status: 'pending' | 'succeeded' | 'failed' }> {
    return await Promise.resolve({ status: 'succeeded' });
  }
}

export class MockMtnMomoProvider implements PaymentProviderAdapter {
  name = 'mtn_momo' as const;
  async initiatePayment(input: { amountCents: number; currency: string; reference: string }): Promise<PaymentInitiation> {
    return await Promise.resolve({ provider: 'mtn_momo', amountCents: input.amountCents, currency: input.currency, reference: input.reference });
  }
  async verifyPayment(): Promise<{ status: 'pending' | 'succeeded' | 'failed' }> {
    return await Promise.resolve({ status: 'succeeded' });
  }
}
