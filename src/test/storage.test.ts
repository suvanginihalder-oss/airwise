import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LZString from "lz-string";
import {
  addSavedCity,
  decodeProfileShareUrl,
  encodeProfileShareUrl,
  getSavedCities,
  loadCheckedTasks,
  loadHouseholdProfile,
  saveCheckedTasks,
  saveHouseholdProfile,
} from "../lib/storage.js";
import { DEFAULT_DELHI_PROFILE } from "../types/index.js";

describe("storage (src/lib/storage.ts)", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("loads default profile when storage is empty, corrupt, or schema-invalid", () => {
    expect(loadHouseholdProfile()).toEqual(DEFAULT_DELHI_PROFILE);

    localStorage.setItem("airwise_household_profile", "{bad-json");
    expect(loadHouseholdProfile()).toEqual(DEFAULT_DELHI_PROFILE);

    localStorage.setItem(
      "airwise_household_profile",
      JSON.stringify({ invalid: true }),
    );
    expect(loadHouseholdProfile()).toEqual(DEFAULT_DELHI_PROFILE);
  });

  it("saves a valid profile, updates saved cities, and returns false on storage failure", () => {
    const custom = { ...DEFAULT_DELHI_PROFILE, city: "Jaipur" };
    expect(saveHouseholdProfile(custom)).toBe(true);
    expect(loadHouseholdProfile().city).toBe("Jaipur");
    expect(getSavedCities()[0]).toBe("Jaipur");

    vi.spyOn(localStorage, "setItem").mockImplementationOnce(() => {
      throw new Error("QuotaExceededError");
    });
    expect(saveHouseholdProfile(custom)).toBe(false);
  });

  it("handles saved cities defaults, corrupt JSON, empty names, deduplication, and cap at 8", () => {
    expect(getSavedCities()).toEqual(["Delhi", "Mumbai", "Kolkata", "Bengaluru"]);

    localStorage.setItem("airwise_saved_cities", "{broken-json");
    expect(getSavedCities()).toEqual(["Delhi", "Mumbai", "Kolkata", "Bengaluru"]);

    addSavedCity("");
    addSavedCity("  delhi ");
    expect(getSavedCities()).toHaveLength(4);

    vi.spyOn(localStorage, "setItem").mockImplementationOnce(() => {
      throw new Error("QuotaExceededError");
    });
    addSavedCity("Nagpur");

    ["Pune", "Jaipur", "Lucknow", "Patna", "Chennai", "Kochi"].forEach(addSavedCity);
    const cities = getSavedCities();
    expect(cities).toHaveLength(8);
    expect(cities[0]).toBe("Kochi");
  });

  it("returns null when share URL parameter is corrupt, invalid JSON, or fails schema", () => {
    expect(decodeProfileShareUrl("invalid-compressed-data")).toBeNull();

    const badJsonShare = LZString.compressToEncodedURIComponent("{broken-json");
    expect(decodeProfileShareUrl(badJsonShare)).toBeNull();

    const invalidProfile = LZString.compressToEncodedURIComponent(
      JSON.stringify({ city: 123 }),
    );
    expect(decodeProfileShareUrl(invalidProfile)).toBeNull();
  });

  it("loads, saves, and handles storage failures for checked routine tasks", () => {
    expect(loadCheckedTasks("2026-11-24")).toEqual({});

    saveCheckedTasks("2026-11-24", { morning_0: true, evening_1: false });
    expect(loadCheckedTasks("2026-11-24")).toEqual({
      morning_0: true,
      evening_1: false,
    });

    vi.spyOn(localStorage, "setItem").mockImplementationOnce(() => {
      throw new Error("QuotaExceededError");
    });
    saveCheckedTasks("2026-11-24", { morning_0: false });

    localStorage.setItem("airwise_checked_tasks_2026-11-24", "{broken");
    expect(loadCheckedTasks("2026-11-24")).toEqual({});
  });

  it("handles SSR environments safely when window is undefined", () => {
    vi.stubGlobal("window", undefined);

    expect(loadHouseholdProfile()).toEqual(DEFAULT_DELHI_PROFILE);
    expect(saveHouseholdProfile(DEFAULT_DELHI_PROFILE)).toBe(false);
    expect(getSavedCities()).toEqual(["Delhi", "Mumbai", "Kolkata", "Bengaluru"]);
    addSavedCity("Pune");
    expect(encodeProfileShareUrl(DEFAULT_DELHI_PROFILE)).toMatch(/^\?share=/);
    expect(loadCheckedTasks("2026-11-24")).toEqual({});
    saveCheckedTasks("2026-11-24", { morning_0: true });
  });
});