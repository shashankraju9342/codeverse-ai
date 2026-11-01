## Concept: text is not automatically a number

A string, written str, is an ordered sequence of Unicode characters. Quotes delimit text in source code but are not part of the value. The text "12" might represent a quantity, room label or identifier. Its interpretation depends on the application contract. Converting every digit-looking field into an integer would destroy meaningful leading zeros in a postal code.

Python's input() returns a string. int() parses suitable whole-number text; float() parses suitable decimal text. Conversion creates a value without changing the original string. A failed conversion indicates invalid input: silently inventing zero is not validation. This module uses fixed inputs; later modules introduce exception handling for interactive programs.

Strings are immutable. Methods such as strip() return a new value, which must be stored or used. Indexing starts at zero. A slice includes its start and excludes its end. Accessing an invalid individual index raises IndexError, whereas an out-of-range slice can be empty.

## Worked example

A booking form sends a ticket count as text. Remove surrounding whitespace, convert once, calculate using integer cents and format the output.

~~~python
raw_quantity = " 3 "
quantity = int(raw_quantity.strip())
total_cents = quantity * 125
label = "Workshop"
print(label[:4])
print(f"Tickets: {quantity}; cents: {total_cents}")
print(raw_quantity == " 3 ")
~~~

The output is "Work", then "Tickets: 3; cents: 375", then "True". An f-string embeds values inside braces. This keeps presentation separate from arithmetic. The final comparison confirms that the original text was not mutated by cleaning or conversion.

## Common mistakes

int("3.5") raises ValueError. Replacing it with int(float("3.5")) silently discards a fraction and might hide an invalid whole-ticket request. "3" + "4" produces "34". bool("False") is true because nonempty strings are truthy: a textual yes/no field needs an explicit allowed-value rule. Never use eval() to parse user input.

## Practice

Repair an expression that adds 2 to the string "8". Clean " Ada " and compare the original and cleaned lengths. Decide whether the postal code "00712" should be converted to an integer and justify your answer from the data's purpose.

## Takeaways

Validate meaning before converting representation. String methods return values, slices exclude their stop, and explicit formatting makes mixed text-and-number output predictable.
