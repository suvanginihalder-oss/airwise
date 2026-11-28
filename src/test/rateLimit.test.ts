import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkRateLimit, getCached, setCached } from "../lib/rateLimit.js";

describe("rateLimit (src/lib/rateLimit.ts)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-24T10:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("allows requests up to the limit, blocks excess, and resets after windowMs", () => {
    const ip = "192.0.2.10";

    expect(checkRateLimit(ip, 2, 1000)).toEqual({ allowed: true, remaining: 1 });
    expect(checkRateLimit(ip, 2, 1000)).toEqual({ allowed: true, remaining: 0 });
    expect(checkRateLimit(ip, 2, 1000)).toEqual({ allowed: false, remaining: 0 });

    vi.advanceTimersByTime(1001);
    expect(checkRateLimit(ip, 2, 1000)).toEqual({ allowed: true, remaining: 1 });
  });

  it("stores, retrieves, and expires cached entries based on ttlMs", () => {
    expect(getCached("missing-key")).toBeNull();

    setCached("delhi-aqi", { aqi: 310 }, 5000);
    expect(getCached<{ aqi: number }>("delhi-aqi")).toEqual({ aqi: 310 });

    vi.advanceTimersByTime(5001);
    expect(getCached("delhi-aqi")).toBeNull();
  });
});