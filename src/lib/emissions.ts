import type { CommuteMode } from "../types/index.js";

/**
 * Emission factors for daily commute modes (kg CO2e per passenger-km)
 * Sources & References:
 * - Central Pollution Control Board (CPCB) India / ARAI Emission Factors
 * - UK DEFRA / Our World in Data Passenger Transport Carbon Intensities
 *
 * Clearly labeled as estimates for user transparency.
 */
export const EMISSION_FACTORS_KG_CO2_PER_KM: Record<CommuteMode, number> = {
  car_petrol_diesel: 0.17,
  motorcycle_scooter: 0.045,
  electric_vehicle: 0.05,
  bus: 0.03,
  metro_train: 0.015,
  bicycle: 0.0,
  walk: 0.0,
  work_from_home: 0.0,
};

export interface CommuteImpactEstimate {
  currentMode: CommuteMode;
  currentDailyCo2Kg: number;
  currentMonthlyCo2Kg: number;
  suggestedAlternative: CommuteMode;
  alternativeMonthlyCo2Kg: number;
  monthlyCo2SavingsKg: number;
  treesEquivalentAnnual: number;
  label: string;
}

/**
 * Computes estimated carbon reduction and commute swap benefits.
 * Working days per month defaults to 22 days, round trip = distance * 2.
 */
export function calculateCommuteSwap(
  mode: CommuteMode,
  oneWayDistanceKm: number,
  workingDaysPerMonth: number = 22,
): CommuteImpactEstimate {
  const safeDistance = Number.isFinite(oneWayDistanceKm) ? oneWayDistanceKm : 0;
  const safeDays =
    Number.isFinite(workingDaysPerMonth) && workingDaysPerMonth > 0
      ? workingDaysPerMonth
      : 22;

  const roundTripKm = Math.max(0, safeDistance * 2);
  const factor = EMISSION_FACTORS_KG_CO2_PER_KM[mode] ?? 0.17;
  const currentDaily = roundTripKm * factor;
  const currentMonthly = currentDaily * safeDays;

  let alternative: CommuteMode = "metro_train";
  if (mode === "car_petrol_diesel" || mode === "motorcycle_scooter") {
    alternative = roundTripKm > 10 ? "metro_train" : "bus";
  } else if (mode === "bus" || mode === "metro_train") {
    alternative = "work_from_home";
  } else {
    alternative = "walk";
  }

  const altFactor = EMISSION_FACTORS_KG_CO2_PER_KM[alternative];
  const altMonthly = roundTripKm * altFactor * safeDays;
  const savings = Math.max(0, currentMonthly - altMonthly);
  const trees = Number(((savings * 12) / 21.7).toFixed(1));

  return {
    currentMode: mode,
    currentDailyCo2Kg: Number(currentDaily.toFixed(2)),
    currentMonthlyCo2Kg: Number(currentMonthly.toFixed(1)),
    suggestedAlternative: alternative,
    alternativeMonthlyCo2Kg: Number(altMonthly.toFixed(1)),
    monthlyCo2SavingsKg: Number(savings.toFixed(1)),
    treesEquivalentAnnual: trees,
    label: "Modelled emission estimate (kg CO2e)",
  };
}