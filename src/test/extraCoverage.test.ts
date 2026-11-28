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

  it("handles HTTP errors and stale-only stations", async () => {
    process.env.OPENAQ_API_KEY = "test-openaq-key";

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: false,
      status: 500,
    } as Response);
    expect(await fetchOpenAQCurrent(28.65, 77.23)).toEqual({
      reading: null,
      status: "openaq-loc-http-500",
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        results: [
          { id: 1, name: "Old", datetimeLast: { utc: "2020-01-01T00:00:00Z" } },
        ],
      }),
    } as Response);
    expect(await fetchOpenAQCurrent(28.65, 77.23)).toEqual({
      reading: null,
      status: "openaq-no-fresh-stations",
    });
  });

  it("sorts PM10-capable fresh stations first, skips invalid readings, and parses all pollutants", async () => {
    process.env.OPENAQ_API_KEY = "test-openaq-key";
    const nowIso = new Date().toISOString();
    const earlierIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            {
              id: 101,
              name: "PM25 Only",
              datetimeLast: { utc: earlierIso },
              sensors: [{ id: 1, parameter: { id: 2, name: "pm25" } }],
            },
            {
              id: 202,
              name: "PM10 Priority",
              datetimeLast: { utc: nowIso },
              sensors: [
                { id: 1, parameter: { id: 2, name: "pm25", units: "ug/m3" } },
                { id: 2, parameter: { id: 1, name: "pm10", units: "µg/m³" } },
                { id: 3, parameter: { name: "no2", units: "µg/m³" } },
                { id: 4, parameter: { name: "so2", units: "µg/m³" } },
                { id: 5, parameter: { name: "o3", units: "µg/m³" } },
                { id: 6, parameter: { name: "co", units: "µg/m³" } },
                { id: 7, parameter: { name: "pm25", units: "ppm" } },
              ],
            },
          ],
        }),
      } as Response)
      // First sorted station (PM10 Priority) fails /latest; falls through to second or returns ok
      .mockResolvedValueOnce({ ok: false, status: 502 } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            { sensorsId: 1, value: -5, datetime: { utc: nowIso } }, // negative skipped
            { sensorsId: 1, value: 99, datetime: { utc: "2020-01-01T00:00:00Z" } }, // stale skipped
          ],
        }),
      } as Response);

    expect(await fetchOpenAQCurrent(28.65, 77.23)).toEqual({
      reading: null,
      status: "openaq-no-valid-latest",
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            {
              id: 303,
              name: "Central Station",
              datetimeLast: { utc: nowIso },
              sensors: [
                { id: 1, parameter: { id: 2, name: "pm25", units: "ug/m3" } },
                { id: 2, parameter: { id: 1, name: "pm10", units: "µg/m³" } },
                { id: 3, parameter: { name: "no2", units: "µg/m³" } },
                { id: 4, parameter: { name: "so2", units: "µg/m³" } },
                { id: 5, parameter: { name: "o3", units: "µg/m³" } },
                { id: 6, parameter: { name: "co", units: "µg/m³" } },
                { id: 7, parameter: { name: "pm25", units: "ppm" } },
              ],
            },
          ],
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            { sensorsId: 7, value: 50, datetime: { utc: nowIso } }, // ppm skipped
            { sensorsId: 1, value: 88.24, datetime: { utc: nowIso } },
            { sensorsId: 2, value: 145.6, datetime: { utc: nowIso } },
            { sensorsId: 3, value: 41.1, datetime: { utc: nowIso } },
            { sensorsId: 4, value: 12.6, datetime: { utc: nowIso } },
            { sensorsId: 5, value: 33.4, datetime: { utc: nowIso } },
            { sensorsId: 6, value: 900.0, datetime: { utc: nowIso } },
          ],
        }),
      } as Response);

    const full = await fetchOpenAQCurrent(28.65, 77.23);
    expect(full.status).toBe("openaq:Central Station");
    expect(full.reading).toMatchObject({
      stationName: "Central Station",
      pm2_5: 88.2,
      pm10: 145.6,
      nitrogen_dioxide: 41.1,
      sulphur_dioxide: 12.6,
      ozone: 33.4,
      carbon_monoxide: 900,
    });
  });
});