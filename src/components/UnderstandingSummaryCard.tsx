import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Compass,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type {
  ReferenceSolution,
  UnderstandingLabel,
  UnderstandingSummary,
} from '../shared/binarySearchData';

interface UnderstandingSummaryCardProps {
  summary: UnderstandingSummary;
  solution: ReferenceSolution | null;
  onStartNewRun: () => void;
  isStartingNewRun: boolean;
}

function getLabelPresentation(label: UnderstandingLabel) {
  switch (label) {
    case 'Demonstrated Understanding':
      return {
        colorClass: 'text-[#34D399]',
        borderClass: 'border-[#34D399]/35 bg-[#34D399]/10',
        Icon: CheckCircle2,
        caption: 'Solved accurately before receiving any hints',
      };
    case 'Developing':
      return {
        colorClass: 'text-[#9B7BFF]',
        borderClass: 'border-[#9B7BFF]/40 bg-[#9B7BFF]/12',
        Icon: Sparkles,
        caption: 'Solved accurately after receiving progressive hint guidance',
      };
    case 'Getting Started':
      return {
        colorClass: 'text-[#FBBF24]',
        borderClass: 'border-[#FBBF24]/35 bg-[#FBBF24]/10',
        Icon: Award,
        caption: 'Reviewed the worked reference trace to build foundational clarity',
      };
  }
}

export function UnderstandingSummaryCard({
  summary,
  solution,
  onStartNewRun,
  isStartingNewRun,
}: UnderstandingSummaryCardProps) {
  const presentation = getLabelPresentation(summary.label);
  const LabelIcon = presentation.Icon;

  return (
    <section
      id="understanding-summary"
      aria-label="Understanding Summary"
      className="rounded-2xl bg-[#191427] border border-[#C4B5FD]/20 p-5 sm:p-6 shadow-[0_14px_36px_rgba(6,4,14,0.4)] space-y-5"
    >
      {/* Fallback Banner if Rule-Based Fallback Was Used */}
      {summary.isFallback && (
        <div className="rounded-xl bg-[#FBBF24]/10 border border-[#FBBF24]/35 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-[#FDE68A]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#FBBF24]" aria-hidden="true" />
          <span>
            {summary.fallbackNotice ||
              'Fallback mode: Rule-based evaluation was used while the Gemini AI service was unavailable.'}
          </span>
        </div>
      )}

      {/* Header + Understanding Label */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-[#B8ADD9]">
            Understanding Summary · Session Assessment
          </div>
          <div
            className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-xl border ${presentation.borderClass}`}
          >
            <LabelIcon
              className={`w-5 h-5 shrink-0 ${presentation.colorClass}`}
              aria-hidden="true"
            />
            <span className={`text-base sm:text-lg font-bold ${presentation.colorClass}`}>
              {summary.label}
            </span>
          </div>
          <p className="text-xs text-[#B8ADD9]">{presentation.caption}</p>
        </div>

        <button
          type="button"
          onClick={onStartNewRun}
          disabled={isStartingNewRun}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#9B7BFF] hover:bg-[#8A66FF] text-[#100D1C] font-semibold text-sm transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 min-h-[44px]"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>{isStartingNewRun ? 'Starting...' : 'Start New Run'}</span>
        </button>
      </div>

      {/* Evidence, Gap, Next Step */}
      <div className="grid grid-cols-1 gap-4 pt-2 border-t border-[#C4B5FD]/12">
        <div>
          <h4 className="text-xs font-semibold text-[#C4B5FD] mb-1">
            Evidence-Based Explanation
          </h4>
          <p className="text-sm text-[#F8F7FC] leading-relaxed">
            {summary.evidenceExplanation}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#C4B5FD]/10">
          <div>
            <h4 className="text-xs font-semibold text-[#C4B5FD] mb-1">
              Observed Learning Gap
            </h4>
            <p className="text-sm text-[#B8ADD9] leading-relaxed">
              {summary.observedGap}
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#C4B5FD] mb-1 inline-flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-[#9B7BFF]" aria-hidden="true" />
              <span>Recommended Next Step</span>
            </h4>
            <p className="text-sm text-[#F8F7FC] leading-relaxed">
              {summary.nextStep}
            </p>
          </div>
        </div>
      </div>

      {/* Complete Reference Trace when Revealed */}
      {solution && (
        <div
          id="reference-trace"
          className="pt-4 border-t border-[#C4B5FD]/15 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-[#F8F7FC]">
              Complete Reference Trace
            </h4>
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-[#C4B5FD]">
              <span>Final index: {solution.finalIndex}</span>
              <span aria-hidden="true">·</span>
              <span>
                Middle elements inspected: {solution.middleElementsInspected}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Search successful: {solution.searchSuccessful ? 'Yes' : 'No'}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#C4B5FD]/15 text-[#B8ADD9]">
                  <th className="py-2 pr-3 font-medium">Iteration</th>
                  <th className="py-2 px-3 font-medium">low</th>
                  <th className="py-2 px-3 font-medium">high</th>
                  <th className="py-2 px-3 font-medium">mid</th>
                  <th className="py-2 px-3 font-medium">array[mid]</th>
                  <th className="py-2 pl-3 font-medium">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C4B5FD]/10 font-mono tabular-nums">
                {solution.iterations.map((step) => (
                  <tr key={step.iteration} className="text-[#F8F7FC]">
                    <td className="py-2.5 pr-3 font-sans font-medium">
                      Iteration {step.iteration}
                    </td>
                    <td className="py-2.5 px-3">{step.low}</td>
                    <td className="py-2.5 px-3">{step.high}</td>
                    <td className="py-2.5 px-3 text-[#9B7BFF] font-semibold">
                      {step.mid}
                    </td>
                    <td className="py-2.5 px-3">{step.midValue}</td>
                    <td className="py-2.5 pl-3 font-sans text-[#B8ADD9]">
                      {step.comparison}{' '}
                      <span
                        className={
                          step.found ? 'text-[#34D399] font-medium' : 'text-[#C4B5FD]'
                        }
                      >
                        {step.boundaryUpdate}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
