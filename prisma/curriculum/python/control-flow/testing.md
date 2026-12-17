## Concept: a passing program needs a testable claim

Debugging begins with an expected result, a reproducible failing case and a hypothesis. Reduce a large booking queue to the smallest sequence that still fails. Inspect the before and after state. Change one cause, rerun the failing test, and keep that test as a regression check. Printing values helps diagnose a failure but does not check future runs automatically.

An assertion compares actual behavior with an expectation and raises AssertionError when the expectation is false. Successful assertions are silent. Use assertions in tests, not to reject customer input: Python's optimized mode can remove ordinary assert statements. Production validation needs explicit branches such as the validator in lesson 2. Do not run an assert-based test script with python -O.

Boundary value analysis chooses cases on either side of a rule. At remaining = 3, test -1, 0, 1, 3 and 4; at remaining = 0, test 1 and 0. Zero is never an accepted booking, even at zero capacity. Also check malformed text at the parser, an unknown workshop, empty requests, repeated requests and independent workshop balances. A boundary is defined by the contract, not by whichever output the current implementation happens to produce.

## Worked example

This intentionally small local test runner needs no packages. Its validator assumes remaining meets the precondition, so the tests focus on customer quantities. In the project, retain the explicit catalog and remaining precondition checks as well.

~~~python
def validate_booking(quantity: object, remaining: int) -> tuple[bool, str]:
    if type(quantity) is not int or quantity <= 0:
        return False, "invalid_quantity"
    if quantity > remaining:
        return False, "insufficient_seats"
    return True, "accepted"

cases = [(-1, 3, False), (0, 3, False), (1, 3, True),
         (3, 3, True), (4, 3, False), (1, 0, False),
         (0, 0, False), (True, 3, False)]
for quantity, remaining, expected in cases:
    ok, reason = validate_booking(quantity, remaining)
    assert ok is expected, (quantity, remaining, reason)
assert validate_booking(3, 3)[1] == "accepted"
assert validate_booking(4, 3)[1] == "insufficient_seats"
print("8 boundary cases passed")
~~~

Expected output:

```text
8 boundary cases passed
```

## Automated unit tests locally

Save your project functions in booking.py and tests in test_booking.py. Python's built-in unittest runs with python -m unittest -v. A test method belongs to a class inheriting unittest.TestCase, starts with test_, and can call self.assertEqual(actual, expected). Construct a fresh catalog in setUp for each test. The project guide supplies a runnable example and names the cases you must add.

Where pytest is installed locally, run python -m pytest -q. It discovers test_ functions with plain assert and also runs unittest TestCase tests. To install it in a local virtual environment, use python -m venv .venv, then .venv\Scripts\python -m pip install pytest on Windows or .venv/bin/python -m pip install pytest on macOS/Linux. Use that same environment's interpreter with -m pytest -q. If installation is unavailable, the built-in unittest route remains sufficient.

CodeVerse saves drafts and accepts submissions for human review. This module does not provide browser-based pytest execution or automatic Python project grading. A playground run, where a Python runtime is configured, is distinct from executing a multi-file test suite. Record the actual local command, runtime version and output in your README; do not report predicted output as an observed run.

## Common mistakes and distinguishing failures

A rejection result for an excessive booking is expected behavior. A test should assert ok is False, its reason is insufficient_seats, total_cents is zero and state is unchanged. It should not deliberately fail merely because the booking was rejected. An unexpected traceback, a wrong remaining count, or an accepted zero is a defect. Invalid catalog configuration is an expected exception only when testing that precondition explicitly.

To expose an off-by-one bug, temporarily change quantity > remaining to quantity >= remaining: the exact-capacity test must fail. To expose mutation, replace the nested copy with catalog.copy(): assert both equality of the input to its snapshot and identity independence of returned records. Equality alone after a rejected request can miss aliasing; mutate the returned record and confirm the input stays unchanged. To expose a loop that resets capacity, book two seats twice from capacity three and expect the second request to fail.

Do not derive expected results by calling the same function twice, share one mutable fixture across tests, or catch every exception and report success. A test suite is persuasive when it detects plausible wrong implementations. Fix the implementation after each temporary mutation and rerun the suite.

## Practice

Guided: write a test that accepts exactly three of three seats and verifies remaining zero, then rejects one more. State which comparison bug it detects. Next write a test for [] that checks no results and no input mutation. Hint: [] is a valid batch, not an invalid customer request.

Independent: submit at least eight automated tests spanning parsing, signed/zero quantities, exact capacity, sold out, repeated bookings, unknown workshops, empty queues, independent state and receipt cents. Include one failing-before/passing-after regression and an explanation of expected rejection versus defect. Add a third workshop and show that its balance remains independent. Supply honest local execution evidence for review.

## Takeaways

Choose expected outcomes from contracts, test the boundaries and state transitions, and verify unchanged inputs. Use unittest without extra dependencies or pytest where available locally. Automated evidence and independent explanation support review; simply executing a program is not a grade.
