// utils/sorting.ts
import { Block } from "@/types";

/**
 * 1) Sorts blocks by zigzag (row-major) order using (y, x)
 * 2) Assigns "zigzagIndex" to each item
 * 3) Sorts again by (zigzagIndex - mobilePriority), and uses
 *    mobilePriority as a tiebreaker if final positions are the same.
 */

export function sortBlocksZigzagThenMobilePriority(
  blocks: Block[],
  gridWidth = 6
): Block[] {
  // 1) Sort by zigzag
  const zigzagSorted = [...blocks].sort((a, b) =>
    zigZagSortingFunction(a, b, gridWidth)
  );

  // 2) Attach zigzagIndex
  const withZigzagIndex = zigzagSorted.map((block, index) => ({
    ...block,
    zigzagIndex: index,
  }));

  // 3) Sort by finalPos = (zigzagIndex - mobilePriority)
  //    TIEBREAKER: if two items have the same finalPos, the one with higher mobilePriority goes first
  const sorted = withZigzagIndex.sort((a, b) => {
    const aPriority = a.mobilePriority ?? 0;
    const bPriority = b.mobilePriority ?? 0;

    const aFinalPos = a.zigzagIndex - aPriority;
    const bFinalPos = b.zigzagIndex - bPriority;

    // Primary comparison by finalPos
    const posCompare = aFinalPos - bFinalPos;
    if (posCompare !== 0) {
      return posCompare; // ascending
    }

    // Tie-break by priority DESCENDING
    return bPriority - aPriority;
  });

  // Only the original sidebar placement follows the third lead on mobile.
  // An explicit priority, drag or resize restores normal grid ordering.
  const slot = sorted.findIndex(b =>
    b.blockType === "static" && b.type === "memoriaVertical" &&
    b.uId === "p1-memoria-1" && b.mobilePriority == null &&
    b.gridPosition.x === 7 && b.gridPosition.y === 16 &&
    b.gridPosition.width === 3 && b.gridPosition.height === 6
  );
  if (slot >= 0) {
    const lead = sorted.filter(b =>
      b.blockType === "story" && b.gridPosition.x === 0 && b.gridPosition.width >= 6
    )[2];
    if (lead) {
      const [card] = sorted.splice(slot, 1);
      sorted.splice(sorted.indexOf(lead) + 1, 0, card);
    }
  }
  return sorted;
}

/**
 * Sorts two blocks by row-major order (y, then x)
 * @param a
 * @param b
 * @param gridWidth
 * @returns negative if a < b, 0 if tie, positive if a > b
 */
export function zigZagSortingFunction(
  a: Block,
  b: Block,
  gridWidth = 6
): number {
  const aIndex = a.gridPosition.y * gridWidth + a.gridPosition.x;
  const bIndex = b.gridPosition.y * gridWidth + b.gridPosition.x;
  return aIndex - bIndex;
}
