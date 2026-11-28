import { describe, expect, it } from "vitest";
import { generateBaselineAdvice } from "../lib/baselineAdvice.js";
import type { AQIBand, HouseholdProfile } from "../types/index.js";
import { DEFAULT_DELHI_PROFILE } from "../types/index.js";

const profileWith = (
  members: HouseholdProfile["members"],
): HouseholdProfile => ({
  ...DEFAULT_DELHI_PROFILE,
  members,
});

describe("generateBaselineAdvice (full band & member coverage)", () => {
  it("handles Good air quality with no masks and open ventilation", () => {
    const res = generateBaselineAdvice("Good", profileWith(["healthy_adult"]));
    expect(res.band).toBe("Good");
    expect(res.maskRecommendation).toContain("No masks required");
    expect(res.highRiskPrecautions).toEqual([]);
    expect(res.summary).toContain("preventative protocols");
  });

  it("handles Satisfactory air quality with asthma-specific inhaler precaution", () => {
    const withAsthma = generateBaselineAdvice(
      "Satisfactory",
      profileWith(["asthma_respiratory"]),
    );
    expect(withAsthma.highRiskPrecautions).toContain(
      "Keep quick-relief bronchodilator inhalers accessible.",
    );

    const healthy = generateBaselineAdvice(
      "Satisfactory",
      profileWith(["healthy_adult"]),
    );
    expect(healthy.highRiskPrecautions).toEqual([]);
  });

  it("differentiates vulnerable vs healthy households in Moderate band", () => {
    const vulnerable = generateBaselineAdvice(
      "Moderate",
      profileWith(["children", "heart_condition"]),
    );
    expect(vulnerable.maskRecommendation).toContain("Vulnerable groups");
    expect(vulnerable.highRiskPrecautions.length).toBe(2);

    const healthy = generateBaselineAdvice(
      "Moderate",
      profileWith(["healthy_adult"]),
    );
    expect(healthy.maskRecommendation).toContain("Healthy individuals can manage");
    expect(healthy.highRiskPrecautions).toEqual([]);
  });

  it("handles Poor band with and without asthma_respiratory", () => {
    const withAsthma = generateBaselineAdvice(
      "Poor",
      profileWith(["asthma_respiratory"]),
    );
    expect(withAsthma.highRiskPrecautions).toHaveLength(3);

    const withoutAsthma = generateBaselineAdvice(
      "Poor",
      profileWith(["healthy_adult"]),
    );
    expect(withoutAsthma.highRiskPrecautions).toHaveLength(2);
  });

  it("handles Very Poor band with clean air room and combustion precautions", () => {
    const res = generateBaselineAdvice(
      "Very Poor",
      profileWith(["elderly"]),
    );
    expect(res.maskRecommendation).toContain("mandatory");
    expect(res.purifierGuidance).toContain("clean air room");
    expect(res.highRiskPrecautions).toHaveLength(3);
  });

  it("treats unknown bands via the Severe default branch", () => {
    const res = generateBaselineAdvice(
      "Unknown" as AQIBand,
      profileWith(["pregnancy"]),
    );
    expect(res.maskRecommendation).toContain("STRICT:");
    expect(res.highRiskPrecautions).toHaveLength(4);
  });
});