## Concept: decisions need boundary tests

A boolean represents True or False. Comparisons such as <, >=, == and != ask questions about values. The operators and, or and not combine conditions. An if statement uses an expression's truth value to select an indented block. Write the rule in words first: a valid booking has a positive quantity that does not exceed remaining capacity.

The operators and and or short-circuit: the second operand is evaluated only when needed. They return an operand, which is not necessarily boolean. In this module, combine comparisons so the operands already express true/false propositions. Parentheses can improve readability even when precedence would make them optional.

Debugging gathers evidence. State the expected behavior, reproduce the smallest failing case, inspect relevant values and test one hypothesis. A syntax error prevents parsing; a runtime exception happens during execution; a logic error can produce plausible but wrong output without raising anything. A successful run alone is not a correctness test.

## Worked example

This booking rule excludes zero and permits exactly the remaining capacity. Assertions document those boundaries during development.

~~~python
capacity = 4
quantity = 3
can_book = 0 < quantity <= capacity
if can_book:
    print("Booking accepted")
else:
    print("Choose an available positive quantity")
assert (0 < 0 <= capacity) is False
assert (0 < 4 <= capacity) is True
assert (0 < 5 <= capacity) is False
~~~

Only "Booking accepted" is printed. Successful assertions produce no output. They are useful tests, but not production input validation: Python can disable them. Your mini-project must report invalid quantities through explicit checks.

## Common mistakes

"quantity == 1 or 2" is effectively "(quantity == 1) or 2", making it truthy for every quantity. Compare both operands or use membership. Replacing and with or in a range check can admit almost every input. Use == for ordinary value equality; is checks object identity. Indentation determines which instructions belong to a branch.

## Practice

Debug "valid = quantity > 0 or quantity <= capacity" using -1, 0, 1, 4 and 5. Record expected and actual truth values. Add a sold-out case with capacity zero. For interview practice, explain why these cases reveal more than repeating the same ordinary input five times.

## Takeaways

Translate rules into explicit comparisons and test their boundaries. Truthiness, short-circuiting and identity are distinct ideas. A good fix includes a regression test that fails with the old bug.
