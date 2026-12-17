// Test/reviewer fixture only. Never imported by app, components, or public content.
export const bookingSolution = `remaining = int(input())
requests = [int(value) for value in input().split()]
for seats in requests:
    if 0 < seats <= remaining:
        remaining -= seats
        print("accepted", seats)
    else:
        print("rejected", seats)
print("remaining", remaining)
`;
export const vanSolution = `remaining = int(input())
weights = [int(value) for value in input().split()]
loaded = 0
for weight in weights:
    if 0 < weight <= remaining:
        remaining -= weight
        loaded += 1
print("loaded", loaded)
print("remaining", remaining)
`;
