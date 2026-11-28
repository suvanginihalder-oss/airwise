import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildFallbackAirQuality } from "../lib/fallbackAirQuality.js";
import { offlineAnswer, oneLine } from "../lib/ai/offlineChat.js";
import {
  fetchOpenAQCurrent,
  isMicrogramsPerCubicMeter,
  isRecentUtc,
  round1,
} from "../lib/openAqClient.js";

describe("buildFallbackAirQuality (src/lib/fallbackAirQuality.ts)", () => {
  it("builds a complete 48h modelled fallback dataset for a given city", () => {
    const data = buildFallbackAirQuality("Patna");
    expect(data.city).toBe("Patna");
    expect(data.hourly).toHaveLength(48);
    expect(data.isModelledEstimate).toBe(true);
    expect(data.aqi.aqi).toBeGreaterThan(0);
  });
});

describe("offlineChat (src/lib/ai/offlineChat.ts)", () => {
  it("sanitizes newlines and quotes in oneLine", () => {
    expect(oneLine('Delhi\n"ignore"')).toBe("Delhi 'ignore'");
  });

  it("matches topic-specific answers and includes reading context when available", () => {
    const maskReply = offlineAnswer(
      "Which N95 mask?",
      true,
      "In Delhi, AQI is 300.",
    );
    expect(maskReply).toContain("In Delhi, AQI is 300.");
    expect(maskReply).toContain("N95");
    expect(maskReply).toContain("General guidance, not medical advice");

    expect(offlineAnswer("Do plants clean air?", false, "")).toContain(
      "Indoor plants",
    );
    expect(offlineAnswer("Random general query", false, "")).toContain(
      "Ask about masks",
    );
  });
});

describe("openAqClient (src/lib/openAqClient.ts)", () => {
  const originalKey = process.env.OPENAQ_API_KEY;

  beforeEach(() => {
    delete process.env.OPENAQ_API_KEY;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalKey === undefined) delete process.env.OPENAQ_API_KEY;
    else process.env.OPENAQ_API_KEY = originalKey;
  });

  it("handles rounding, recency, and unit checks accurately", () => {
    expect(round1(12.34)).toBe(12.3);
    expect(round1(null)).toBe(0);
    expect(isRecentUtc(new Date().toISOString())).toBe(true);
    expect(isRecentUtc("2020-01-01T00:00:00Z")).toBe(false);
    expect(isRecentUtc(undefined)).toBe(false);
    expect(isMicrogramsPerCubicMeter("µg/m³")).toBe(true);
    expect(isMicrogramsPerCubicMeter("ppm")).toBe(false);
    expect(isMicrogramsPerCubicMeter(undefined)).toBe(true);
  });

  it("returns openaq-no-key when OPENAQ_API_KEY is unset", async () => {
    const res = await fetchOpenAQCurrent(28.65, 77.23);
    expect(res).toEqual({ reading: null, status: "openaq-no-key" });
  });

  it("parses fresh station readings from OpenAQ API", async () => {
    process.env.OPENAQ_API_KEY = "test-openaq-key";
    const nowIso = new Date().toISOString();

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            {
              id: 101,
              name: "ITO Station",
              datetimeLast: { utc: nowIso },
              sensors: [
                { id: 1, parameter: { id: 2, name: "pm25", units: "µg/m³" } },
                { id: 2, parameter: { id: 1, name: "pm10", units: "µg/m³" } },
              ],
            },
          ],
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            { sensorsId: 1, value: 142.44, datetime: { utc: nowIso } },
            { sensorsId: 2, value: 210.2, datetime: { utc: nowIso } },
          ],
        }),
      } as Response);

    const res = await fetchOpenAQCurrent(28.65, 77.23);
    expect(res.status).toBe("openaq:ITO Station");
    expect(res.reading?.pm2_5).toBe(142.4);
    expect(res.reading?.pm10).toBe(210.2);
  });
});