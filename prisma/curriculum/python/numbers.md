## Concept: choose a numeric representation

Python's int represents whole numbers, including zero and negatives. Its size grows within available memory. A float is a finite-precision binary approximation to a real number. Use an integer for a count of seats and a float for an approximate temperature. Types do not record units: names such as distance_km prevent mistakes that the language cannot detect.

The operators +, - and * add, subtract and multiply. / performs true division and produces a float for integer operands. // floors the quotient toward negative infinity. % gives the corresponding remainder. ** computes a power. Parentheses make grouping explicit; multiplication and division bind more tightly than addition and subtraction.

## Worked example

Seventeen learners need tables with three seats each. A full-table count, a remainder and the number of tables to book answer three different questions.

~~~python
learners = 17
seats_per_table = 3
full_tables = learners // seats_per_table
remaining = learners % seats_per_table
tables_to_book = (learners + seats_per_table - 1) // seats_per_table
print(full_tables, remaining, tables_to_book)
print(-7 // 3, -7 % 3)
~~~

The first line is "5 2 6"; the second is "-3 2". Floor division is not truncation toward zero. For a nonzero divisor b, the identity a == (a // b) * b + a % b helps check the result. The booking shortcut assumes nonnegative learners and positive seats: document that contract instead of applying the formula to arbitrary inputs.

An introductory strategy for money is storing the smallest whole unit. Three items at 125 cents each cost exactly 375 cents. Formatting a price is separate from calculating it. Later work introduces Decimal and explicit rounding policies for more complicated monetary requirements.

## Common mistakes

Division by zero raises ZeroDivisionError; using // does not fix it. Binary floats cannot represent every decimal exactly, so 0.1 + 0.2 == 0.3 is false. Use a justified tolerance for approximate measurements. Python's ^ means bitwise exclusive-or, not exponentiation.

## Practice

Predict 2 + 3 * 4 and (2 + 3) * 4. Calculate full minutes and remaining seconds in 125 seconds. Test zero and an exact multiple of 60. Explain what changes if your duration is measured in milliseconds.

## Takeaways

Choose types and units before operators. Quotients, floors and remainders solve different problems. Explicit assumptions and boundary cases are part of a correct arithmetic solution.
