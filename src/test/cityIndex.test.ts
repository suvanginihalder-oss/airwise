import { describe, expect, it } from "vitest";
import { findIndexedCity, POPULAR_INDIAN_CITIES } from "../lib/cityIndex.js";

describe("cityIndex (src/lib/cityIndex.ts)", () => {
  it("contains valid Indian cities with Asia/Kolkata timezone", () => {
    expect(POPULAR_INDIAN_CITIES.length).toBeGreaterThan(20);
    for (const entry of POPULAR_INDIAN_CITIES) {
      expect(entry.timezone).toBe("Asia/Kolkata");
      expect(entry.latitude).toBeGreaterThan(5);
      expect(entry.longitude).toBeGreaterThan(65);
    }
  });

  it("finds a city case-insensitively and ignores surrounding whitespace", () => {
    const delhi = findIndexedCity("  dElHi ");
    expect(delhi).toBeDefined();
    expect(delhi?.city).toBe("Delhi");
    expect(delhi?.state).toBe("Delhi NCR");
  });

  it("matches by state name as well as city name", () => {
    const karnataka = findIndexedCity("karnataka");
    expect(karnataka?.city).toBe("Bengaluru");
  });

  it("returns undefined for unknown cities", () => {
    expect(findIndexedCity("Atlantis")).toBeUndefined();
    expect(findIndexedCity("")).toBeUndefined();
  });
});