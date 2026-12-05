import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Target,
} from 'lucide-react';
import type {
  ReferenceSolution,
  RunStatus,
} from '../shared/binarySearchData';

interface BinarySearchVisualizerProps {
  array: number[];
  target: number;
  runStatus: RunStatus;
  solution: ReferenceSolution | null;
}

export function BinarySearchVisualizer({
  array,
  target,
  runStatus,
  solution,
}: BinarySearchVisualizerProps) {
  const lastIndex = array.length - 1;

  const [sandboxLow, setSandboxLow] = useState<number>(0);
  const [sandboxHigh, setSandboxHigh] = useState<number>(lastIndex);
  const [showMidPreview, setShowMidPreview] = useState<boolean>(false);
  const [traceStepIndex, setTraceStepIndex] = useState<number>(0);

  useEffect(() => {
    if (runStatus === 'active' && !solution) {
      setSandboxLow(0);
      setSandboxHigh(lastIndex);
      setShowMidPreview(false);
    } else if (solution && solution.iterations.length > 0) {
      setTraceStepIndex(0);
    }
  }, [runStatus, solution, lastIndex]);

  const isCompletedWithSolution = runStatus === 'completed' && solution !== null;
  const iterations = solution?.iterations ?? [];
  const activeIteration =
    isCompletedWithSolution && traceStepIndex >= 0
      ? iterations[traceStepIndex]
      : null;

  const displayLow = isCompletedWithSolution
    ? activeIteration
      ? activeIteration.low
      : 0
    : sandboxLow;

  const displayHigh = isCompletedWithSolution
    ? activeIteration
      ? activeIteration.high
      : lastIndex
    : sandboxHigh;

  const computedSandboxMid =
    sandboxLow <= sandboxHigh
      ? Math.floor((sandboxLow + sandboxHigh) / 2)
      : null;

  const displayMid = isCompletedWithSolution
    ? activeIteration
      ? activeIteration.mid
      : null
    : showMidPreview
      ? computedSandboxMid
      : null;

  const handleLowChange = (nextLow: number) => {
    const clamped = Math.max(0, Math.min(lastIndex, nextLow));
    setSandboxLow(clamped);
    if (clamped > sandboxHigh) {
      setSandboxHigh(clamped);
    }
  };

  const handleHighChange = (nextHigh: number) => {
    const clamped = Math.max(0, Math.min(lastIndex, nextHigh));
    setSandboxHigh(clamped);
    if (clamped < sandboxLow) {
      setSandboxLow(clamped);
    }
  };

  const handleResetSandbox = () => {
    setSandboxLow(0);
    setSandboxHigh(lastIndex);
    setShowMidPreview(false);
  };

  return (
    <section
      aria-label="Interactive Binary Search Visualisation"
      className="rounded-xl bg-[#F7F7F8] border border-[#E5E7EB] p-4 sm:p-5 space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-[#202123]">
            Interactive Search Boundary Visualisation
          </h3>
          <p className="text-xs text-[#6E6E80] mt-0.5">
            {isCompletedWithSolution
              ? 'Step through the official reference trace to inspect every boundary update.'
              : 'Test low and high boundary positions as you work out your trace.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#202123] bg-white border border-[#E5E7EB] rounded-lg px-3 py-1.5 shrink-0">
          <Target className="w-3.5 h-3.5 text-[#10A37F]" aria-hidden="true" />
          <span className="text-[#6E6E80]">Target:</span>
          <span className="font-semibold text-[#202123]">{target}</span>
        </div>
      </div>

      {/* Live Pointer Telemetry Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded-lg bg-white border border-[#E5E7EB] px-3 py-2">
          <div className="text-[11px] text-[#6E6E80]">Current low</div>
          <div className="font-mono tabular-nums text-sm sm:text-base font-semibold text-[#202123] mt-0.5">
            {displayLow}
          </div>
        </div>
        <div className="rounded-lg bg-white border border-[#E5E7EB] px-3 py-2">
          <div className="text-[11px] text-[#6E6E80]">Current high</div>
          <div className="font-mono tabular-nums text-sm sm:text-base font-semibold text-[#202123] mt-0.5">
            {displayHigh}
          </div>
        </div>
        <div className="rounded-lg bg-white border border-[#10A37F]/40 px-3 py-2">
          <div className="text-[11px] text-[#6E6E80]">Current mid</div>
          <div className="font-mono tabular-nums text-sm sm:text-base font-semibold text-[#10A37F] mt-0.5">
            {displayMid !== null ? displayMid : 'Hidden'}
          </div>
        </div>
        <div className="rounded-lg bg-white border border-[#E5E7EB] px-3 py-2">
          <div className="text-[11px] text-[#6E6E80]">Active Range</div>
          <div className="font-mono tabular-nums text-sm sm:text-base font-semibold text-[#202123] mt-0.5">
            {displayLow <= displayHigh
              ? `[${displayLow}..${displayHigh}]`
              : 'Empty'}
          </div>
        </div>
      </div>

      {/* Array Cells Grid */}
      <div className="overflow-x-auto pb-1">
        <div className="grid grid-cols-9 gap-1.5 min-w-[540px]">
          {array.map((value, idx) => {
            const inRange = idx >= displayLow && idx <= displayHigh;
            const isMid = displayMid === idx;
            const isLow = displayLow === idx;
            const isHigh = displayHigh === idx;
            const isTargetFound =
              isCompletedWithSolution &&
              activeIteration?.found &&
              isMid &&
              value === target;

            let cellStyle =
              'bg-[#F7F7F8] border-[#E5E7EB] text-[#9CA3AF]';
            let statusText = 'Discarded';

            if (isTargetFound) {
              cellStyle =
                'bg-[#ECFDF5] border-[#10A37F] text-[#065F46] ring-1 ring-[#10A37F]/30';
              statusText = 'Found';
            } else if (isMid) {
              cellStyle =
                'bg-[#EEF2FF] border-[#4F46E5] text-[#1E1B4B] ring-1 ring-[#4F46E5]/25';
              statusText = 'Mid';
            } else if (inRange) {
              cellStyle = 'bg-white border-[#D1D5DB] text-[#202123]';
              statusText = 'Active';
            }

            const pointerLabels: string[] = [];
            if (isLow) pointerLabels.push('low');
            if (isMid) pointerLabels.push('mid');
            if (isHigh) pointerLabels.push('high');

            return (
              <div key={idx} className="flex flex-col items-center">
                <div className="h-5 flex items-center justify-center mb-1">
                  {pointerLabels.length > 0 ? (
                    <span
                      className={`font-mono text-[10px] font-semibold tracking-tight whitespace-nowrap ${
                        isTargetFound
                          ? 'text-[#059669]'
                          : isMid
                            ? 'text-[#4F46E5]'
                            : 'text-[#374151]'
                      }`}
                    >
                      {pointerLabels.join('·')}
                    </span>
                  ) : (
                    <span className="text-[10px] text-transparent select-none">
                      -
                    </span>
                  )}
                </div>

                <div
                  className={`w-full rounded-lg border px-1.5 py-2.5 flex flex-col items-center justify-center transition-colors duration-150 ${cellStyle}`}
                >
                  <span className="font-mono tabular-nums text-sm sm:text-base font-semibold leading-none">
                    {value}
                  </span>
                  <span className="font-mono tabular-nums text-[10px] mt-1 opacity-75">
                    idx {idx}
                  </span>
                </div>

                <div className="mt-1 h-4 flex items-center justify-center">
                  <span
                    className={`text-[10px] font-medium whitespace-nowrap ${
                      isTargetFound
                        ? 'text-[#059669]'
                        : isMid
                          ? 'text-[#4F46E5]'
                          : inRange
                            ? 'text-[#565869]'
                            : 'text-[#9CA3AF]'
                    }`}
                  >
                    {statusText}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Controls: Sandbox Mode vs Reference Trace Stepper */}
      {isCompletedWithSolution ? (
        <div className="pt-3 border-t border-[#E5E7EB] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTraceStepIndex(-1)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                  traceStepIndex === -1
                    ? 'bg-[#202123] border-[#202123] text-white'
                    : 'bg-white border-[#E5E7EB] text-[#374151] hover:bg-[#F7F7F8]'
                }`}
              >
                Initial
              </button>
              {iterations.map((step, i) => (
                <button
                  key={step.iteration}
                  type="button"
                  onClick={() => setTraceStepIndex(i)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                    traceStepIndex === i
                      ? 'bg-[#202123] border-[#202123] text-white'
                      : 'bg-white border-[#E5E7EB] text-[#374151] hover:bg-[#F7F7F8]'
                  }`}
                >
                  Iteration {step.iteration}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTraceStepIndex((prev) => Math.max(-1, prev - 1))}
                disabled={traceStepIndex <= -1}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-[#E5E7EB] text-[#374151] hover:bg-[#F7F7F8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 min-h-[34px]"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Prev
              </button>
              <button
                type="button"
                onClick={() =>
                  setTraceStepIndex((prev) =>
                    Math.min(iterations.length - 1, prev + 1)
                  )
                }
                disabled={traceStepIndex >= iterations.length - 1}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-[#E5E7EB] text-[#374151] hover:bg-[#F7F7F8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 min-h-[34px]"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="rounded-lg bg-white border border-[#E5E7EB] p-3.5 text-xs sm:text-sm">
            {activeIteration ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-semibold text-[#202123]">
                    {activeIteration.found && (
                      <CheckCircle2
                        className="w-4 h-4 text-[#10A37F]"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      Iteration {activeIteration.iteration}: mid = floor((
                      {activeIteration.low} + {activeIteration.high}) / 2) ={' '}
                      {activeIteration.mid}
                    </span>
                  </div>
                  <p className="text-[#565869]">
                    array[{activeIteration.mid}] ={' '}
                    <span className="font-mono text-[#202123]">
                      {activeIteration.midValue}
                    </span>
                    . {activeIteration.comparison}{' '}
                    <span className="text-[#059669] font-medium">
                      {activeIteration.boundaryUpdate}
                    </span>
                  </p>
                </div>
                <div className="font-mono tabular-nums text-xs text-[#6E6E80] shrink-0">
                  low={activeIteration.low} · high={activeIteration.high} · mid=
                  {activeIteration.mid}
                </div>
              </div>
            ) : (
              <p className="text-[#565869]">
                Initial state: low = 0 (first index), high = {lastIndex} (last
                index). Ready to compute mid = floor((0 + {lastIndex}) / 2).
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="pt-3 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#6E6E80]">low:</span>
              <div className="inline-flex items-center rounded-lg bg-white border border-[#E5E7EB]">
                <button
                  type="button"
                  aria-label="Decrease low boundary"
                  onClick={() => handleLowChange(sandboxLow - 1)}
                  disabled={sandboxLow <= 0}
                  className="px-2.5 py-1 text-xs font-mono text-[#374151] hover:text-[#202123] disabled:opacity-40 min-h-[34px]"
                >
                  -
                </button>
                <span className="px-2 text-xs font-mono tabular-nums text-[#202123]">
                  {sandboxLow}
                </span>
                <button
                  type="button"
                  aria-label="Increase low boundary"
                  onClick={() => handleLowChange(sandboxLow + 1)}
                  disabled={sandboxLow >= lastIndex}
                  className="px-2.5 py-1 text-xs font-mono text-[#374151] hover:text-[#202123] disabled:opacity-40 min-h-[34px]"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[#6E6E80]">high:</span>
              <div className="inline-flex items-center rounded-lg bg-white border border-[#E5E7EB]">
                <button
                  type="button"
                  aria-label="Decrease high boundary"
                  onClick={() => handleHighChange(sandboxHigh - 1)}
                  disabled={sandboxHigh <= 0}
                  className="px-2.5 py-1 text-xs font-mono text-[#374151] hover:text-[#202123] disabled:opacity-40 min-h-[34px]"
                >
                  -
                </button>
                <span className="px-2 text-xs font-mono tabular-nums text-[#202123]">
                  {sandboxHigh}
                </span>
                <button
                  type="button"
                  aria-label="Increase high boundary"
                  onClick={() => handleHighChange(sandboxHigh + 1)}
                  disabled={sandboxHigh >= lastIndex}
                  className="px-2.5 py-1 text-xs font-mono text-[#374151] hover:text-[#202123] disabled:opacity-40 min-h-[34px]"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMidPreview((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                showMidPreview
                  ? 'bg-[#202123] border-[#202123] text-white'
                  : 'bg-white border-[#E5E7EB] text-[#374151] hover:bg-[#F7F7F8]'
              }`}
            >
              {showMidPreview ? 'Hide mid pointer' : 'Check mid formula'}
            </button>
            <button
              type="button"
              onClick={handleResetSandbox}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-[#E5E7EB] text-[#565869] hover:text-[#202123] transition-colors whitespace-nowrap shrink-0 min-h-[34px]"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
