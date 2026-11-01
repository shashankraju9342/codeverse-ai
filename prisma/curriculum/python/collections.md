## Concept: organize related values

One variable per learner becomes awkward as a class grows. A list holds an ordered, mutable sequence; a tuple holds an ordered sequence whose element references cannot be reassigned. A dictionary maps unique keys to values. A set holds distinct hashable elements and supports membership tests. Choose the structure according to the operations and meaning you need.

A list uses zero-based indexes. append() adds an item; len() reports its size. Dictionaries use keys, not ordinal positions. Reading a missing key with square brackets raises KeyError. get(key, default) helps when absence has a legitimate meaning, but should not hide missing mandatory data.

Assignment and mutation interact. Assigning a list to another name does not copy the list. Both names refer to one object. A shallow copy creates a new outer list; nested objects may remain shared. Here we use flat lists so that the distinction is visible without introducing recursive copying.

## Worked example

A roster alias sees changes to the original. A separate outer list can be extended independently.

~~~python
roster = ["Ada", "Lin"]
alias = roster
alias.append("Sam")
separate = roster.copy()
separate.append("Jo")
seats = {"morning": 3, "afternoon": 2}
topics = {"python", "python", "testing"}
print(len(roster), len(separate))
print(seats["morning"])
print(len(topics))
~~~

The output is "3 4", then "3", then "2". A repeated set item was deduplicated. Do not rely on a set's displayed order; compare membership or sort for presentation. Dictionaries preserve insertion order, but meaningful keys remain important.

## Common mistakes

"items = items.append(value)" replaces the list reference with None because append mutates and does not return the list. roster[len(roster)] is off by one. Reusing a dictionary key replaces the earlier value. A tuple can contain a mutable object, so it does not imply deep immutability.

## Practice

Build a list of three study topics and a dictionary mapping each topic to planned minutes. Check a key and sum the values. Then trace two names bound to one list and predict which names observe an append. Explain why a set might be better for asking whether a topic was already visited.

## Takeaways

Collections encode relationships. Distinguish indexes from keys and mutation from rebinding. Trace shared objects before trying a random fix for an unexpected change.
