"""Instructor reference: Workshop Booking CLI v2 (Python 3.10+).

Core functions return fresh state and never perform terminal I/O.
Catalog records contain only capacity, remaining and price_cents integers.
"""


def parse_count(raw: str) -> int | None:
    try:
        return int(raw.strip())
    except ValueError:
        return None


def validate_booking(quantity: object, remaining: int) -> tuple[bool, str]:
    if type(remaining) is not int or remaining < 0:
        raise ValueError("remaining must be a nonnegative integer")
    if type(quantity) is not int or quantity <= 0:
        return False, "invalid_quantity"
    if quantity > remaining:
        return False, "insufficient_seats"
    return True, "accepted"


def copy_catalog(catalog: dict) -> dict:
    """Validate configuration, then copy each integer-only workshop record."""
    if type(catalog) is not dict:
        raise ValueError("catalog must be a dictionary")
    copied = {}
    for name, record in catalog.items():
        if type(name) is not str or not name or name != name.strip():
            raise ValueError("workshop IDs must be nonempty, trimmed strings")
        if type(record) is not dict or set(record) != {"capacity", "remaining", "price_cents"}:
            raise ValueError("workshop needs capacity, remaining and price_cents")
        if any(type(value) is not int or value < 0 for value in record.values()):
            raise ValueError("catalog values must be nonnegative integers")
        if record["remaining"] > record["capacity"]:
            raise ValueError("remaining exceeds capacity")
        copied[name] = record.copy()
    return copied


def book(catalog: dict, workshop: str, quantity: object) -> tuple[dict, dict]:
    """Return (fresh catalog, fresh result); workshop must be a string.

    Rejection precedence: unknown workshop, invalid quantity, insufficient seats.
    Empty catalog and empty workshop string are permitted (unknown workshop).
    """
    state = copy_catalog(catalog)
    if type(workshop) is not str:
        raise ValueError("workshop must be a string")
    result = {
        "ok": False, "reason": "unknown_workshop", "workshop": workshop,
        "quantity": quantity if type(quantity) is int else None,
        "remaining": None, "total_cents": 0,
    }
    if workshop not in state:
        return state, result
    record = state[workshop]
    ok, reason = validate_booking(quantity, record["remaining"])
    if ok:
        record["remaining"] -= quantity
        result["total_cents"] = quantity * record["price_cents"]
    result.update(ok=ok, reason=reason, remaining=record["remaining"])
    return state, result


def process_requests(catalog: dict, requests: list[tuple[str, object]]) -> tuple[dict, list[dict]]:
    """Requests must be a list of (workshop string, quantity) pairs in arrival order."""
    state = copy_catalog(catalog)
    results = []
    for workshop, quantity in requests:
        state, result = book(state, workshop, quantity)
        results.append(result)
    return state, results


def format_receipt(result: dict) -> str:
    """Precondition: result follows the book result contract."""
    if not result["ok"]:
        return f"Rejected {result['workshop']}: {result['reason']}"
    cents = result["total_cents"]
    return (f"Booked {result['workshop']}: {result['quantity']} seat(s); "
            f"total {cents // 100}.{cents % 100:02d}; "
            f"remaining {result['remaining']}")


def main() -> None:
    state = {
        "python": {"capacity": 4, "remaining": 4, "price_cents": 125},
        "web": {"capacity": 2, "remaining": 2, "price_cents": 200},
    }
    print("Workshops: " + ", ".join(state))
    print("Enter workshop ID, or quit. Counts must be positive whole numbers.")
    while True:
        try:
            workshop = input("Workshop: ").strip()
            if workshop == "quit":
                break
            quantity = parse_count(input("Seats: "))
        except EOFError:
            break
        state, result = book(state, workshop, quantity)
        print(format_receipt(result))


if __name__ == "__main__":
    main()
