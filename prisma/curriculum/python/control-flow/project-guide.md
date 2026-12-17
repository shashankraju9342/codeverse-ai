## Extend your booking receipt

Workshop Booking CLI v2 keeps your original parsing helper, positive-count rule and integer-cent receipts. Complete the four lessons first, then implement a queue for multiple workshops. Work locally with Python 3.10 or newer. Keep booking.py and test_booking.py together in a project directory. A later module will teach packages; two files here are enough to keep tests separate from the program.

## Contract to implement

Use a catalog dictionary with trimmed, nonempty string IDs. Each record contains exactly capacity, remaining and price_cents, all plain nonnegative integers, with remaining no greater than capacity. Start python at capacity/remaining 4 and price 125; start web at capacity/remaining 2 and price 200. An empty catalog is valid. Malformed configuration raises ValueError; it is not a rejected customer booking.

parse_count(raw: str) -> int | None parses stripped integer text; empty, decimal and word inputs return None. Signed and zero values may parse but are rejected by the booking rule. validate_booking(quantity: object, remaining: int) -> tuple[bool, str] accepts only plain positive integers up to remaining. True, floats, text and None are not ticket quantities. A nonnegative plain integer remaining is required; otherwise raise ValueError.

book(catalog: dict, workshop: str, quantity: object) -> tuple[dict, dict] returns independent new state and a result containing exactly ok, reason, workshop, quantity, remaining and total_cents. Check unknown_workshop first, invalid_quantity second, insufficient_seats third. Otherwise use accepted. Rejecting never consumes seats or charges money. Unknown workshop results use remaining = None; known workshops use their current remaining count. Keep the submitted plain integer quantity in the result, including rejected zero/negative integers; use None for every non-integer quantity so results contain only scalar values and cannot alias mutable request objects. workshop must be a string; an empty string is unknown. All rejected results have total_cents = 0.

process_requests(catalog, requests) accepts a list of (workshop string, quantity) pairs. Malformed containers/pairs are outside this introductory function's precondition; customer quantity values inside a pair are validated. Return (new_catalog, results) in input order. Each request produces its own result, including rejections. Empty requests return an independent equal catalog and []. Preserve the input catalog and requests. Do not use mutable defaults or global booking balances.

format_receipt(result: dict) -> str returns readable text without changing state. For a successful python request of three seats, return "Booked python: 3 seat(s); total 3.75; remaining 1". For an excessive request, return "Rejected python: insufficient_seats". Format cents with two digits; label the total in currency units without assuming a currency symbol. The result is a snapshot at the time of that request.

## Starter and incremental build

Begin with the parse_count and format_receipt examples in Program Design. Use the signatures below to organize your implementation; pass deliberately does nothing, so replace each body before treating it as complete. Define all core functions above main, and call main only under if __name__ == "__main__" so importing the tests does not prompt for input.

```python
def book(catalog: dict, workshop: str, quantity: object) -> tuple[dict, dict]:
    # Validate/copy catalog; validate request; return fresh state and result.
    pass

def process_requests(catalog: dict, requests: list[tuple[str, object]]) -> tuple[dict, list[dict]]:
    # Carry the new state forward and retain each result in order.
    pass

def main() -> None:
    # Create the initial catalog here. Display available IDs.
    # Ask for workshop ID (quit ends the loop) and count text.
    # Strip the ID, parse the count, call book, then print format_receipt.
    # Keep looping after invalid requests; handle EOF as a clean exit.
    pass
```

First implement the pure functions and test fixed requests. Then add the terminal shell and run python booking.py. Blank or unknown workshop IDs are rejected, blank seat text is invalid, and quit ends the shell before asking for a count. A future file adapter will load/save the catalog at this boundary; this version is intentionally in memory.

## A first automated test

Copy this into test_booking.py once book exists. import loads your functions; unittest.TestCase supplies checking methods. Add new methods whose names begin with test_. Run python -m unittest -v from the project directory. This first test should fail against the unfinished starter.

```python
import unittest
from booking import book

class BookingTests(unittest.TestCase):
    def test_exact_capacity(self):
        catalog = {"python": {"capacity": 4, "remaining": 4, "price_cents": 125}}
        state, result = book(catalog, "python", 4)
        self.assertTrue(result["ok"])
        self.assertEqual(state["python"]["remaining"], 0)
        self.assertEqual(result["total_cents"], 500)
        self.assertEqual(catalog["python"]["remaining"], 4)

if __name__ == "__main__":
    unittest.main()
```

Where installed locally, python -m pytest -q can run these unittest tests too. There is no browser pytest runner or automatic Python grading in this module. Submit actual local command/version/output evidence and source; reviewers assess it alongside your explanation.

## Acceptance trace and independent extension

Process python:3, web:2, python:2, python:1, web:1 in order. Decisions must be accepted, accepted, insufficient_seats, accepted, insufficient_seats. Result remaining values are 1, 0, 1, 0, 0; totals are 375, 400, 0, 125, 0 cents. Both workshops end at zero. Earlier receipts must retain their earlier values. Repeat the whole batch from the original catalog and get the same results.

Independently add sql with capacity 1 and price 305 using data only. Process sql:1, python:4, sql:1 from fresh state. Expect acceptance, acceptance, rejection; web remains at two seats. Explain why no workshop-specific validation branch is needed. Include tests for this extension in your submission.

## Submission and review

Submit your repository, all four milestone checkboxes, a README with contracts and commands, at least eight meaningful automated tests, and one failing-before/passing-after bug explanation. Cover empty queues, empty/nonnumeric/decimal text, zero and negative requests, exact capacity, sold-out state, excess demand, unknown workshops, repeated bookings, cents formatting and shared-state isolation. Several cases may use one table-driven test, but every behavior needs an explicit expectation.

Correctness carries 40 points: ordered processing and independent capacities (20), consistent decisions/results (10), accurate receipts (10). Edge-case handling carries 25: invalid inputs (10), exact-full/sold-out/empty queues (10), independent repeated calls (5). Code organization carries 20: separate terminal I/O (10), contracts and explicit state ownership (10). Tests and explanation carry 15: reproducible boundary/regression evidence (10), explanation and third-workshop extension (5).

A reviewer records each category in feedback. Approval requires at least 80/100 and all ten required project behaviors demonstrated; missing tests, overbooking or shared-state corruption require revision. The platform stores approval and written feedback, not an automatically computed rubric score. Submitting is pending review and does not itself earn completion.

## Next module roadmap

1. Files, JSON, and exceptions: load and save the catalog with explicit failure handling.

2. Python modules, packages, and typing: organize the CLI and tests into a reusable package.

3. Iterators, generators, and decorators: process request streams and reusable behavior.

4. Profiling, performance, and async I/O: measure real workloads before optimizing.

5. Advanced Python application capstone: integrate reliable state, persistence and tests.

These are planned modules, not delivered content. Finishing this module does not complete the full Python course.

