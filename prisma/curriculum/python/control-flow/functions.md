## Concept: functions make promises

The earlier valid_booking exercise encoded a comparison. A function gives that rule a name, lets several callers reuse it, and gives tests a small unit to check. def defines the function; calling it executes its indented body. Parameters are the local names in the definition. Arguments are the actual values supplied by a caller, either positionally or by keyword. return ends the call and sends a value back; print writes terminal output and does not substitute for returning a result.

A contract states what inputs mean and what the caller may rely on afterward. Preconditions describe the valid calling context; postconditions describe the result. For validate_booking, remaining must be a nonnegative plain integer representing current seats. quantity is untrusted and may be any object. The function always returns a (bool, str) pair. Accepted requests have reason accepted. Rejected requests have a specific reason. It does not print and does not change remaining.

Type hints describe intended values for readers and tools; Python does not enforce them at runtime. In quantity: object, object means any Python value is admitted for inspection. tuple[bool, str] means a two-item tuple containing a boolean and a string. type(quantity) is int deliberately excludes True and False: Python booleans are subclasses of int, but a truth value is not a ticket count in this contract.

## Worked example

Keep the inclusive booking boundary. Unpack the returned pair into two local names. The print calls belong to the demonstration caller, outside the validator.

~~~python
def validate_booking(quantity: object, remaining: int) -> tuple[bool, str]:
    if type(remaining) is not int or remaining < 0:
        raise ValueError("remaining must be a nonnegative integer")
    if type(quantity) is not int:
        return False, "invalid_quantity"
    if quantity <= 0:
        return False, "invalid_quantity"
    if quantity > remaining:
        return False, "insufficient_seats"
    return True, "accepted"

remaining = 3
for quantity in [3, 0, 4, "2", True]:
    ok, reason = validate_booking(quantity, remaining=remaining)
    print(ok, reason)
print("unchanged", remaining)
~~~

Expected output:

```text
True accepted
False invalid_quantity
False insufficient_seats
False invalid_quantity
False invalid_quantity
unchanged 3
```

This example validates each quantity against the same three seats; it does not reserve them. The next lesson will explicitly apply an accepted result to produce new state. Keeping validation separate prevents a check from accidentally charging or reserving twice.

## Preconditions, postconditions and failure

The ValueError identifies a broken calling contract, such as remaining = -2. Negative customer quantities are expected invalid requests and return a normal rejection. This distinction helps a caller handle ordinary customer mistakes without hiding a programmer's defect. raise stops execution with an exception; the previous parse_count helper already showed a narrow exception handler. Detailed exception design belongs to the next module.

A function that reaches its end without return implicitly returns None. If one branch returns False, another returns a tuple, and another falls through, the caller cannot reliably unpack the result. Silent failure also happens when a validator only prints an error: the caller gets None regardless of what appeared on screen. Return one documented shape on every normal path and keep exceptions limited to broken preconditions.

A pure function depends only on its arguments and returns a result without observable changes outside the call. Terminal output, file writes, and changing a caller's dictionary are side effects. Local variable assignment is fine. A parameter name is local, but it can still refer to the same mutable dictionary as the caller, so local scope alone does not guarantee purity.

## Common mistakes

Assigning remaining inside a function creates a local binding; it does not update an unrelated global variable with the same name. Reading and writing a global seat counter couples all workshops and makes test order matter. Pass remaining in and return a result instead. Avoid default parameters such as requests=[]: that one list is created at definition time and reused across calls. Use an explicit list argument or None and construct a fresh list inside.

Do not convert arbitrary values using int inside the validator. int(2.8) truncates and int(True) yields one, silently changing a request. Parsing text and checking business rules have different responsibilities. Keep them separate so a rejected value retains its meaning.

## Practice

Guided: write the contract for receipt_total(quantity: int, price_cents: int) -> int. Both inputs must be plain integers, quantity positive and price nonnegative. Return their product without printing. Trace receipt_total(3, 125). Hint: 375 is the result; "3.75" is presentation, which belongs elsewhere.

Independent: implement validate_booking from the contract without copying the worked example. Return the same pair for every valid call, including sold-out state. Test -1, 0, 1, exact capacity, capacity plus one, "2", 2.0, True and None. Check that capturing output yields an empty string. Explain why a failed precondition differs from a rejected customer request. Submit the implementation and checks for human review.

## Takeaways

Parameters bring values in; return values carry decisions out. Type hints explain a contract but runtime checks enforce untrusted input rules. Consistent results, explicit failure reasons, and no hidden shared state make functions reusable and testable.
