import React, { useMemo } from "react";
import { MapPin } from "lucide-react";
import { POPULAR_INDIAN_CITIES } from "../lib/cityIndex.js";

const REGIONS = [
  "All",
  "Delhi NCR",
  "Uttar Pradesh",
  "Maharashtra",
  "Karnataka",
  "West Bengal",
  "Punjab / Haryana",
  "Gujarat",
  "South India",
];

const SOUTH_STATES = new Set([
  "Karnataka",
  "Telangana",
  "Tamil Nadu",
  "Kerala",
  "Andhra Pradesh",
]);

interface RegionFilterCardProps {
  selectedRegion: string;
  onSelectRegion: (region: string) => void;
  activeCity: string;
  onSelectCity: (city: string) => void;
}

export const RegionFilterCard: React.FC<RegionFilterCardProps> = ({
  selectedRegion,
  onSelectRegion,
  activeCity,
  onSelectCity,
}) => {
  const filteredCities = useMemo(() => {
    if (selectedRegion === "All") return POPULAR_INDIAN_CITIES;
    if (selectedRegion === "South India") {
      return POPULAR_INDIAN_CITIES.filter((c) => SOUTH_STATES.has(c.state));
    }
    return POPULAR_INDIAN_CITIES.filter((c) => c.state.includes(selectedRegion));
  }, [selectedRegion]);

  return (
    <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs mb-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wide">
          <MapPin className="w-4 h-4 text-emerald-600" aria-hidden="true" />
          <span>Explore Across Indian States &amp; Smog Belts:</span>
        </div>
        <span className="text-[11px] text-slate-500 font-medium">
          Click any city for instant live AQI
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5 pb-2 border-b border-slate-100">
        {REGIONS.map((reg) => (
          <button
            key={reg}
            type="button"
            onClick={() => onSelectRegion(reg)}
            className={`text-xs px-2.5 py-1 rounded-lg transition-colors font-medium focus-visible:ring-2 focus-visible:ring-emerald-500 focus:outline-none ${
              selectedRegion === reg
                ? "bg-slate-900 text-white font-bold"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {reg}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 mt-3 max-h-24 overflow-y-auto">
        {filteredCities.map((item) => {
          const isSelected =
            item.city.toLowerCase() === activeCity.toLowerCase();
          return (
            <button
              key={item.city}
              type="button"
              onClick={() => onSelectCity(item.city)}
              className={`px-3 py-1.5 rounded-xl border text-xs transition-all flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-emerald-500 focus:outline-none ${
                isSelected
                  ? "bg-emerald-600 border-emerald-600 text-white font-bold shadow-xs"
                  : "bg-slate-50 border-slate-200 hover:border-emerald-300 text-slate-700 hover:bg-white"
              }`}
            >
              <span>{item.city}</span>
              <span
                className={`text-[10px] ${
                  isSelected ? "text-emerald-100" : "text-slate-500"
                }`}
              >
                ({item.state})
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};