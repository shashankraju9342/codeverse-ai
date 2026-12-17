## Concept

A search tool needs a contract before it needs a clever algorithm. A contract states accepted inputs, the meaning of the result, and behavior when the input is invalid. Otherwise two implementations can disagree while both appear to work: one returns a value, another returns an index, and a third returns the last duplicate instead of the first. We will build toward a tool that returns the first matching index or -1 when a value is absent, without changing the caller's array.

Prerequisites: finish the three DSA introductory lessons. You should recognize a JavaScript function, return statement, comparison, and loop. In `for (let i = 0; i < a.length; i++)`, initialization happens once, the condition is checked before each iteration, and increment happens afterward. `a[i]` reads the value at position i. Index zero is the first position; length is the count, so length itself is not a valid element index.

Our domain is a dense array of finite numbers and a finite numeric target. Empty arrays, negative numbers, decimals, and duplicates are allowed. Strings, null, sparse holes, NaN, and infinities are rejected. Strict validation avoids accidentally treating text such as "4" as the number 4. This is a deliberate application contract, not a restriction on all JavaScript arrays.

## Worked example

This helper checks the array once. Throwing TypeError stops the current call; a caller may catch it and display a message. It does not convert invalid input silently.

```javascript
function validateNumbers(values) {
  if (!Array.isArray(values)) throw new TypeError("Expected an array");
  for (let i = 0; i < values.length; i++) {
    if (!Number.isFinite(values[i])) {
      throw new TypeError("Expected finite numbers");
    }
  }
}
const values = [12, -3, 12];
validateNumbers(values);
console.log(values.length, values[0], values[2]);
console.log(Number.isFinite("12"), Number.isFinite(12));
```

Expected output:

```text
3 12 12
false true
```

## State trace

Array.isArray succeeds. At i=0, values[0] is 12 and the finite check succeeds. At i=1 it sees -3; at i=2 it sees 12. Incrementing to 3 makes the loop condition false, so no fourth value is read. The function returns undefined implicitly because it is a validator, not a search. An empty array skips the loop and is valid. A hole is read as undefined and fails Number.isFinite, so this loop also rejects sparse arrays.

## Common mistakes

Mistake one: changing `<` to `<=` reads values[3], which is undefined, and rejects a valid array. Debug by writing the index and length before each access. Correct the bound, rather than ignoring the final error. An empty array is a particularly small counterexample: `0 <= 0` wrongly enters the loop.

Mistake two: using `Number(value)` to validate input accepts values the contract rejects, including an empty string converting to zero. Inspect the original type before any conversion. Keep Number.isFinite on the original value. Also avoid `values.every(Number.isFinite)` for this contract: every skips sparse holes, whereas the indexed loop visits every position.

## Practice

Guided: trace validation for [8, 0, -2], then [8, "0", -2]. Record the last index reached before returning or throwing. Hint: the second array stops at the string at index 1; a later valid value cannot repair an earlier failure. Repeat with [] and explain why no value access occurs.

Independent: use [6, 6, 9, -1] and a target of 6. Write the contract's expected first-match index and explain why returning the value 6 would be ambiguous. Submit the first required response below. In the second response, repair an inclusive upper bound for a different array variable. Then write a test for a one-hole array created by `Array(1)`; predict rejection before running it.

## Execution and feedback

Choose JavaScript console mode in the CodeVerse coding workspace to run these self-contained examples. It uses QuickJS for practice, not Node.js or a browser DOM. Alternatively save the example as search-practice.js and run `node search-practice.js` using a locally installed Node.js runtime. No package installation or network access is needed by the example. Response checks compare your submitted answer; running code does not award a grade. Code tasks and the module project require human review.

## Takeaways

Retrieval question: what is the difference between an empty array, a missing array, and an array containing undefined? Explain their outcomes under this contract without rerunning the example. A clear input domain makes later correctness claims testable and prevents a fast algorithm from silently answering a different question.
