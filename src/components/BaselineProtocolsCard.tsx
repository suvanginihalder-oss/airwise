import React from "react";
import { CheckCircle2 } from "lucide-react";
import type { AQIBand, BaselineAdvice } from "../types/index.js";

interface BaselineProtocolsCardProps {
  band: AQIBand;
  advice: BaselineAdvice;
  onViewPlan: () => void;
}

export const BaselineProtocolsCard: React.FC<BaselineProtocolsCardProps> = ({
  band,
  advice,
  onViewPlan,
}) => {
  return (
    <section
      aria-labelledby="baseline-heading"
      className="mt-6 p-6 rounded-2xl bg-white border border-slate-200 shadow-sm"
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4">
        <h3
          id="baseline-heading"
          className="text-base font-bold text-slate-800 flex items-center gap-2"
        >
          <CheckCircle2
            className="w-5 h-5 text-emerald-600"
            aria-hidden="true"
          />
          CPCB Baseline Safety Protocols for {band} Band
        </h3>
        <span className="text-[11px] text-slate-500 font-mono">
          Deterministic Engine • Zero AI Hallucination
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed text-slate-700">
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <strong className="block text-slate-900 font-semibold mb-1">
            Mask Recommendation:
          </strong>
          {advice.maskRecommendation}
        </div>
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <strong className="block text-slate-900 font-semibold mb-1">
            School &amp; Outdoor Policy:
          </strong>
          {advice.schoolOutdoorPolicy}
        </div>
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <strong className="block text-slate-900 font-semibold mb-1">
            Ventilation &amp; Windows:
          </strong>
          {advice.ventilationGuidance}
        </div>
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <strong className="block text-slate-900 font-semibold mb-1">
            Air Purifier Strategy:
          </strong>
          {advice.purifierGuidance}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
        <span>{advice.disclaimer}</span>
        <button
          type="button"
          onClick={onViewPlan}
          className="font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 focus-visible:ring-2 focus-visible:ring-emerald-500 focus:outline-none rounded"
        >
          View Personalized Routine →
        </button>
      </div>
    </section>
  );
};
