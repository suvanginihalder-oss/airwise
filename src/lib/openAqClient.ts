const MAX_STATION_AGE_MS = 24 * 60 * 60 * 1000;

interface OpenAQLocation {
  id: number;
  name: string;
  datetimeLast?: { utc?: string } | null;
  sensors?: Array<{
    id: number;
    parameter?: {
      id?: number;
      name?: string;
      units?: string;
    };
  }>;
}

interface OpenAQLocationsResponse {
  results?: OpenAQLocation[];
}

interface OpenAQLatestResponse {
  results?: Array<{
    sensorsId: number;
    value: number;
    datetime?: { utc?: string };
  }>;
}

export interface OpenAQStationReading {
  stationName: string;
  timestamp: string;
  pm2_5: number;
  pm10?: number;
  nitrogen_dioxide?: number;
  sulphur_dioxide?: number;
  ozone?: number;
  carbon_monoxide?: number;
}

export function round1(value: number | null | undefined): number {
  return value == null ? 0 : Math.round(value * 10) / 10;
}

function parseUtcMs(utcString: string | undefined): number {
  if (!utcString) return 0;
  const parsed = Date.parse(utcString);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function isRecentUtc(
  utcString: string | undefined,
  maxAgeMs: number = MAX_STATION_AGE_MS,
): boolean {
  const ms = parseUtcMs(utcString);
  return ms > 0 && Date.now() - ms <= maxAgeMs;
}

export function isMicrogramsPerCubicMeter(units: string | undefined): boolean {
  if (!units) return true;
  const normalized = units.toLowerCase().replace(/\s+/g, "");
  return (
    normalized.includes("ug/m3") ||
    normalized.includes("µg/m³") ||
    normalized.includes("μg/m³")
  );
}

export async function fetchOpenAQCurrent(
  latitude: number,
  longitude: number,
): Promise<{ reading: OpenAQStationReading | null; status: string }> {
  const apiKey = process.env.OPENAQ_API_KEY?.trim();
  if (!apiKey) return { reading: null, status: "openaq-no-key" };

  const headers = { "X-API-Key": apiKey };
  const locUrl = `https://api.openaq.org/v3/locations?coordinates=${latitude},${longitude}&radius=25000&parameters_id=2&limit=100`;

  const locRes = await fetch(locUrl, {
    headers,
    signal: AbortSignal.timeout(8000),
  });
  if (!locRes.ok) {
    console.warn(`OpenAQ locations error: ${locRes.status}`);
    return { reading: null, status: `openaq-loc-http-${locRes.status}` };
  }

  const locJson = (await locRes.json()) as OpenAQLocationsResponse;
  const freshStations = (locJson.results ?? []).filter((loc) =>
    isRecentUtc(loc.datetimeLast?.utc, MAX_STATION_AGE_MS),
  );
  if (freshStations.length === 0) {
    return { reading: null, status: "openaq-no-fresh-stations" };
  }

  freshStations.sort((a, b) => {
    const aHasPm10 = a.sensors?.some(
      (s) => s.parameter?.name?.toLowerCase() === "pm10" || s.parameter?.id === 1,
    )
      ? 1
      : 0;
    const bHasPm10 = b.sensors?.some(
      (s) => s.parameter?.name?.toLowerCase() === "pm10" || s.parameter?.id === 1,
    )
      ? 1
      : 0;
    if (bHasPm10 !== aHasPm10) return bHasPm10 - aHasPm10;
    return parseUtcMs(b.datetimeLast?.utc) - parseUtcMs(a.datetimeLast?.utc);
  });

  for (const station of freshStations.slice(0, 5)) {
    const sensorMap = new Map(
      (station.sensors ?? []).map((s) => [s.id, s.parameter]),
    );

    const latestRes = await fetch(
      `https://api.openaq.org/v3/locations/${station.id}/latest`,
      { headers, signal: AbortSignal.timeout(8000) },
    );
    if (!latestRes.ok) continue;

    const latestJson = (await latestRes.json()) as OpenAQLatestResponse;
    let pm25: number | undefined;
    let pm10: number | undefined;
    let no2: number | undefined;
    let so2: number | undefined;
    let o3: number | undefined;
    let co: number | undefined;
    let latestTimestamp: string | undefined;

    for (const item of latestJson.results ?? []) {
      if (!Number.isFinite(item.value) || item.value < 0) continue;
      if (
        item.datetime?.utc &&
        !isRecentUtc(item.datetime.utc, MAX_STATION_AGE_MS)
      ) {
        continue;
      }

      const param = sensorMap.get(item.sensorsId);
      const rawName = param?.name?.toLowerCase().replace(/\./g, "");
      const paramId = param?.id;
      if (!isMicrogramsPerCubicMeter(param?.units)) continue;

      if (rawName === "pm25" || paramId === 2) {
        pm25 = round1(item.value);
        latestTimestamp = item.datetime?.utc || latestTimestamp;
      } else if (rawName === "pm10" || paramId === 1) {
        pm10 = round1(item.value);
      } else if (rawName === "no2") {
        no2 = round1(item.value);
      } else if (rawName === "so2") {
        so2 = round1(item.value);
      } else if (rawName === "o3") {
        o3 = round1(item.value);
      } else if (rawName === "co") {
        co = round1(item.value);
      }
    }

    if (pm25 != null) {
      return {
        reading: {
          stationName: station.name,
          timestamp:
            latestTimestamp ||
            station.datetimeLast?.utc ||
            new Date().toISOString(),
          pm2_5: pm25,
          pm10,
          nitrogen_dioxide: no2,
          sulphur_dioxide: so2,
          ozone: o3,
          carbon_monoxide: co,
        },
        status: `openaq:${station.name}`,
      };
    }
  }

  return { reading: null, status: "openaq-no-valid-latest" };
}