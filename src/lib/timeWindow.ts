import type { HourlyForecastItem, TimeWindows } from "../types/index.js";

const WINDOW_SIZE = 3;

const DEFAULT_TIME_WINDOWS: TimeWindows = {
  bestOutdoorWindow: {
    start: "13:00",
    end: "15:00",
    avgAqi: 150,
    avgPm25: 65,
    explanation:
      "Afternoon sun creates surface mixing, dispersing the ground-level inversion layer.",
  },
  bestVentilationWindow: {
    start: "13:00",
    end: "15:00",
    avgPm25: 65,
    explanation:
      "Brief window cracking during the lowest ambient PM2.5 period clears indoor CO2.",
  },
  worstWindow: {
    start: "06:00",
    end: "09:00",
    peakPm25: 320,
    explanation:
      "Morning thermal inversion traps heavy vehicle exhaust and particulate plumes.",
  },
};

function formatWindowHour(isoTime: string): string {
  return new Date(isoTime).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function findWindowByAverage(
  slice: HourlyForecastItem[],
  mode: "min" | "max",
): { items: HourlyForecastItem[]; avgPm25: number } {
  let bestAvg = mode === "min" ? Infinity : -1;
  let bestIdx = 0;

  for (let i = 0; i <= slice.length - WINDOW_SIZE; i++) {
    const windowItems = slice.slice(i, i + WINDOW_SIZE);
    const avg =
      windowItems.reduce((sum, item) => sum + item.pm2_5, 0) / WINDOW_SIZE;

    const isBetter = mode === "min" ? avg < bestAvg : avg > bestAvg;
    if (isBetter) {
      bestAvg = avg;
      bestIdx = i;
    }
  }

  return {
    items: slice.slice(bestIdx, bestIdx + WINDOW_SIZE),
    avgPm25: bestAvg,
  };
}

/**
 * Analyzes the 48-hour forecast to find optimal and dangerous windows.
 * In severe winter smog, diurnal temperature inversions usually trap peak pollution
 * during late night and early morning (4 AM - 8 AM), while solar heating and surface winds
 * create the lowest particulate concentration during afternoon hours (12 PM - 3 PM).
 */
export function analyzeTimeWindows(hourly: HourlyForecastItem[]): TimeWindows {
  if (!hourly || hourly.length < WINDOW_SIZE) {
    return DEFAULT_TIME_WINDOWS;
  }

  const windowSlice = hourly.slice(0, 24);
  const { items: bestItems, avgPm25: minAvgPm25 } = findWindowByAverage(
    windowSlice,
    "min",
  );
  const { items: worstItems } = findWindowByAverage(windowSlice, "max");

  const bestStart = formatWindowHour(bestItems[0].time);
  const bestEnd = formatWindowHour(bestItems[bestItems.length - 1].time);
  const avgAqi = Math.round(
    bestItems.reduce((sum, item) => sum + item.aqi, 0) / WINDOW_SIZE,
  );
  const roundedMinPm25 = Math.round(minAvgPm25);

  const worstStart = formatWindowHour(worstItems[0].time);
  const worstEnd = formatWindowHour(worstItems[worstItems.length - 1].time);
  const peakPm25 = Math.round(Math.max(...worstItems.map((it) => it.pm2_5)));

  return {
    bestOutdoorWindow: {
      start: bestStart,
      end: bestEnd,
      avgAqi,
      avgPm25: roundedMinPm25,
      explanation: `Lowest forecast PM2.5 levels (~${roundedMinPm25} µg/m³) occur around ${bestStart} - ${bestEnd} as boundary layer mixing peaks.`,
    },
    bestVentilationWindow: {
      start: bestStart,
      end: bestEnd,
      avgPm25: roundedMinPm25,
      explanation: `If ventilating to flush CO2, crack windows only between ${bestStart} and ${bestEnd} for 15–20 minutes with high purifier airflow.`,
    },
    worstWindow: {
      start: worstStart,
      end: worstEnd,
      peakPm25,
      explanation: `Peak smog concentration (~${peakPm25} µg/m³) expected around ${worstStart} - ${worstEnd}. Strictly keep windows sealed and avoid outdoor exertion.`,
    },
  };
}