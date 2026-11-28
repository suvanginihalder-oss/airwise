const MAX_STATION_AGE_MS = 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8000;

interface SensorParameter {
  id?: number;
  name?: string;
  units?: string;
}

interface OpenAQLocation {
  id: number;
  name: string;
  datetimeLast?: { utc?: string } | null;
  sensors?: Array<{
    id: number;
    parameter?: SensorParameter;
  }>;
}

interface OpenAQLocationsResponse {
  results?: OpenAQLocation[];
}

interface OpenAQLatestItem {
  sensorsId: number;
  value: number;
  datetime?: { utc?: string };
}

interface OpenAQLatestResponse {
  results?: OpenAQLatestItem[];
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

type OptionalPollutantField =
  | "pm10"
  | "nitrogen_dioxide"
  | "sulphur_dioxide"
  | "ozone"
  | "carbon_monoxide";

const POLLUTANT_FIELD_MAP: Record<string, OptionalPollutantField> = {
  pm10: "pm10",
  no2: "nitrogen_dioxide",
  so2: "sulphur_dioxide",
  o3: "ozone",
  co: "carbon_monoxide",
};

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

function hasPm10Sensor(station: OpenAQLocation): boolean {
  return Boolean(
    station.sensors?.some(
      (s) => s.parameter?.name?.toLowerCase() === "pm10" || s.parameter?.id === 1,
    ),
  );
}

function compareStations(a: OpenAQLocation, b: OpenAQLocation): number {
  const pm10Diff = Number(hasPm10Sensor(b)) - Number(hasPm10Sensor(a));
  if (pm10Diff !== 0) return pm10Diff;
  return parseUtcMs(b.datetimeLast?.utc) - parseUtcMs(a.datetimeLast?.utc);
}

function extractStationReading(
  station: OpenAQLocation,
  items: OpenAQLatestItem[],
): OpenAQStationReading | null {
  const sensorMap = new Map(
    (station.sensors ?? []).map((s) => [s.id, s.parameter]),
  );

  let pm25: number | undefined;
  let latestTimestamp: string | undefined;
  const extras: Partial<Record<OptionalPollutantField, number>> = {};

  for (const item of items) {
    if (!Number.isFinite(item.value) || item.value < 0) continue;
    if (
      item.datetime?.utc &&
      !isRecentUtc(item.datetime.utc, MAX_STATION_AGE_MS)
    ) {
      continue;
    }

    const param = sensorMap.get(item.sensorsId);
    if (!isMicrogramsPerCubicMeter(param?.units)) continue;

    const rawName = param?.name?.toLowerCase().replace(/\./g, "") ?? "";
    if (rawName === "pm25" || param?.id === 2) {
      pm25 = round1(item.value);
      latestTimestamp = item.datetime?.utc || latestTimestamp;
      continue;
    }

    const field =
      param?.id === 1 ? "pm10" : POLLUTANT_FIELD_MAP[rawName];
    if (field) {
      extras[field] = round1(item.value);
    }
  }

  if (pm25 == null) return null;

  return {
    stationName: station.name,
    timestamp:
      latestTimestamp || station.datetimeLast?.utc || new Date().toISOString(),
    pm2_5: pm25,
    ...extras,
  };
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
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!locRes.ok) {
    console.warn(`OpenAQ locations error: ${locRes.status}`);
    return { reading: null, status: `openaq-loc-http-${locRes.status}` };
  }

  const locJson = (await locRes.json()) as OpenAQLocationsResponse;
  const freshStations = (locJson.results ?? [])
    .filter((loc) => isRecentUtc(loc.datetimeLast?.utc, MAX_STATION_AGE_MS))
    .sort(compareStations);

  if (freshStations.length === 0) {
    return { reading: null, status: "openaq-no-fresh-stations" };
  }

  for (const station of freshStations.slice(0, 5)) {
    const latestRes = await fetch(
      `https://api.openaq.org/v3/locations/${station.id}/latest`,
      { headers, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) },
    );
    if (!latestRes.ok) continue;

    const latestJson = (await latestRes.json()) as OpenAQLatestResponse;
    const reading = extractStationReading(station, latestJson.results ?? []);
    if (reading) {
      return { reading, status: `openaq:${station.name}` };
    }
  }

  return { reading: null, status: "openaq-no-valid-latest" };
}