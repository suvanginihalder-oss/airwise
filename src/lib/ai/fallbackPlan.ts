import { calculateCommuteSwap } from "../emissions.js";
import type { CommuteMode, PersonalizedPlan } from "../../types/index.js";
import { PersonalizedPlanSchema } from "../../types/index.js";

type RiskLevel = "Low" | "Moderate" | "High" | "Critical";

const BANDS = [
  "Good",
  "Satisfactory",
  "Moderate",
  "Poor",
  "Very Poor",
  "Severe",
] as const;

const GENERAL_RISK: RiskLevel[] = [
  "Low",
  "Low",
  "Moderate",
  "High",
  "Critical",
  "Critical",
];
const SENSITIVE_RISK: RiskLevel[] = [
  "Low",
  "Moderate",
  "High",
  "Critical",
  "Critical",
  "Critical",
];

const COMMUTE_LABELS: Record<CommuteMode, string> = {
  car_petrol_diesel: "Driving alone (petrol/diesel car)",
  motorcycle_scooter: "Petrol motorcycle / scooter",
  electric_vehicle: "Electric vehicle",
  bus: "Municipal bus",
  metro_train: "Metro / suburban train",
  bicycle: "Bicycle",
  walk: "Walking",
  work_from_home: "Work from home",
};

const MEMBER_ADVICE: Record<
  string,
  { category: string; sensitive: boolean; action: string }
> = {
  children: {
    category: "Children",
    sensitive: true,
    action:
      "Keep outdoor play for the cleaner hours of the day and switch to active indoor games in a room with filtered air when readings are high.",
  },
  elderly: {
    category: "Older adults",
    sensitive: true,
    action:
      "Limit time outdoors when readings are high, wear a well-fitted N95 respirator if you must go out, and keep regular medicines within reach.",
  },
  asthma_respiratory: {
    category: "People with asthma or lung conditions",
    sensitive: true,
    action:
      "Follow your doctor's action plan, keep reliever medication accessible, and avoid exertion outdoors on high-pollution days.",
  },
  heart_condition: {
    category: "People with heart conditions",
    sensitive: true,
    action:
      "Avoid strenuous outdoor activity when readings are high and speak to your doctor about warning symptoms to watch for.",
  },
  pregnancy: {
    category: "Pregnant women",
    sensitive: true,
    action:
      "Reduce time outdoors on high-pollution days, use a well-fitted N95 respirator if you must go out, and talk to your doctor about any concerns.",
  },
  healthy_adult: {
    category: "Healthy adults",
    sensitive: false,
    action:
      "Move intense exercise indoors or to the cleaner hours of the day when readings are high.",
  },
};

function bandRank(band: string): number {
  const index = BANDS.findIndex((name) => name === band);
  return index === -1 ? 3 : index;
}

function buildMemberRisks(band: string, members: readonly string[]) {
  const rank = bandRank(band);
  const known = members.filter((member) => member in MEMBER_ADVICE);
  const selected = known.length > 0 ? known : ["healthy_adult"];

  return selected.map((member) => {
    const advice = MEMBER_ADVICE[member];
    const riskLevel = (advice.sensitive ? SENSITIVE_RISK : GENERAL_RISK)[rank];
    return { category: advice.category, riskLevel, action: advice.action };
  });
}

/**
 * Deterministic plan used when Gemini is unavailable or unconfigured.
 * Works offline, uses no invented numbers, and marks itself as a fallback.
 */
export function generateDeterministicPlanFallback(
  city: string,
  band: string,
  members: readonly string[],
  commuteMode: CommuteMode = "car_petrol_diesel",
  commuteDistanceKm: number = 0,
): PersonalizedPlan {
  const safeKm =
    Number.isFinite(commuteDistanceKm) && commuteDistanceKm > 0
      ? commuteDistanceKm
      : 0;
  const impact = calculateCommuteSwap(commuteMode, safeKm);
  const hasSavings = impact.monthlyCo2SavingsKg > 0;
  const currentLabel = COMMUTE_LABELS[commuteMode] ?? "Current commute";
  const suggestedLabel =
    COMMUTE_LABELS[impact.suggestedAlternative] ??
    "Metro, bus or a shared ride";

  return PersonalizedPlanSchema.parse({
    headline: `Winter Smog Defence Plan for ${city} (${band})`,
    todayRiskSummary: `Air quality in ${city} is currently in the ${band} band. Keep windows sealed when outdoor air is worst, use air filtration indoors, and cut avoidable emissions at home.`,
    memberRisks: buildMemberRisks(band, members),
    lowEmissionRoutine: {
      morning: [
        "Keep street-facing windows and doors closed while outdoor air is at its worst.",
        "Switch on the kitchen exhaust or chimney before lighting the stove so cooking smoke leaves the home.",
        "Check school smog advisories and pack an N95 respirator for children if outdoor travel is unavoidable.",
      ],
      commute: [
        "Where you can, choose metro, bus or a shared ride instead of driving alone.",
        "If you drive, use recirculation mode with a clean cabin filter and avoid idling.",
        "Avoid walking or waiting beside heavy traffic during peak hours.",
      ],
      evening: [
        "Run a purifier or DIY filter fan in the bedroom for an hour or so before sleep, with the door and windows shut.",
        "Wipe floors and surfaces with a damp cloth instead of dry sweeping, which lifts dust back into the air.",
        "Avoid incense sticks, mosquito coils and scented candles indoors.",
      ],
    },
    indoorAirHacks: [
      {
        title: "Choose when to air the house",
        description:
          "Outdoor air is often at its worst in the early morning and late evening in winter. Open windows briefly during the cleanest hours shown in the forecast, and keep them shut the rest of the time.",
        category: "Ventilation",
        costEstimate: "Free",
      },
      {
        title: "Corsi-Rosenthal box (DIY filter fan)",
        description:
          "Tape a MERV 13 or HEPA-grade filter to the intake side of a standard box fan. Home-made filter fans can remove a large share of fine particles from a room at a fraction of the cost of a commercial purifier.",
        category: "Purification",
        costEstimate: "About ₹1,200 to ₹1,800 (estimate)",
      },
      {
        title: "Plants are not air purifiers",
        description:
          "Indoor plants are pleasant, but they do not filter fine particles (PM2.5 or PM10) in any meaningful way. Do not rely on them in place of filtration or source control.",
        category: "Habits",
        costEstimate: "Not applicable",
      },
      {
        title: "Cook with less smoke",
        description:
          "Use the exhaust fan whenever you cook, cover pans while frying, and avoid open-flame roasting without ventilation.",
        category: "Source Reduction",
        costEstimate: "Free",
      },
    ],
    sustainableCommuteSwap: {
      currentMode: currentLabel,
      suggestedMode: suggestedLabel,
      monthlyCo2SavedKg: impact.monthlyCo2SavingsKg,
      explanation: hasSavings
        ? `Switching a ${safeKm} km one-way trip (${safeKm * 2} km round trip) from ${currentLabel} to ${suggestedLabel} saves an estimated ${impact.monthlyCo2SavingsKg} kg CO2/month (~${impact.treesEquivalentAnnual} trees/year equivalent).`
        : "Your current commute already produces minimal or zero tailpipe emissions, or no commute distance was entered.",
    },
    whyThisMatters:
      "In winter, cold air near the ground can trap vehicle exhaust, construction dust and smoke close to where people live. Cutting your own emissions helps the whole neighbourhood, and cleaner indoor air protects developing and sensitive lungs.",
    isAiGenerated: false,
    fallbackUsed: true,
    generationNotice:
      "Built-in baseline guidance based on the air quality band. AI personalization was unavailable.",
  });
}