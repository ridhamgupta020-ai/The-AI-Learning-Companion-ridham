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
  onStartNewRun?: () => void;
  isStartingNewRun?: boolean;
}

function getLabelPresentation(label: UnderstandingLabel) {
  switch (label) {
    case 'Demonstrated Understanding':
      return {
        colorClass: 'text-[#065F46]',
        borderClass: 'border-[#10A37F]/35 bg-[#ECFDF5]',
        Icon: CheckCircle2,
        caption: 'Solved accurately before receiving any hints',
      };
    case 'Developing':
      return {
        colorClass: 'text-[#3730A3]',
        borderClass: 'border-[#4F46E5]/30 bg-[#EEF2FF]',
        Icon: Sparkles,
        caption: 'Solved accurately after receiving progressive hint guidance',
      };
    case 'Getting Started':
      return {
        colorClass: 'text-[#92400E]',
        borderClass: 'border-[#F59E0B]/40 bg-[#FFFBEB]',
        Icon: Award,
        caption: 'Reviewed the worked reference trace to build foundational clarity',
      };
  }
}

export function UnderstandingSummaryCard({
  summary,
  solution,
  onStartNewRun,
  isStartingNewRun = false,
}: UnderstandingSummaryCardProps) {
  const presentation = getLabelPresentation(summary.label);
  const LabelIcon = presentation.Icon;

  return (
    <section
      id="understanding-summary"
      aria-label="Understanding Summary"
      className="rounded-xl bg-[#F7F7F8] border border-[#E5E7EB] p-4 sm:p-5 space-y-4"
    >
      {summary.isFallback && (
        <div className="rounded-lg bg-[#FFFBEB] border border-[#F59E0B]/40 px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#92400E]">
          <AlertTriangle
            className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]"
            aria-hidden="true"
          />
          <span>
            {summary.fallbackNotice ||
              'Fallback mode: Rule-based evaluation was used while the Gemini AI service was unavailable.'}
          </span>
        </div>
      )}

      {/* Header + Understanding Label */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-[#6E6E80]">
            Understanding Summary · Session Assessment
          </div>
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border ${presentation.borderClass}`}
          >
            <LabelIcon
              className={`w-4 h-4 shrink-0 ${presentation.colorClass}`}
              aria-hidden="true"
            />
            <span className={`text-sm sm:text-base font-semibold ${presentation.colorClass}`}>
              {summary.label}
            </span>
          </div>
          <p className="text-xs text-[#6E6E80]">{presentation.caption}</p>
        </div>

        {onStartNewRun && (
          <button
            type="button"
            onClick={onStartNewRun}
            disabled={isStartingNewRun}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#202123] hover:bg-[#343541] text-white font-medium text-xs sm:text-sm transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 min-h-[38px]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isStartingNewRun ? 'Starting...' : 'New 3-Turn Run'}</span>
          </button>
        )}
      </div>

      {/* Evidence, Gap, Next Step */}
      <div className="grid grid-cols-1 gap-3 pt-2 border-t border-[#E5E7EB]">
        <div>
          <h4 className="text-xs font-semibold text-[#202123] mb-1">
            Evidence-Based Explanation
          </h4>
          <p className="text-xs sm:text-sm text-[#374151] leading-relaxed">
            {summary.evidenceExplanation}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#E5E7EB]">
          <div>
            <h4 className="text-xs font-semibold text-[#202123] mb-1">
              Observed Learning Gap
            </h4>
            <p className="text-xs sm:text-sm text-[#565869] leading-relaxed">
              {summary.observedGap}
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#202123] mb-1 inline-flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-[#10A37F]" aria-hidden="true" />
              <span>Recommended Next Step</span>
            </h4>
            <p className="text-xs sm:text-sm text-[#374151] leading-relaxed">
              {summary.nextStep}
            </p>
          </div>
        </div>
      </div>

      {/* Complete Reference Trace when Revealed */}
      {solution && (
        <div
          id="reference-trace"
          className="pt-3 border-t border-[#E5E7EB] space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-semibold text-[#202123]">
              Complete Reference Trace
            </h4>
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono tabular-nums text-[#565869]">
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

          <div className="overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead className="bg-[#F7F7F8]">
                <tr className="border-b border-[#E5E7EB] text-[#565869]">
                  <th className="py-2 px-3 font-medium">Iteration</th>
                  <th className="py-2 px-3 font-medium">low</th>
                  <th className="py-2 px-3 font-medium">high</th>
                  <th className="py-2 px-3 font-medium">mid</th>
                  <th className="py-2 px-3 font-medium">array[mid]</th>
                  <th className="py-2 px-3 font-medium">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] font-mono tabular-nums">
                {solution.iterations.map((step) => (
                  <tr key={step.iteration} className="text-[#202123]">
                    <td className="py-2 px-3 font-sans font-medium">
                      Iteration {step.iteration}
                    </td>
                    <td className="py-2 px-3">{step.low}</td>
                    <td className="py-2 px-3">{step.high}</td>
                    <td className="py-2 px-3 text-[#4F46E5] font-semibold">
                      {step.mid}
                    </td>
                    <td className="py-2 px-3">{step.midValue}</td>
                    <td className="py-2 px-3 font-sans text-[#565869]">
                      {step.comparison}{' '}
                      <span
                        className={
                          step.found
                            ? 'text-[#059669] font-medium'
                            : 'text-[#202123] font-medium'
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
