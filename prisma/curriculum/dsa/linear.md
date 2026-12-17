## Concept

Linear search inspects candidates in order. It is useful when the input is unsorted or there are too few queries to justify preprocessing. Our search core assumes the finite-number contract from the previous lesson has already been checked. It returns the first matching index, or -1, and never mutates the input. Validation belongs at the public boundary; keeping it separate lets us reason about the core's work accurately.

An invariant explains why a loop is correct, not just what one run did. At the beginning of iteration i, every position before i has been checked and none matches the target. If the current element matches, the invariant proves it is the first match. If the loop ends, every position has been eliminated, so -1 is justified. This revisits the earlier stack invariant: in both cases the invariant summarizes the part of the problem already processed.

## Worked example

```javascript
function firstIndex(values, target) {
  for (let i = 0; i < values.length; i++) {
    if (values[i] === target) return i;
  }
  return -1;
}
console.log(firstIndex([7, 2, 7, 9], 7));
console.log(firstIndex([7, 2, 7, 9], 9));
console.log(firstIndex([7, 2, 7, 9], 5));
console.log(firstIndex([], 5));
```

Expected output:

```text
0
3
-1
-1
```

## State trace

For target 9, i=0 compares 7 with 9 and continues. i=1 compares 2; i=2 compares 7; i=3 compares 9 and returns 3. Four element-to-target comparisons occur. For target 7 the first comparison succeeds and no later duplicate is visited. For absent target 5 all four comparisons fail, i becomes 4, and the return after the loop runs. For empty input the loop performs zero comparisons.

Counting comparisons helps distinguish a cost model from a stopwatch result. For n elements, the core's best case on a nonempty array is one comparison, its worst case is n, and its auxiliary space is constant. These are O(1), O(n), and O(1), respectively. A validating public wrapper still scans n elements even when the search matches immediately; do not describe that entire wrapper as constant time. No timing benchmark is implied by these counts.

## Common mistakes

A return -1 inside the loop after the first mismatch ends the search too early. With [7, 2] and target 2, it returns -1 at i=0 despite a later match. Debug by writing which unvisited positions still might match. Move the failure return after the loop so absence is reported only after every candidate has been examined.

A second bug is testing a returned index as a boolean. Zero is falsy and -1 is truthy in JavaScript. `if (index)` therefore rejects a match at the first position and accepts absence. Compare explicitly with -1 instead. Test a first-position match as well as an absent value; testing only index 2 would hide this error.

## Practice

Guided: trace [10, 4, 10, 8] with target 8. Use a row for each i, inspected value, and return decision. Hint: reaching index 3 requires four comparisons, not three. Next change the target to 10 and state what the invariant guarantees about duplicates. Do not sort first; sorting would change the returned positions.

Independent: trace [6, 1, 6, 2, 6] with target 2 and submit the number of element comparisons. Then implement countMatches(values, target), which returns the number of matches, not an index. Start a count at zero, increment only on a match, and return after the loop. Submit your implementation and a short test table for human review. Use inputs different from the worked example, including empty input, a missing target, and repeated matches. A local run is useful evidence but is not an automatic coding grade.

## Boundary cases and retrieval

Check a singleton that matches and one that does not. Negative values and zero are ordinary finite numbers, not absence sentinels; -1 is a sentinel only in the returned index. The first-match contract and count-matches contract intentionally have different early-return rules. Before the midpoint quiz, explain why countMatches cannot stop after its first match even though firstIndex can.

## Takeaways

Retrieval question: finish this sentence precisely: "Before iteration i, ..." Then use it to justify both a successful return and the absent return. Correct loop placement is easier to defend when each return has a reason, rather than a position copied from an example.
