// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  binarySearchIndex,
  isSortedAscending,
  traceBinarySearch,
} from '../../src/shared/binarySearchAlgorithm.ts';

describe('binarySearchAlgorithm unit tests', () => {
  it('handles empty arrays cleanly', () => {
    expect(binarySearchIndex([], 31)).toBe(-1);
    const trace = traceBinarySearch([], 31);
    expect(trace.searchSuccessful).toBe(false);
    expect(trace.finalIndex).toBe(-1);
    expect(trace.middleElementsInspected).toBe(0);
    expect(trace.iterations).toEqual([]);
  });

  it('handles single-element arrays when found and when missing', () => {
    expect(binarySearchIndex([31], 31)).toBe(0);
    expect(binarySearchIndex([31], 10)).toBe(-1);

    const foundTrace = traceBinarySearch([31], 31);
    expect(foundTrace.searchSuccessful).toBe(true);
    expect(foundTrace.finalIndex).toBe(0);
    expect(foundTrace.middleElementsInspected).toBe(1);

    const missingTrace = traceBinarySearch([31], 10);
    expect(missingTrace.searchSuccessful).toBe(false);
    expect(missingTrace.finalIndex).toBe(-1);
    expect(missingTrace.middleElementsInspected).toBe(1);
  });

  it('finds target at first position, middle position, and last position', () => {
    const arr = [3, 8, 12, 17, 23, 31, 38, 42, 56];
    expect(binarySearchIndex(arr, 3)).toBe(0);
    expect(binarySearchIndex(arr, 23)).toBe(4);
    expect(binarySearchIndex(arr, 56)).toBe(8);
  });

  it('produces the exact 3-step official trace for target 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56]', () => {
    const arr = [3, 8, 12, 17, 23, 31, 38, 42, 56];
    const trace = traceBinarySearch(arr, 31);

    expect(trace.searchSuccessful).toBe(true);
    expect(trace.finalIndex).toBe(5);
    expect(trace.middleElementsInspected).toBe(3);
    expect(trace.iterations.map((step) => step.mid)).toEqual([4, 6, 5]);
    expect(trace.iterations.map((step) => step.midValue)).toEqual([23, 38, 31]);
    expect(trace.iterations[0]).toMatchObject({
      low: 0,
      high: 8,
      mid: 4,
      midValue: 23,
      found: false,
    });
    expect(trace.iterations[1]).toMatchObject({
      low: 5,
      high: 8,
      mid: 6,
      midValue: 38,
      found: false,
    });
    expect(trace.iterations[2]).toMatchObject({
      low: 5,
      high: 5,
      mid: 5,
      midValue: 31,
      found: true,
    });
  });

  it('returns -1 when target is missing below min, between elements, or above max', () => {
    const arr = [3, 8, 12, 17, 23, 31, 38, 42, 56];
    expect(binarySearchIndex(arr, 1)).toBe(-1);
    expect(binarySearchIndex(arr, 25)).toBe(-1);
    expect(binarySearchIndex(arr, 99)).toBe(-1);
  });

  it('handles duplicate elements by returning a valid matching index', () => {
    const arr = [2, 5, 5, 5, 9, 14, 14, 20];
    const idx5 = binarySearchIndex(arr, 5);
    expect(idx5).toBeGreaterThanOrEqual(1);
    expect(idx5).toBeLessThanOrEqual(3);
    expect(arr[idx5]).toBe(5);

    const idx14 = binarySearchIndex(arr, 14);
    expect(arr[idx14]).toBe(14);
  });

  it('handles negative numbers and zero across boundaries', () => {
    const arr = [-100, -45, -12, -3, 0, 7, 19, 44];
    expect(binarySearchIndex(arr, -100)).toBe(0);
    expect(binarySearchIndex(arr, -12)).toBe(2);
    expect(binarySearchIndex(arr, 0)).toBe(4);
    expect(binarySearchIndex(arr, 44)).toBe(7);
    expect(binarySearchIndex(arr, -50)).toBe(-1);
  });

  it('maintains O(log n) comparison count on large sorted arrays (100,000 elements)', () => {
    const n = 100_000;
    const largeArr = Array.from({ length: n }, (_, i) => i * 2);

    const presentTrace = traceBinarySearch(largeArr, 199_998);
    expect(presentTrace.finalIndex).toBe(99_999);
    expect(presentTrace.middleElementsInspected).toBeLessThanOrEqual(
      Math.ceil(Math.log2(n)) + 1
    );

    const absentTrace = traceBinarySearch(largeArr, 199_997);
    expect(absentTrace.finalIndex).toBe(-1);
    expect(absentTrace.middleElementsInspected).toBeLessThanOrEqual(
      Math.ceil(Math.log2(n)) + 1
    );
  });

  it('validates ascending sorted order correctly', () => {
    expect(isSortedAscending([])).toBe(true);
    expect(isSortedAscending([5])).toBe(true);
    expect(isSortedAscending([-3, 0, 0, 5, 12])).toBe(true);
    expect(isSortedAscending([3, 8, 5, 12])).toBe(false);
  });
});
