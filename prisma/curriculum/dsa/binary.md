## Concept

Binary search discards a region at each step, which requires sorted input. Our lower-bound core accepts a dense finite-number array in nondecreasing order. It returns the first index whose value is at least the target, or the array length when none qualifies. This is an insertion position; it is not automatically an exact match. Keeping that distinction explicit makes duplicates and missing values predictable.

We maintain a half-open candidate interval [low, high). All elements before low are less than the target; all elements at or after high are at least the target. Initially low=0 and high=length, so both excluded regions are empty and these claims hold. Sortedness lets one comparison eliminate a whole region, unlike the linear search from the previous lesson.

## Worked example

```javascript
function lowerBound(values, target) {
  let low = 0;
  let high = values.length;
  while (low < high) {
    const mid = low + Math.floor((high - low) / 2);
    if (values[mid] < target) low = mid + 1;
    else high = mid;
  }
  return low;
}
const values = [2, 4, 4, 7, 11];
console.log(lowerBound(values, 4));
console.log(lowerBound(values, 6));
console.log(lowerBound(values, 12));
console.log(lowerBound([], 4));
```

Expected output:

```text
1
3
5
0
```

## State trace

For target 4, start with low=0 and high=5. mid=2 contains 4, so high becomes 2; equality must keep searching to the left. Now mid=1 contains 4, so high becomes 1. Finally mid=0 contains 2, so low becomes 1. The bounds meet at 1, the first duplicate. The candidate widths were 5, 2, 1, 0. Each iteration reduces a nonnegative integer width, proving termination.

When values[mid] is less than target, sortedness proves every earlier position also fails the threshold. We exclude mid itself with low=mid+1. Otherwise mid could be the answer, so high=mid retains it as a boundary. At termination the two excluded regions meet; their invariants identify the first eligible index even if the answer is length. For target 6 the insertion position is 3, but values[3] is 7: an exact-search wrapper must check equality before claiming a match.

## Common mistakes

Setting low=mid on the less-than branch can stop progress. Trace [2] with target 3: low=0, high=1, mid=0 forever. The correction is mid+1 because the current element has already been ruled out. Use the interval width as a debugging signal; a width that stays unchanged identifies a termination bug.

Returning immediately on equality gives some duplicate, not necessarily the first. In [2, 4, 4, 7, 11], the first midpoint equals 4 at index 2, yet the answer is 1. Update high instead. Also reject unsorted inputs at the public boundary: [9, 1, 7] violates the premise that justifies eliminating earlier elements. Silently sorting would change index meaning and mutate input if performed in place.

## Practice

Guided: trace [1, 3, 3, 8] with target 3, recording low, high, mid, and the new interval. Hint: equality follows the high branch; the left duplicate must remain possible. Then try target 0 and target 9. Explain why returning 0 or length requires no special branch in this formulation.

Independent: use [1, 3, 3, 8, 10, 12] and target 8. Submit the sequence of midpoint indices, separated by commas without spaces. Repair the one-element nontermination bug in the second exercise. For additional practice, write an exact-search wrapper that returns -1 when the lower bound is length or its element differs from the target. Do not confuse an insertion position with proof of membership.

## Costs and boundaries

The core takes O(log n) comparisons for nonempty input and O(1) extra space under indexed-array access assumptions. An empty array returns immediately. Checking all values and their ordering costs O(n); a one-query validating wrapper is therefore O(n) overall. For repeated queries against one validated, unchanged array, validation can be paid once. This tradeoff is why preprocessing and ownership belong in an algorithm explanation.

## Takeaways

Retrieval question: why is high initialized to length rather than length-1 in this version? State the invariant and trace an empty array before answering. Different binary-search conventions exist; mixing their loop conditions and updates is a common source of bugs.
