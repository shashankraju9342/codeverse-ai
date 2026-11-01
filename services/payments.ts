export interface PaymentProvider {
  createCheckout(input: {
    userId: string;
    courseId: string;
    currency: string;
    amountMinor: number;
  }): Promise<{ url: string }>;
  verifyWebhook(
    payload: string,
    signature: string,
  ): Promise<{ eventId: string; type: string; externalId: string }>;
}
// A provider must verify signatures, record unique webhook event IDs, and update
// entitlements transactionally. No checkout or premium enrollment is enabled yet.
