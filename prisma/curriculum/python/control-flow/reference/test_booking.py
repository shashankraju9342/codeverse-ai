"""Local automated reference tests; also discoverable by locally installed pytest."""
from contextlib import redirect_stdout
from copy import deepcopy
from io import StringIO
import unittest

from booking import book, copy_catalog, format_receipt, parse_count, process_requests, validate_booking


class BookingTests(unittest.TestCase):
    def setUp(self):
        self.catalog = {
            "python": {"capacity": 4, "remaining": 4, "price_cents": 125},
            "web": {"capacity": 2, "remaining": 2, "price_cents": 200},
        }

    def test_parse_text(self):
        for raw, expected in [(" 3 ", 3), ("+2", 2), ("-1", -1), ("0", 0),
                              ("", None), ("  ", None), ("two", None), ("2.5", None)]:
            with self.subTest(raw=raw):
                self.assertEqual(parse_count(raw), expected)

    def test_validator_boundaries_and_no_output(self):
        output = StringIO()
        with redirect_stdout(output):
            for quantity in [-1, 0, True, False, 2.0, "2", None]:
                self.assertEqual(validate_booking(quantity, 4), (False, "invalid_quantity"))
            self.assertEqual(validate_booking(1, 4), (True, "accepted"))
            self.assertEqual(validate_booking(4, 4), (True, "accepted"))
            self.assertEqual(validate_booking(5, 4), (False, "insufficient_seats"))
        self.assertEqual(output.getvalue(), "")

    def test_exact_full_then_sold_out(self):
        state, results = process_requests(self.catalog, [("python", 4), ("python", 1)])
        self.assertEqual([r["ok"] for r in results], [True, False])
        self.assertEqual([r["remaining"] for r in results], [0, 0])
        self.assertEqual([r["total_cents"] for r in results], [500, 0])
        self.assertEqual(results[1]["reason"], "insufficient_seats")
        self.assertEqual(state["python"]["remaining"], 0)

    def test_invalid_requests_do_not_change_state(self):
        for quantity in [-1, 0, 5, "3", True, None]:
            with self.subTest(quantity=quantity):
                state, result = book(self.catalog, "python", quantity)
                self.assertFalse(result["ok"])
                self.assertEqual(result["total_cents"], 0)
                self.assertEqual(state, self.catalog)

    def test_sequence_independent_workshops_and_receipt_snapshots(self):
        requests = [("python", 3), ("web", 2), ("python", 2), ("python", 1), ("web", 1)]
        before = deepcopy(requests)
        state, results = process_requests(self.catalog, requests)
        self.assertEqual([r["ok"] for r in results], [True, True, False, True, False])
        self.assertEqual([r["remaining"] for r in results], [1, 0, 1, 0, 0])
        self.assertEqual([r["total_cents"] for r in results], [375, 400, 0, 125, 0])
        self.assertEqual([record["remaining"] for record in state.values()], [0, 0])
        self.assertEqual(len({id(r) for r in results}), len(results))
        self.assertEqual(requests, before)

    def test_empty_requests_return_independent_state(self):
        state, results = process_requests(self.catalog, [])
        self.assertEqual(results, [])
        self.assertEqual(state, self.catalog)
        self.assertIsNot(state, self.catalog)
        state["python"]["remaining"] = 0
        self.assertEqual(self.catalog["python"]["remaining"], 4)

    def test_no_shared_state_on_accept_or_reject(self):
        before = deepcopy(self.catalog)
        for quantity in [1, 0, 8]:
            state, _ = book(self.catalog, "python", quantity)
            self.assertEqual(self.catalog, before)
            for name in state:
                self.assertIsNot(state[name], self.catalog[name])
            state["web"]["remaining"] = 0
            self.assertEqual(self.catalog, before)
        a, _ = book(self.catalog, "python", 1)
        b, _ = book(self.catalog, "python", 1)
        self.assertEqual(a, b)
        self.assertIsNot(a["python"], b["python"])

    def test_unknown_empty_and_precedence(self):
        for name in ["", "missing"]:
            state, result = book(self.catalog, name, 0)
            self.assertEqual(result, {"ok": False, "reason": "unknown_workshop",
                                     "workshop": name, "quantity": 0,
                                     "remaining": None, "total_cents": 0})
            self.assertEqual(state, self.catalog)
        self.assertEqual(process_requests({}, []), ({}, []))
        self.assertFalse(book({}, "python", 1)[1]["ok"])

    def test_result_shape_is_consistent(self):
        expected = {"ok", "reason", "workshop", "quantity", "remaining", "total_cents"}
        for name, quantity in [("python", 1), ("python", 0), ("python", 5), ("bad", 1)]:
            self.assertEqual(set(book(self.catalog, name, quantity)[1]), expected)

    def test_invalid_objects_do_not_leak_mutable_references_into_results(self):
        for quantity in [[], {}, True, "2", 2.0]:
            _, result = book(self.catalog, "python", quantity)
            self.assertEqual(result["reason"], "invalid_quantity")
            self.assertIsNone(result["quantity"])
        self.assertEqual(book(self.catalog, "python", -1)[1]["quantity"], -1)

    def test_zero_capacity_and_free_workshop(self):
        catalog = {"free": {"capacity": 0, "remaining": 0, "price_cents": 0}}
        self.assertEqual(book(catalog, "free", 1)[1]["reason"], "insufficient_seats")
        self.assertEqual(book(catalog, "free", 0)[1]["reason"], "invalid_quantity")
        catalog["free"] = {"capacity": 1, "remaining": 1, "price_cents": 0}
        self.assertTrue(book(catalog, "free", 1)[1]["ok"])

    def test_receipts_preserve_cents_and_do_not_mutate(self):
        _, result = book(self.catalog, "python", 3)
        before = result.copy()
        self.assertEqual(format_receipt(result), "Booked python: 3 seat(s); total 3.75; remaining 1")
        self.assertEqual(result, before)
        result["total_cents"] = 5
        self.assertIn("total 0.05", format_receipt(result))
        _, rejected = book(self.catalog, "python", 9)
        self.assertEqual(format_receipt(rejected), "Rejected python: insufficient_seats")

    def test_catalog_preconditions(self):
        for remaining in [-1, True, "2"]:
            with self.assertRaises(ValueError):
                validate_booking(1, remaining)
        invalid = [[], {"": {}}, {" padded ": {}}, {"python": {}},
                   {"python": {"capacity": -1, "remaining": 0, "price_cents": 1}},
                   {"python": {"capacity": 1, "remaining": 2, "price_cents": 1}},
                   {"python": {"capacity": True, "remaining": 0, "price_cents": 1}},
                   {"python": {"capacity": 1, "remaining": 0, "price_cents": -1}}]
        for catalog in invalid:
            with self.subTest(catalog=catalog), self.assertRaises(ValueError):
                copy_catalog(catalog)

    def test_third_workshop_is_data_only(self):
        self.catalog["sql"] = {"capacity": 1, "remaining": 1, "price_cents": 305}
        state, results = process_requests(self.catalog, [("sql", 1), ("python", 4), ("sql", 1)])
        self.assertEqual([r["ok"] for r in results], [True, True, False])
        self.assertEqual(results[0]["total_cents"], 305)
        self.assertEqual(state["web"]["remaining"], 2)


if __name__ == "__main__":
    unittest.main()
