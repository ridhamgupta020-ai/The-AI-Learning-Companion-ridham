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
      className="rounded-2xl bg-[#191427] border border-[#C4B5FD]/20 p-5 sm:p-6 shadow-[0_14px_36px_rgba(6,4,14,0.4)] space-y-6"
    >
      {/* Header + Complete Correct Answer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-[#C4B5FD]">
            <FileText className="w-4 h-4 text-[#9B7BFF]" aria-hidden="true" />
            <span>Complete Written Solution</span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-[#F8F7FC]">
            Binary Search Answer &amp; Step-by-Step Trace
          </h3>
        </div>

        <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#34D399]/12 border border-[#34D399]/35 shrink-0">
          <CheckCircle2
            className="w-4 h-4 text-[#34D399]"
            aria-hidden="true"
          />
          <span className="font-mono tabular-nums text-sm font-semibold text-[#F8F7FC]">
            Final Index: {solution.finalIndex}
          </span>
        </div>
      </div>

      {/* Answer Key Summary Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#100D1C] border border-[#C4B5FD]/15 p-3.5">
          <div className="text-xs text-[#B8ADD9]">Target Value</div>
          <div className="font-mono tabular-nums text-base font-semibold text-[#F8F7FC] mt-0.5">
            {solution.target}
          </div>
        </div>
        <div className="rounded-xl bg-[#100D1C] border border-[#34D399]/30 p-3.5">
          <div className="text-xs text-[#B8ADD9]">Final Index</div>
          <div className="font-mono tabular-nums text-base font-semibold text-[#34D399] mt-0.5">
            {solution.finalIndex}
          </div>
        </div>
        <div className="rounded-xl bg-[#100D1C] border border-[#C4B5FD]/15 p-3.5">
          <div className="text-xs text-[#B8ADD9]">Middle Inspections</div>
          <div className="font-mono tabular-nums text-base font-semibold text-[#9B7BFF] mt-0.5">
            {solution.middleElementsInspected}
          </div>
        </div>
        <div className="rounded-xl bg-[#100D1C] border border-[#C4B5FD]/15 p-3.5">
          <div className="text-xs text-[#B8ADD9]">Search Successful</div>
          <div className="font-mono text-base font-semibold text-[#F8F7FC] mt-0.5">
            {solution.searchSuccessful ? 'Yes' : 'No'}
          </div>
        </div>
      </div>

      {/* Detailed Step-by-Step Explanation */}
      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-[#F8F7FC]">
          Step-by-Step Execution
        </h4>
        <div className="space-y-2.5">
          <div className="rounded-xl bg-[#100D1C] border border-[#C4B5FD]/12 p-4 text-sm text-[#B8ADD9]">
            <span className="font-semibold text-[#F8F7FC]">Initialisation:</span>{' '}
            Set <span className="font-mono text-[#C4B5FD]">low = 0</span> and{' '}
            <span className="font-mono text-[#C4B5FD]">
              high = {solution.array.length - 1}
            </span>{' '}
            on zero-indexed sorted array{' '}
            <span className="font-mono text-[#F8F7FC]">
              [{solution.array.join(', ')}]
            </span>
            .
          </div>

          {solution.iterations.map((step) => (
            <div
              key={step.iteration}
              className="rounded-xl bg-[#100D1C] border border-[#C4B5FD]/12 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
            >
              <div className="space-y-1">
                <div className="font-semibold text-[#F8F7FC]">
                  Iteration {step.iteration}:{' '}
                  <span className="font-mono text-[#9B7BFF]">
                    mid = floor(({step.low} + {step.high}) / 2) = {step.mid}
                  </span>
                </div>
                <p className="text-[#B8ADD9]">
                  Inspect{' '}
                  <span className="font-mono text-[#F8F7FC]">
                    array[{step.mid}] = {step.midValue}
                  </span>
                  . {step.comparison}{' '}
                  <span
                    className={
                      step.found
                        ? 'text-[#34D399] font-medium'
                        : 'text-[#C4B5FD] font-medium'
                    }
                  >
                    {step.boundaryUpdate}
                  </span>
                </p>
              </div>
              <div className="font-mono tabular-nums text-xs text-[#B8ADD9] shrink-0">
                low={step.low} · high={step.high} · mid={step.mid}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Why the Answer Is Correct */}
      <div className="pt-4 border-t border-[#C4B5FD]/12 space-y-2">
        <h4 className="text-sm font-semibold text-[#F8F7FC]">
          Why This Answer Is Correct
        </h4>
        <p className="text-sm text-[#B8ADD9] leading-relaxed">
          {solution.whyCorrect}
        </p>
      </div>

      {/* Relevant Examples & Important Concepts */}
      <div className="pt-4 border-t border-[#C4B5FD]/12 space-y-2.5">
        <h4 className="text-sm font-semibold text-[#F8F7FC] inline-flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-[#9B7BFF]" aria-hidden="true" />
          <span>Relevant Examples &amp; Important Concepts</span>
        </h4>
        <ul className="space-y-2 text-sm text-[#B8ADD9] leading-relaxed list-disc pl-5">
          {solution.examplesAndConcepts.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
