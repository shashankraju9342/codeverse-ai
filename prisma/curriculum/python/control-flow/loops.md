## Concept: a booking is a state transition

In the booking receipt exercise you accepted one positive quantity up to the available seats. Now several customers arrive in order. Each accepted request changes the remaining seats for the next customer. Rejected requests must leave them unchanged. The order matters: with four seats, requests for three and then two accept only the first request.

A for loop visits each element of an iterable. Prefer it for a known collection of requests: Python advances to the next element for you and stops when the collection ends. A while loop repeats while a condition is true. Use it when termination depends on state, such as a customer typing quit. For either loop, identify what changes and why the loop eventually stops.

range(4) produces 0, 1, 2, 3: its stop is excluded. range(1, 4) produces 1, 2, 3. enumerate(requests, start=1) supplies both a human-readable request number and a value, without maintaining a separate counter. List indices still start at zero. Iterating a dictionary directly gives keys; workshops.items() supplies each key and value. Avoid changing a dictionary's size during iteration.

continue skips the rest of the current iteration; break exits the nearest loop entirely. Rejecting one request normally calls for continue, because a later smaller request might fit. Breaking after an excessive request would lose valid business. Even when one workshop is sold out, a sequence containing other workshops should continue.

## Worked example

Run this locally with Python 3.10 or newer. Predict each line first. The rule is the same inclusive boundary from the earlier Conditions lesson.

~~~python
remaining = 5
requests = [2, 0, 4, 3, 1]
for number, quantity in enumerate(requests, start=1):
    if quantity <= 0 or quantity > remaining:
        print(number, "rejected", remaining)
        continue
    remaining -= quantity
    print(number, "accepted", remaining)

workshops = {"python": remaining, "web": 2}
for name, seats in workshops.items():
    print(name, seats)

index = 0
commands = ["book", "skip", "quit", "book"]
while index < len(commands):
    command = commands[index]
    index += 1
    if command == "quit":
        break
    if command == "skip":
        continue
    print("command", index, command)
print("range", list(range(1, 4)))
~~~

Expected output:

```text
1 accepted 3
2 rejected 3
3 rejected 3
4 accepted 0
5 rejected 0
python 0
web 2
command 1 book
range [1, 2, 3]
```

## State trace and termination

Start with remaining = 5. Request 1 consumes two seats, leaving three. Request 2 is zero and leaves three. Request 3 wants four, so it also leaves three. Request 4 asks for exactly three and leaves zero. Request 5 cannot be accepted. At every iteration, remaining equals the original capacity minus the sum of accepted quantities, and it stays between zero and capacity. This statement is a loop invariant: a property preserved by every step.

The while loop increments index before any continue. On each iteration it consumes one command, so len(commands) - index decreases until the loop ends, unless quit ends it earlier. Moving the increment below the skip branch makes the loop repeat skip forever. Using index <= len(commands) instead of < would eventually read beyond the list if no quit command arrived.

## Common mistakes

Subtracting seats before validation lets rejected requests corrupt state. Resetting remaining to capacity inside the loop forgets previous bookings. Using quantity < remaining rejects an exactly-full booking. Returning or breaking on the first invalid request prevents later requests from being considered. These bugs can produce plausible output on one normal example; use a mixed sequence to expose them.

Do not remove items from the requests list while iterating it: shifting positions can skip a request. Retain input order and collect results in a fresh list. A counter for accepted bookings counts customers, whereas accepted seats sums quantities; they are different measurements.

## Practice

Guided: trace capacity 4 with requests [1, 5, 0, 3]. Write request number, quantity, before, decision and after for every row. Hint: only the first and last requests change state. Then repair a while loop whose counter update occurs after continue. Explain the decreasing quantity that proves termination.

Independent: implement process_counts(capacity, requests) returning the final remaining seats and a list of booleans, one per request. For now its contract accepts a nonnegative integer capacity and a list of integer quantities. Do not print or mutate requests. Check [], [-1, 0], [4, 1] and [5, 1] at capacity 4. Add a dictionary of two workshops and explain why each needs its own remaining value. Submit code and your trace in the reviewed exercise.

Retrieval: why was bool("False") true in the conversion lesson? A nonempty string is truthy, so a text response cannot stand in for a parsed booking decision.

## Takeaways

A reliable loop preserves an explicit state rule and makes measurable progress toward termination. Exact capacity is valid; one rejected request does not end the queue. Use for for collections, enumerate for labels, and a carefully advanced while loop for condition-driven repetition.
