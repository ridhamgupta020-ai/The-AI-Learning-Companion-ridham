import { CheckCircle2, FileText, Lightbulb } from 'lucide-react';
import type { ReferenceSolution } from '../shared/binarySearchData';

interface WrittenSolutionCardProps {
  solution: ReferenceSolution;
}

export function WrittenSolutionCard({ solution }: WrittenSolutionCardProps) {
  return (
    <section
      id="written-solution"
      aria-label="Written Solution"
      className="rounded-xl bg-[#F7F7F8] border border-[#E5E7EB] p-4 sm:p-5 space-y-5"
    >
      {/* Header + Complete Correct Answer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#565869]">
            <FileText className="w-3.5 h-3.5 text-[#10A37F]" aria-hidden="true" />
            <span>Complete Written Solution</span>
          </div>
          <h3 className="text-base sm:text-lg font-semibold text-[#202123]">
            Binary Search Answer &amp; Step-by-Step Trace
          </h3>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#ECFDF5] border border-[#10A37F]/35 shrink-0">
          <CheckCircle2
            className="w-4 h-4 text-[#10A37F]"
            aria-hidden="true"
          />
          <span className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-[#065F46]">
            Final Index: {solution.finalIndex}
          </span>
        </div>
      </div>

      {/* Answer Key Summary Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-lg bg-white border border-[#E5E7EB] p-3">
          <div className="text-[11px] text-[#6E6E80]">Target Value</div>
          <div className="font-mono tabular-nums text-sm sm:text-base font-semibold text-[#202123] mt-0.5">
            {solution.target}
          </div>
        </div>
        <div className="rounded-lg bg-white border border-[#10A37F]/35 p-3">
          <div className="text-[11px] text-[#6E6E80]">Final Index</div>
          <div className="font-mono tabular-nums text-sm sm:text-base font-semibold text-[#059669] mt-0.5">
            {solution.finalIndex}
          </div>
        </div>
        <div className="rounded-lg bg-white border border-[#E5E7EB] p-3">
          <div className="text-[11px] text-[#6E6E80]">Middle Inspections</div>
          <div className="font-mono tabular-nums text-sm sm:text-base font-semibold text-[#4F46E5] mt-0.5">
            {solution.middleElementsInspected}
          </div>
        </div>
        <div className="rounded-lg bg-white border border-[#E5E7EB] p-3">
          <div className="text-[11px] text-[#6E6E80]">Search Successful</div>
          <div className="font-mono text-sm sm:text-base font-semibold text-[#202123] mt-0.5">
            {solution.searchSuccessful ? 'Yes' : 'No'}
          </div>
        </div>
      </div>

      {/* Detailed Step-by-Step Explanation */}
      <div className="space-y-2.5">
        <h4 className="text-xs sm:text-sm font-semibold text-[#202123]">
          Step-by-Step Execution
        </h4>
        <div className="space-y-2">
          <div className="rounded-lg bg-white border border-[#E5E7EB] p-3.5 text-xs sm:text-sm text-[#565869]">
            <span className="font-semibold text-[#202123]">Initialisation:</span>{' '}
            Set <span className="font-mono text-[#202123]">low = 0</span> and{' '}
            <span className="font-mono text-[#202123]">
              high = {solution.array.length - 1}
            </span>{' '}
            on zero-indexed sorted array{' '}
            <span className="font-mono text-[#202123]">
              [{solution.array.join(', ')}]
            </span>
            .
          </div>

          {solution.iterations.map((step) => (
            <div
              key={step.iteration}
              className="rounded-lg bg-white border border-[#E5E7EB] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm"
            >
              <div className="space-y-0.5">
                <div className="font-semibold text-[#202123]">
                  Iteration {step.iteration}:{' '}
                  <span className="font-mono text-[#4F46E5]">
                    mid = floor(({step.low} + {step.high}) / 2) = {step.mid}
                  </span>
                </div>
                <p className="text-[#565869]">
                  Inspect{' '}
                  <span className="font-mono text-[#202123]">
                    array[{step.mid}] = {step.midValue}
                  </span>
                  . {step.comparison}{' '}
                  <span
                    className={
                      step.found
                        ? 'text-[#059669] font-medium'
                        : 'text-[#202123] font-medium'
                    }
                  >
                    {step.boundaryUpdate}
                  </span>
                </p>
              </div>
              <div className="font-mono tabular-nums text-xs text-[#6E6E80] shrink-0">
                low={step.low} · high={step.high} · mid={step.mid}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Why the Answer Is Correct */}
      <div className="pt-3 border-t border-[#E5E7EB] space-y-1.5">
        <h4 className="text-xs sm:text-sm font-semibold text-[#202123]">
          Why This Answer Is Correct
        </h4>
        <p className="text-xs sm:text-sm text-[#374151] leading-relaxed">
          {solution.whyCorrect}
        </p>
      </div>

      {/* Relevant Examples & Important Concepts */}
      <div className="pt-3 border-t border-[#E5E7EB] space-y-2">
        <h4 className="text-xs sm:text-sm font-semibold text-[#202123] inline-flex items-center gap-1.5">
          <Lightbulb className="w-4 h-4 text-[#10A37F]" aria-hidden="true" />
          <span>Relevant Examples &amp; Important Concepts</span>
        </h4>
        <ul className="space-y-1.5 text-xs sm:text-sm text-[#374151] leading-relaxed list-disc pl-5">
          {solution.examplesAndConcepts.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
