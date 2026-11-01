## From expressions to a small program

The receipt project combines the module's ideas. Start with fixed values so a keyboard-input problem cannot hide an arithmetic bug. Trace quantity, price_cents and total_cents by hand. Once those results agree, introduce text input and reject unsuitable values explicitly.

A function names a reusable group of statements. In Python, def starts its definition; the names in parentheses are parameters supplied by the caller. The indented body runs when the function is called. return sends a result back to the caller and ends that call. Printing a value displays it but does not return it for another calculation.

The following small helper handles one specific failure: text that cannot be parsed as an integer. try runs the indented conversion; except ValueError handles the documented conversion error. None is a distinct value used here to mean "no parsed count." It is different from the valid integer zero. The helper parses a representation; a separate booking rule still needs to reject zero, negative counts and quantities above capacity.

~~~python
def parse_count(raw):
    try:
        return int(raw.strip())
    except ValueError:
        return None

print(parse_count(" 3 "), parse_count("three"))
~~~

This prints 3 None. Call the helper with text from input() when you add the interactive step. Check whether the result is None before arithmetic; do not silently replace invalid input with zero. Keep this exception handler narrow so unrelated mistakes remain visible.

## Your implementation steps

Create receipt.py and implement the positive-count/capacity rule using the lesson's comparisons. Add a calculation using integer cents. Use quotient and remainder to separate whole currency units from remaining cents when formatting. Store two example booking dictionaries in a list, then explain why appending to that list changes its size.

Next add the input helper above and print an actionable message for each rejected input. Finally write a README containing the command to run your program, predicted versus observed results for every required test, and one bug you fixed. The scaffold intentionally leaves receipt calculation, capacity validation, storage and presentation for you to implement.

## Review before submission

Run empty text, decimal text, negative, zero, one, exact capacity and capacity-plus-one cases. Explain which layer rejects each input. A screenshot of a successful run alone does not demonstrate these requirements; submit repeatable evidence and your own reasoning.
