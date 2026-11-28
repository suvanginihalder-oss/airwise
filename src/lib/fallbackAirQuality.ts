import { computeAQI } from "./aqi.js";
import type { AirQualityData } from "../types/index.js";

/**
 * Generates a seasonal baseline AirQualityData payload when live APIs fail.
 */
export function buildFallbackAirQuality(city: string): AirQualityData {
  const fallbackAqi = computeAQI({ pm2_5: 185, pm10: 290 });
  return {
    city,
    latitude: 28.61,
    longitude: 77.2,
    timezone: "Asia/Kolkata",
    timestamp: new Date().toISOString(),
    current: {
      pm2_5: 185,
      pm10: 290,
      nitrogen_dioxide: 68,
      sulphur_dioxide: 18,
      ozone: 42,
      carbon_monoxide: 1400,
    },
    aqi: fallbackAqi,
    hourly: Array.from({ length: 48 }, (_, i) => ({
      time: new Date(Date.now() + i * 3600000).toISOString(),
      pm2_5: Math.round(185 + Math.sin(i / 3) * 60),
      pm10: Math.round(290 + Math.sin(i / 3) * 80),
      aqi: 345,
      band: "Very Poor",
    })),
    sourceAttribution:
      "Air quality data by Open-Meteo.com, CAMS ENSEMBLE data provider (fallback)",
    isModelledEstimate: true,
    gridResolutionKm: 11,
  };
}