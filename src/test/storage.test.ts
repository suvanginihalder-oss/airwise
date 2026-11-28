import { beforeEach, describe, expect, it, vi } from "vitest";
import LZString from "lz-string";
import {
  addSavedCity,
  decodeProfileShareUrl,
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
    vi.restoreAllMocks();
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

  it("deduplicates saved cities case-insensitively and caps list at 8 items", () => {
    expect(getSavedCities()).toEqual(["Delhi", "Mumbai", "Kolkata", "Bengaluru"]);

    addSavedCity("  delhi ");
    expect(getSavedCities()).toHaveLength(4);

    ["Pune", "Jaipur", "Lucknow", "Patna", "Chennai", "Kochi"].forEach(addSavedCity);
    const cities = getSavedCities();
    expect(cities).toHaveLength(8);
    expect(cities[0]).toBe("Kochi");
  });

  it("returns null when share URL parameter is corrupt or fails schema validation", () => {
    expect(decodeProfileShareUrl("invalid-compressed-data")).toBeNull();

    const invalidProfile = LZString.compressToEncodedURIComponent(
      JSON.stringify({ city: 123 }),
    );
    expect(decodeProfileShareUrl(invalidProfile)).toBeNull();
  });

  it("loads and saves checked routine tasks by dateKey", () => {
    expect(loadCheckedTasks("2026-11-24")).toEqual({});

    saveCheckedTasks("2026-11-24", { morning_0: true, evening_1: false });
    expect(loadCheckedTasks("2026-11-24")).toEqual({
      morning_0: true,
      evening_1: false,
    });

    localStorage.setItem("airwise_checked_tasks_2026-11-24", "{broken");
    expect(loadCheckedTasks("2026-11-24")).toEqual({});
  });
});
