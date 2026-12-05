export interface BinarySearchTraceStep {
  iteration: number;
  low: number;
  high: number;
  mid: number;
  midValue: number;
  comparison: string;
  boundaryUpdate: string;
  found: boolean;
}

export interface BinarySearchTraceResult {
  array: number[];
  target: number;
  iterations: BinarySearchTraceStep[];
  finalIndex: number;
  middleElementsInspected: number;
  searchSuccessful: boolean;
}

/**
 * Verifies ascending sorted order in O(n) time.
 */
export function isSortedAscending(arr: readonly number[]): boolean {
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] < arr[i - 1]) {
      return false;
    }
  }
  return true;
}

/**
 * Iterative Binary Search in O(log n) worst-case time and O(1) auxiliary space.
 * Returns any matching zero-based index when found, or -1 if absent.
 */
export function binarySearchIndex(
  arr: readonly number[],
  target: number
): number {
  let low = 0;
  let high = arr.length - 1;

  while (low <= high) {
    const mid = low + Math.floor((high - low) / 2);
    const midVal = arr[mid];
    if (midVal === target) {
      return mid;
    }
    if (midVal < target) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return -1;
}

/**
 * Produces a complete step-by-step Binary Search boundary trace in O(log n) time.
 */
export function traceBinarySearch(
  arr: readonly number[],
  target: number
): BinarySearchTraceResult {
  const iterations: BinarySearchTraceStep[] = [];
  let low = 0;
  let high = arr.length - 1;
  let iteration = 0;

  while (low <= high) {
    iteration += 1;
    const mid = low + Math.floor((high - low) / 2);
    const midValue = arr[mid];

    if (midValue === target) {
      iterations.push({
        iteration,
        low,
        high,
        mid,
        midValue,
        comparison: `${target} equals array[${mid}].`,
        boundaryUpdate: 'Target found.',
        found: true,
      });
      return {
        array: [...arr],
        target,
        iterations,
        finalIndex: mid,
        middleElementsInspected: iteration,
        searchSuccessful: true,
      };
    }

    if (midValue < target) {
      const nextLow = mid + 1;
      iterations.push({
        iteration,
        low,
        high,
        mid,
        midValue,
        comparison: `${target} is greater than ${midValue}.`,
        boundaryUpdate: `Update low = ${nextLow}.`,
        found: false,
      });
      low = nextLow;
    } else {
      const nextHigh = mid - 1;
      iterations.push({
        iteration,
        low,
        high,
        mid,
        midValue,
        comparison: `${target} is smaller than ${midValue}.`,
        boundaryUpdate: `Update high = ${nextHigh}.`,
        found: false,
      });
      high = nextHigh;
    }
  }

  return {
    array: [...arr],
    target,
    iterations,
    finalIndex: -1,
    middleElementsInspected: iteration,
    searchSuccessful: false,
  };
}
