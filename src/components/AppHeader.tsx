import React from "react";
import {
  Wind,
  Search,
  MessageSquare,
  SlidersHorizontal,
} from "lucide-react";

interface AppHeaderProps {
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  onCitySubmit: (city: string) => void;
  loadingAq: boolean;
  onOpenProfile: () => void;
  onOpenChat: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  searchInput,
  onSearchInputChange,
  onCitySubmit,
  loadingAq,
  onOpenProfile,
  onOpenChat,
}) => {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-sm flex-shrink-0">
            <Wind className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-black text-xl tracking-tight text-slate-900">
                Air<span className="text-emerald-600">Wise</span>
              </span>
              <span className="hidden sm:inline bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                National Coverage
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-none hidden sm:block">
              Personalized Winter Smog Defence
            </p>
          </div>
        </div>

        <div className="flex-1 max-w-sm hidden md:flex items-center gap-2">
          <div className="relative w-full">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-2.5"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => onSearchInputChange(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && onCitySubmit(searchInput)}
              placeholder="Search any Indian city/state..."
              className="w-full bg-slate-100 border border-slate-200 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              aria-label="Search city air quality"
            />
          </div>
          <button
            type="button"
            onClick={() => onCitySubmit(searchInput)}
            disabled={loadingAq}
            className="px-3 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors flex-shrink-0 focus-visible:ring-2 focus-visible:ring-emerald-500 focus:outline-none"
          >
            {loadingAq ? "Loading..." : "Go"}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenProfile}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-2xs transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 focus:outline-none"
            aria-label="Customize household profile"
          >
            <SlidersHorizontal
              className="w-4 h-4 text-emerald-600"
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Profile</span>
          </button>

          <button
            type="button"
            onClick={onOpenChat}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold shadow-xs transition-colors focus-visible:ring-2 focus-visible:ring-emerald-400 focus:outline-none"
            aria-label="Open AI chat assistant drawer"
          >
            <MessageSquare className="w-4 h-4" aria-hidden="true" />
            <span>Ask AI</span>
          </button>
        </div>
      </div>
    </header>
  );
};