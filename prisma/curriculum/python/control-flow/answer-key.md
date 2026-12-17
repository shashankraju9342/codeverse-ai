# Instructor and reviewer key

This file is repository guidance, not a public lesson or project brief. Exercise references are stored in private fields by the seed and released through the existing passed-exercise endpoint. Quiz keys live in activities.ts and remain server-side. Accept equivalent implementations that satisfy the documented contract; exact-response tasks use only the requested answer format.

## Loops and Program State

Guided trace at capacity 4:

| Request | Before | Decision | After |
| --- | --- | --- | --- |
| 1 | 4 | accepted | 3 |
| 5 | 3 | rejected | 3 |
| 0 | 3 | rejected | 3 |
| 3 | 3 | accepted | 0 |

The while guard is `index < len(requests)` and the index must advance on every non-breaking path, including paths that continue. `len(requests) - index` is a decreasing nonnegative count at each guard evaluation. `range(1, 4)` has three values. Iterating dictionary `.items()` returns key/value pairs, while direct iteration returns keys.

Independent process_counts cases at capacity 4: `[] -> (4, [])`; `[-1, 0] -> (4, [False, False])`; `[4, 1] -> (0, [True, False])`; `[5, 1] -> (3, [False, True])`. The last case detects breaking on rejection. Require original requests unchanged, initial capacity outside the loop, and one decision per input. The function reference is in activities.ts.

## Functions and Contracts

`receipt_total(3, 125)` returns 375. Its preconditions are positive plain integer quantity and nonnegative plain integer price; postcondition is their integer product, without stdout or input mutation. A defensively checked implementation is:

```python
def receipt_total(quantity: int, price_cents: int) -> int:
    if type(quantity) is not int or quantity <= 0:
        raise ValueError("quantity must be a positive integer")
    if type(price_cents) is not int or price_cents < 0:
        raise ValueError("price_cents must be a nonnegative integer")
    return quantity * price_cents
```

Missing return gives None. Printing a reason does not meet a promised tuple return. Type hints do not enforce runtime values. With remaining 3: -1/0/True/None/2.0/"2" return `(False, "invalid_quantity")`; 1 and 3 return `(True, "accepted")`; 4 returns `(False, "insufficient_seats")`. At remaining zero, 1 is insufficient and 0 is invalid. Negative or non-integer remaining raises ValueError because it violates configuration preconditions. No validator call prints. See reference/booking.py for the complete checked implementation.

## Program Design

Input/strip/int belong to parsing; quantity validation and capacity subtraction belong to the core; multiplication determines the booking total; cents formatting and readable messages belong to presentation; input/print are shell effects. The parser returns None for empty/whitespace/decimal/word text; it may return signed or zero integers, which the core then rejects.

For python:3, web:2, python:2, python:1, web:1, decisions are `[True, True, False, True, False]`, remaining snapshots `[1, 0, 1, 0, 0]`, and totals `[375, 400, 0, 125, 0]`. Both final balances are zero and original balances remain four and two. The rejected python:2 must not prevent python:1. Shallow-copy prediction is 3, because nested dictionaries alias. Copy every integer-only workshop record, create each result anew and carry new state forward. Rejecting and empty queues must return independently mutable catalog records too.

Result keys are exactly ok, reason, workshop, quantity, remaining, total_cents. Unknown IDs, including empty ID, take precedence, retain plain integer quantities (otherwise use None), return remaining None and zero total. Known invalid quantities take precedence over sold out; otherwise an excessive quantity returns insufficient_seats. A broken catalog raises ValueError. The documented request container and pair structure are preconditions, not a demand to silently normalize arbitrary nested objects.

## Debugging and Automated Testing

The strict-comparison bug is revealed by requesting 3 with 3 remaining. Repeated `[2, 2, 1]` at capacity 3 yields `True,False,True`. An excessive request is an expected rejection; the test passes when it verifies false, the reason, zero total and unchanged state. AssertionError for a wrong expectation or an unexpected runtime error identifies a defect in code or test.

Minimal regression for exact-full: request four from four, expect success and remaining zero, then request one and expect insufficient_seats. Minimal reset regression: request two twice from capacity three and expect only the first success. Minimal mutation regression: snapshot input, call book, verify input equality, mutate a returned nested record, then verify input again. Also check each result has a unique identity and earlier receipt amounts survive later requests. Avoid shared test fixtures and expected values computed by the implementation under test.

reference/test_booking.py has 14 automated unittest methods; locally installed pytest can discover the same suite. Run from reference with `python -m unittest -v`. Maintainers can run `npm run check:python-booking` to execute the allowlisted suite, verify CLI output, and confirm tests catch three deliberate mutations. These commands run repository-authored code on the host, never arbitrary learner submissions.

## Assessment key (positions 1–12)

1. 3 — excluded range stop.
2. 0 — reject four between accepting two and three.
3. Option 1 — counter fails to advance.
4. Option 2 — consistent pair on all normal paths.
5. None — implicit return.
6. Option 3 — hints do not validate at runtime.
7. Option 2 — persistence at the boundary.
8. 0 — nested object shared by shallow copy.
9. Option 3 — neither zero nor one accepted when sold out.
10. Option 1 — expected rejection is passing behavior.
11. 0 — no requests, no results.
12. Option 2 — actual local test output with human review.

Quiz option numbers here are one-based; the stored correct indices are zero-based. Pass is nine of twelve, equally weighted; no partial or negative marks.

## Project review

Compare behavior against reference/booking.py and the acceptance trace, not code style identity. Require two initial workshops, ten brief requirements, consistent snapshots, genuine automated tests and no input/print/file effects in core functions. Third-workshop extension: sql capacity 1, price 305; sql:1, python:4, sql:1 yields accepted, accepted, insufficient_seats and totals 305, 500, 0. web remains at two.

Score correctness /40, edge cases /25, organization /20, tests and explanation /15 using the project guide's subcriteria. Record the breakdown and evidence in feedback. Approve at 80 or more only if all required behaviors are met. Overbooking, input mutation, missing automated tests or invented execution evidence require revision regardless of total. Numeric scoring is a reviewer procedure; the platform persists feedback and boolean approval. Do not claim that browser pytest ran, or execute untrusted submissions on the application host.

