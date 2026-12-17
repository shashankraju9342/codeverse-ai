## Concept: separate three kinds of work

Workshop Booking CLI v2 extends your original booking receipt. Keep its integer-cent arithmetic and inclusive capacity rule. Separate input parsing (turn text into values), booking rules (decide and update state), and output formatting (turn results into text). The terminal shell coordinates them. Tests should call these units without pretending to type at a terminal.

Represent the catalog as a dictionary keyed by workshop ID. Each record has capacity, remaining and price_cents. Capacity is the initial maximum; remaining changes after accepted requests. The contract requires plain nonnegative integers and 0 <= remaining <= capacity. IDs are nonempty strings without surrounding whitespace. For example, python has capacity 4 and price 125, while web has capacity 2 and price 200. A sold-out workshop is valid catalog data with remaining zero.

Separate a catalog precondition from customer validation. A negative catalog capacity is a configuration defect and should raise ValueError. A customer asking for zero seats is an ordinary rejection. Use a result dictionary with exactly ok, reason, workshop, quantity, remaining and total_cents on every normal return. Unknown workshops use remaining = None; every rejection has total_cents = 0. Document precedence: unknown workshop is checked before invalid quantity, then excessive quantity. This makes cases with several problems predictable.

## Worked example

This small adapter reuses the original parse_count idea and receipt arithmetic. It illustrates the boundaries; implement the state transition independently in the project. Whitespace is stripped from count text, signed integers are parsed, and the booking rule later rejects negative and zero values. Empty text, words and decimal text fail parsing. The parser's precondition is a string from input().

~~~python
def parse_count(raw: str) -> int | None:
    try:
        return int(raw.strip())
    except ValueError:
        return None

def format_receipt(result: dict) -> str:
    if not result["ok"]:
        return f"Rejected {result['workshop']}: {result['reason']}"
    cents = result["total_cents"]
    return (f"Booked {result['workshop']}: {result['quantity']} seat(s); "
            f"total {cents // 100}.{cents % 100:02d}; "
            f"remaining {result['remaining']}")

print(parse_count(" 3 "), parse_count(""), parse_count("2.5"))
receipt = {"ok": True, "reason": "accepted", "workshop": "python",
           "quantity": 3, "remaining": 1, "total_cents": 375}
print(format_receipt(receipt))
print(receipt["remaining"])
~~~

Expected output:

```text
3 None None
Booked python: 3 seat(s); total 3.75; remaining 1
1
```

format_receipt returns text; the caller decides whether to print, save, or send it. The two-digit format :02d pads five cents as 05. Integer arithmetic preserves the earlier money model without introducing floating-point rounding.

## Refactor a monolithic script

Begin with the familiar script that calls input, converts a count, checks a comparison, subtracts seats, calculates cents and prints a receipt in one loop. First extract parse_count and verify its behavior. Next extract validate_booking from lesson 2. Then create book(catalog, workshop, quantity), returning (new_catalog, result). Finally extract format_receipt and leave input/print in main. After each extraction, compare a fixed input sequence with the original behavior; intentional fixes, such as accepting exact capacity, need separate regression tests.

book should return a fresh outer dictionary and fresh workshop records. catalog.copy() alone copies only the outer container: nested records remain shared. Because the records here contain only integer fields, {name: record.copy() for name, record in catalog.items()} is sufficient. If records later contain lists or other nested mutable objects, revisit that copying policy. Do not use one shared template record for multiple workshops.

process_requests(catalog, requests) repeatedly calls book with the latest state and appends one fresh result per request. An empty list returns an equal but independent catalog and an empty result list. The original catalog and request list remain unchanged. Receipts describe remaining seats immediately after each request, not the final seats after the whole batch; store numbers in results, not references to mutable records.

## Common mistakes

If process_requests always calls book with the original catalog, repeated bookings never consume earlier seats. If every appended result is the same dictionary, earlier receipts change when the next request is processed. If formatting subtracts seats, printing twice reserves twice. These are design defects that disappear when responsibilities and state ownership are explicit.

Do not add JSON or file access inside the booking rule. A later load_catalog function can return this dictionary, and save_catalog can persist the returned state. For now everything is in memory and restarting resets it. This boundary prepares persistence without claiming to implement durability or concurrent customer safety.

## Practice

Guided: label each statement in your v1 script as parsing, rule, state update, or presentation. Extract one function at a time. Hint: input() and print() should remain only in the shell; multiplication and formatting should be callable directly.

Independent: implement book and process_requests for two workshops. Trace python:3, web:2, python:2, python:1, web:1 from capacities four and two. Explain why python:1 succeeds even after python:2 fails. Supply an input/output diagram in a comment, your functions, and non-mutation checks in the reviewed exercise. Add a third workshop through catalog data only, without another branch in the rule.

## Takeaways

Separate parsing, decisions, state transitions, and presentation. Copy nested records deliberately, preserve a receipt snapshot per request, and pass updated state forward. A clean boundary today makes later persistence possible without rewriting the booking rule.
