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

  // Sandbox boundary state for active thinking (never spoils the solution)
  const [sandboxLow, setSandboxLow] = useState<number>(0);
  const [sandboxHigh, setSandboxHigh] = useState<number>(lastIndex);
  const [showMidPreview, setShowMidPreview] = useState<boolean>(false);

  // Official Reference Trace step index when run is completed (-1 = Initial state, 0..2 = Iterations 1..3)
  const [traceStepIndex, setTraceStepIndex] = useState<number>(0);

  // Reset sandbox whenever a fresh active run starts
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
      className="rounded-2xl bg-[#191427] border border-[#C4B5FD]/15 p-5 sm:p-6 shadow-[0_12px_32px_rgba(6,4,14,0.35)]"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-[#F8F7FC]">
            Interactive Search Boundary Visualisation
          </h3>
          <p className="text-xs sm:text-sm text-[#B8ADD9] mt-0.5">
            {isCompletedWithSolution
              ? 'Step through the official reference trace to inspect every boundary update.'
              : 'Test low and high boundary positions as you work out your trace.'}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs sm:text-sm font-mono tabular-nums text-[#F8F7FC] bg-[#100D1C] border border-[#C4B5FD]/20 rounded-xl px-3.5 py-2 shrink-0">
          <Target className="w-4 h-4 text-[#9B7BFF]" aria-hidden="true" />
          <span className="text-[#B8ADD9]">Target:</span>
          <span className="font-semibold text-[#C4B5FD]">{target}</span>
        </div>
      </div>

      {/* Live Pointer Telemetry Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
        <div className="rounded-xl bg-[#100D1C] border border-[#C4B5FD]/12 px-3.5 py-2.5">
          <div className="text-xs text-[#B8ADD9]">Current low</div>
          <div className="font-mono tabular-nums text-base sm:text-lg font-semibold text-[#C4B5FD] mt-0.5">
            {displayLow}
          </div>
        </div>
        <div className="rounded-xl bg-[#100D1C] border border-[#C4B5FD]/12 px-3.5 py-2.5">
          <div className="text-xs text-[#B8ADD9]">Current high</div>
          <div className="font-mono tabular-nums text-base sm:text-lg font-semibold text-[#C4B5FD] mt-0.5">
            {displayHigh}
          </div>
        </div>
        <div className="rounded-xl bg-[#100D1C] border border-[#9B7BFF]/35 px-3.5 py-2.5">
          <div className="text-xs text-[#B8ADD9]">Current mid</div>
          <div className="font-mono tabular-nums text-base sm:text-lg font-semibold text-[#9B7BFF] mt-0.5">
            {displayMid !== null ? displayMid : 'Hidden'}
          </div>
        </div>
        <div className="rounded-xl bg-[#100D1C] border border-[#C4B5FD]/12 px-3.5 py-2.5">
          <div className="text-xs text-[#B8ADD9]">Active Range</div>
          <div className="font-mono tabular-nums text-base sm:text-lg font-semibold text-[#F8F7FC] mt-0.5">
            {displayLow <= displayHigh
              ? `[${displayLow}..${displayHigh}]`
              : 'Empty'}
          </div>
        </div>
      </div>

      {/* Array Cells Grid */}
      <div className="overflow-x-auto pb-2">
        <div className="grid grid-cols-9 gap-1.5 sm:gap-2 min-w-[560px]">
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
              'bg-[#100D1C]/65 border-[#C4B5FD]/10 text-[#B8ADD9]/45';
            let statusText = 'Discarded';

            if (isTargetFound) {
              cellStyle =
                'bg-[#34D399]/15 border-[#34D399] text-[#F8F7FC] shadow-[0_0_20px_rgba(52,211,153,0.18)]';
              statusText = 'Found';
            } else if (isMid) {
              cellStyle =
                'bg-[#9B7BFF]/22 border-[#9B7BFF] text-[#F8F7FC] shadow-[0_0_18px_rgba(155,123,255,0.22)]';
              statusText = 'Mid';
            } else if (inRange) {
              cellStyle =
                'bg-[#231C38] border-[#C4B5FD]/35 text-[#F8F7FC]';
              statusText = 'Active';
            }

            const pointerLabels: string[] = [];
            if (isLow) pointerLabels.push('low');
            if (isMid) pointerLabels.push('mid');
            if (isHigh) pointerLabels.push('high');

            return (
              <div key={idx} className="flex flex-col items-center">
                {/* Pointer Label Slot */}
                <div className="h-6 flex items-center justify-center mb-1">
                  {pointerLabels.length > 0 ? (
                    <span
                      className={`font-mono text-[11px] font-semibold tracking-tight whitespace-nowrap ${
                        isTargetFound
                          ? 'text-[#34D399]'
                          : isMid
                            ? 'text-[#9B7BFF]'
                            : 'text-[#C4B5FD]'
                      }`}
                    >
                      {pointerLabels.join(' · ')}
                    </span>
                  ) : (
                    <span className="text-[11px] text-transparent select-none">
                      -
                    </span>
                  )}
                </div>

                {/* Element Box */}
                <div
                  className={`w-full rounded-xl border px-1.5 py-3 flex flex-col items-center justify-center transition-colors duration-150 ${cellStyle}`}
                >
                  <span className="font-mono tabular-nums text-base sm:text-lg font-semibold leading-none">
                    {value}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] mt-1.5 opacity-80">
                    idx {idx}
                  </span>
                </div>

                {/* Explicit State Label (Dual-coded, never hue-only) */}
                <div className="mt-1.5 h-4 flex items-center justify-center">
                  <span
                    className={`text-[10px] font-medium whitespace-nowrap ${
                      isTargetFound
                        ? 'text-[#34D399]'
                        : isMid
                          ? 'text-[#9B7BFF]'
                          : inRange
                            ? 'text-[#C4B5FD]'
                            : 'text-[#B8ADD9]/45'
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
        <div className="mt-5 pt-4 border-t border-[#C4B5FD]/12 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTraceStepIndex(-1)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                  traceStepIndex === -1
                    ? 'bg-[#9B7BFF] text-[#100D1C] font-semibold'
                    : 'bg-[#100D1C] text-[#C4B5FD] hover:bg-[#231C38]'
                }`}
              >
                Initial
              </button>
              {iterations.map((step, i) => (
                <button
                  key={step.iteration}
                  type="button"
                  onClick={() => setTraceStepIndex(i)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                    traceStepIndex === i
                      ? 'bg-[#9B7BFF] text-[#100D1C] font-semibold'
                      : 'bg-[#100D1C] text-[#C4B5FD] hover:bg-[#231C38]'
                  }`}
                >
                  Iteration {step.iteration}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTraceStepIndex((prev) => Math.max(-1, prev - 1))}
                disabled={traceStepIndex <= -1}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#100D1C] text-[#C4B5FD] hover:bg-[#231C38] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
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
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#100D1C] text-[#C4B5FD] hover:bg-[#231C38] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Step Explanation Box */}
          <div className="rounded-xl bg-[#100D1C] border border-[#C4B5FD]/15 p-4 text-sm">
            {activeIteration ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-semibold text-[#F8F7FC]">
                    {activeIteration.found && (
                      <CheckCircle2
                        className="w-4 h-4 text-[#34D399]"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      Iteration {activeIteration.iteration}: mid = floor((
                      {activeIteration.low} + {activeIteration.high}) / 2) ={' '}
                      {activeIteration.mid}
                    </span>
                  </div>
                  <p className="text-[#B8ADD9]">
                    array[{activeIteration.mid}] ={' '}
                    <span className="font-mono text-[#F8F7FC]">
                      {activeIteration.midValue}
                    </span>
                    . {activeIteration.comparison}{' '}
                    <span className="text-[#C4B5FD] font-medium">
                      {activeIteration.boundaryUpdate}
                    </span>
                  </p>
                </div>
                <div className="font-mono tabular-nums text-xs text-[#C4B5FD] shrink-0">
                  low={activeIteration.low} · high={activeIteration.high} · mid=
                  {activeIteration.mid}
                </div>
              </div>
            ) : (
              <p className="text-[#B8ADD9]">
                Initial state: low = 0 (first index), high = {lastIndex} (last
                index). Ready to compute mid = floor((0 + {lastIndex}) / 2).
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-5 pt-4 border-t border-[#C4B5FD]/12 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#B8ADD9]">low:</span>
              <div className="inline-flex items-center rounded-lg bg-[#100D1C] border border-[#C4B5FD]/20">
                <button
                  type="button"
                  aria-label="Decrease low boundary"
                  onClick={() => handleLowChange(sandboxLow - 1)}
                  disabled={sandboxLow <= 0}
                  className="px-2.5 py-1.5 text-xs font-mono text-[#C4B5FD] hover:text-white disabled:opacity-40 min-h-[36px]"
                >
                  -
                </button>
                <span className="px-2 text-xs font-mono tabular-nums text-[#F8F7FC]">
                  {sandboxLow}
                </span>
                <button
                  type="button"
                  aria-label="Increase low boundary"
                  onClick={() => handleLowChange(sandboxLow + 1)}
                  disabled={sandboxLow >= lastIndex}
                  className="px-2.5 py-1.5 text-xs font-mono text-[#C4B5FD] hover:text-white disabled:opacity-40 min-h-[36px]"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[#B8ADD9]">high:</span>
              <div className="inline-flex items-center rounded-lg bg-[#100D1C] border border-[#C4B5FD]/20">
                <button
                  type="button"
                  aria-label="Decrease high boundary"
                  onClick={() => handleHighChange(sandboxHigh - 1)}
                  disabled={sandboxHigh <= 0}
                  className="px-2.5 py-1.5 text-xs font-mono text-[#C4B5FD] hover:text-white disabled:opacity-40 min-h-[36px]"
                >
                  -
                </button>
                <span className="px-2 text-xs font-mono tabular-nums text-[#F8F7FC]">
                  {sandboxHigh}
                </span>
                <button
                  type="button"
                  aria-label="Increase high boundary"
                  onClick={() => handleHighChange(sandboxHigh + 1)}
                  disabled={sandboxHigh >= lastIndex}
                  className="px-2.5 py-1.5 text-xs font-mono text-[#C4B5FD] hover:text-white disabled:opacity-40 min-h-[36px]"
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
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                showMidPreview
                  ? 'bg-[#9B7BFF]/20 border-[#9B7BFF] text-[#F8F7FC]'
                  : 'bg-[#100D1C] border-[#C4B5FD]/20 text-[#C4B5FD] hover:border-[#9B7BFF]/60'
              }`}
            >
              {showMidPreview ? 'Hide mid pointer' : 'Check mid formula'}
            </button>
            <button
              type="button"
              onClick={handleResetSandbox}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#100D1C] border border-[#C4B5FD]/15 text-[#B8ADD9] hover:text-[#F8F7FC] transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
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
