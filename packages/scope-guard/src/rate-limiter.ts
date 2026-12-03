export class RateLimiter {
  private readonly perSecond: number;
  private readonly burst: number;
  private readonly buckets = new Map<string, { tokens: number; updated: number }>();

  constructor(perSecond = 5, burst = 5) {
    this.perSecond = perSecond;
    this.burst = burst;
  }

  async take(key: string): Promise<void> {
    for (;;) {
      const now = Date.now();
      const bucket = this.buckets.get(key) ?? { tokens: this.burst, updated: now };
      bucket.tokens = Math.min(this.burst, bucket.tokens + ((now - bucket.updated) / 1000) * this.perSecond);
      bucket.updated = now;
      if (bucket.tokens >= 1) {
        bucket.tokens -= 1;
        this.buckets.set(key, bucket);
        return;
      }
      this.buckets.set(key, bucket);
      const wait = Math.ceil(((1 - bucket.tokens) / this.perSecond) * 1000);
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}
