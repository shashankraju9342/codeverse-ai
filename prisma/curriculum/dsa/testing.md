## Concept

A few successful demonstrations cannot prove a search function correct. Tests make a contract executable by supplying inputs and checking observable results. Choose cases that could distinguish a correct implementation from a plausible bug: empty input for bad bounds, duplicate matches for early equality, and an absent target between values for confusing insertion with membership. This lesson combines the earlier contract and invariant skills in preparation for the project.

A test oracle is the source of the expected result. For small arrays, derive the expected answer by hand or use a simple linear reference that you understand. Comparing two copies of the same binary-search code can reproduce the same defect. Property checks offer another view: a lower-bound result p lies between zero and length, every earlier value is below target, and every value from p onward meets the threshold. These properties require sorted input.

## Worked example

The deliberately flawed function below makes a lower-bound-like choice but fails to check membership. The test reports the mismatch instead of claiming a pass. This first code block is self-contained so it can open directly in the workspace.

```javascript
function brokenExact(values, target) {
  for (let i = 0; i < values.length; i++) {
    if (values[i] >= target) return i;
  }
  return -1;
}
const cases = [
  { values: [], target: 5, expected: -1 },
  { values: [2, 4, 4], target: 4, expected: 1 },
  { values: [2, 4, 4], target: 3, expected: -1 }
];
for (const c of cases) {
  const actual = brokenExact(c.values, c.target);
  console.log(actual === c.expected ? "PASS" : "FAIL", actual, c.expected);
}
```

Expected output:

```text
PASS -1 -1
PASS 1 1
FAIL 1 -1
```

## State trace

In the failing case, i=0 reads 2 and continues because 2 is below 3. At i=1 the value 4 meets `>= 3`, so the function returns 1. The oracle expects -1 because no element equals 3. The first two cases cannot reveal this bug: emptiness returns -1 and an existing target meets both equality and the threshold. A useful failing test provides new information rather than merely adding another row to a count.

## Common mistakes

Correct the linear demonstration by using equality. For the project binary core, obtain the lower-bound index and then test `index < values.length && values[index] === target`; return -1 otherwise. Do not patch the particular target 3. The diagnosis is a missing contract check, and the repair should work for any gap between sorted values.

A second mistake is checking non-mutation through two aliases of the same array. If `before = values`, both names see an in-place change, making a broken test pass. Snapshot primitive values with `before = values.slice()` before calling search, then compare length and each position afterward. A shallow copy is sufficient here because the contract permits numbers, not nested mutable objects.

## Practice

Guided: add [1, 5, 9] with target 6 to the table before repairing the function. Hint: the broken version returns index 2. After the correction, the same table should report a pass and actual -1. Record the failing output as well as the repaired result; this explains what your test detects.

Independent: submit a compact local test harness for your search functions using [] and singleton input, duplicates, targets below/above all elements, a target in a gap, negative or decimal values, and a non-mutation snapshot. Include invalid-input cases and catch TypeError specifically: null, a string element, a sparse hole, NaN, infinity, and descending input for binary mode. A catch-all that treats any exception as success could hide a ReferenceError from misspelling a variable. Human review evaluates both the assertions and their reasoning.

## Later checkpoint

Revisit the first lesson without looking at its code. Does [0, -2, 0] satisfy the finite-number contract? Does it satisfy sorted input? Explain why one answer is yes and the other no. Next revisit linear search: after inspecting indices 0 through 2 without finding a match, what exactly is known, and what is still unknown? The final quiz checks both skills alongside binary search; do not substitute memorized midpoint sequences for an invariant.

## Project preparation

Build the Search Contract Explorer linked below. Keep a public validator, search cores, and output demonstration separate. Run tests locally with `node search-tests.js`, or paste a self-contained version in JavaScript console mode. Use console.log and thrown Error for assertions; QuickJS practice does not provide Node's require, filesystem, or test modules. Save source and actual output in the repository. Neither a screenshot of output nor a green local assertion automatically approves your project.

## Takeaways

Retrieval question: give one input that would pass a weak test suite but expose each of these bugs: returning any duplicate, returning an insertion index as a match, and mutating the input. Explain what observable result makes each test fail. The project rubric rewards reproducible evidence and accurate cost analysis, not the number of tests claimed.
