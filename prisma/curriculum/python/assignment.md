## Concept: a program changes values

A program transforms information. A shopping receipt transforms quantities and prices into a total. Python is useful for automation, data analysis and web services because its notation expresses these transformations with relatively little setup. A variable gives a value a useful name; it is not a spreadsheet formula that continually recalculates itself.

Install a supported Python 3 release from python.org. In a terminal, check "python --version"; some systems use "python3" or "py". Save a file named receipt.py and run "python receipt.py". Do not name your file string.py or another standard-library module name. The interactive prompt evaluates instructions immediately, while a script saves a repeatable sequence. Do not copy prompt characters such as >>> into the file. This platform saves your work but does not execute arbitrary Python on its web server.

An object has a value and a type. The integer 3 represents a whole number; the string "3" represents text. Assignment evaluates the right-hand expression, then binds the left-hand name to the result. Names are case-sensitive: item_count and Item_count differ. Prefer names that communicate purpose and units.

## Worked example

Before running this program, draw a table of names and current values. Update the table after each assignment.

~~~python
unit_price = 120
quantity = 3
total = unit_price * quantity
quantity = 4
print(total)
print(unit_price * quantity)
~~~

The output is 360, then 480. The name total still refers to the earlier result. Rebinding quantity does not rerun the earlier multiplication. In an ordering application, calculate a new total after changing a quantity rather than displaying an old subtotal.

## Common mistakes

"quantity = quantity + 1" reads the old value first and raises NameError if no quantity exists yet. Assignment uses =; comparison uses ==. Printing "total" with quotes displays the word, not its value. Avoid overwriting built-ins such as list and str with your own names.

## Practice

Trace "first = 8; second = first; first = 2; print(second)". Explain why second is still 8. Write a script that calculates the minutes in two hours, predict its output, then change the input to five hours and rerun the entire script.

## Takeaways

Assignment changes a binding after evaluating an expression. Later reassignments do not retroactively update stored results. A trace table makes execution order concrete and helps you diagnose stale calculations.
