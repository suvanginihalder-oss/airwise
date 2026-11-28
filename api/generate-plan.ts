import { createHash } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  callGeminiJson,
  generateDeterministicPlanFallback,
} from "../src/lib/ai/geminiAdapter.js";
import {
  buildPlanPrompts,
  PLAN_JSON_EXAMPLE,
  type AirReading,
} from "../src/lib/ai/planPrompt.js";
import { calculateCommuteSwap } from "../src/lib/emissions.js";
import { checkRateLimit, getCached, setCached } from "../src/lib/rateLimit.js";
import { getClientIp } from "../src/lib/clientIp.js";
import {
  HouseholdProfileSchema,
  PersonalizedPlanSchema,
} from "../src/types/index.js";
import type { HouseholdProfile, PersonalizedPlan } from "../src/types/index.js";

const CACHE_TTL_MS = 30 * 60 * 1000;

function readReading(body: Record<string, unknown>): AirReading {
  const { aqi, band, pm25 } = body;
  const known =
    typeof aqi === "number" &&
    Number.isFinite(aqi) &&
    aqi >= 0 &&
    aqi <= 500 &&
    typeof band === "string" &&
    band.length > 0 &&
    band.length <= 20 &&
    typeof pm25 === "number" &&
    Number.isFinite(pm25) &&
    pm25 >= 0 &&
    pm25 <= 2000;

  if (!known) {
    return { known: false, aqi: 250, band: "Poor", pm25: 120 };
  }
  return { known: true, aqi, band, pm25 };
}

function buildCacheKey(profile: HouseholdProfile, reading: AirReading): string {
  const fingerprint = JSON.stringify({
    profile,
    known: reading.known,
    band: reading.band,
    aqiStep: Math.round(reading.aqi / 25),
  });
  return `plan_${createHash("sha256").update(fingerprint).digest("hex")}`;
}

function sendFallback(
  res: VercelResponse,
  profile: HouseholdProfile,
  reading: AirReading,
  reason: string,
) {
  const fallback = generateDeterministicPlanFallback(
    profile.city,
    reading.band,
    profile.members,
    profile.commuteMode,
    profile.commuteDistanceKm,
  );
  res.setHeader("X-AirWise-Source", "fallback");
  res.setHeader("X-AirWise-Fallback-Reason", reason);
  return res.status(200).json(fallback);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader(
    "Access-Control-Expose-Headers",
    "X-AirWise-Source, X-AirWise-Fallback-Reason",
  );

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { allowed } = checkRateLimit(getClientIp(req), 10, 60000);
  if (!allowed) {
    return res.status(429).json({
      error: "Plan generation rate limit reached. Please wait 60 seconds.",
    });
  }

  let profile: HouseholdProfile;
  let reading: AirReading;

  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    profile = HouseholdProfileSchema.parse(body.profile);
    reading = readReading(body);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Invalid request payload";
    return res.status(400).json({ error: msg });
  }

  const cacheKey = buildCacheKey(profile, reading);
  const cached = getCached<PersonalizedPlan>(cacheKey);
  if (cached) {
    res.setHeader("X-AirWise-Source", "live-ai");
    return res.status(200).json(cached);
  }

  if (!process.env.GEMINI_API_KEY) {
    return sendFallback(res, profile, reading, "no_api_key");
  }

  const { systemPrompt, userPrompt } = buildPlanPrompts(profile, reading);

  try {
    const { data } = await callGeminiJson<PersonalizedPlan>(
      systemPrompt,
      userPrompt,
      PersonalizedPlanSchema,
      PLAN_JSON_EXAMPLE,
    );

    const routine = data.lowEmissionRoutine;
    const routineSteps =
      routine.morning.length + routine.commute.length + routine.evening.length;
    if (routineSteps === 0 || data.indoorAirHacks.length === 0) {
      throw new Error("AI plan was empty or did not match the expected shape");
    }

    const commuteImpact = calculateCommuteSwap(
      profile.commuteMode,
      profile.commuteDistanceKm,
    );
    data.sustainableCommuteSwap = {
      ...data.sustainableCommuteSwap,
      monthlyCo2SavedKg: commuteImpact.monthlyCo2SavingsKg,
    };

    setCached(cacheKey, data, CACHE_TTL_MS);
    res.setHeader("X-AirWise-Source", "live-ai");
    return res.status(200).json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(
      `Gemini plan generation failed; delivering deterministic fallback: ${message.slice(0, 300)}`,
    );
    return sendFallback(res, profile, reading, "ai_error");
  }
}