import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pythonFlowExercises } from "../prisma/curriculum/python/control-flow/activities";

// Fixed repository-owned examples only. This is NOT a learner execution endpoint.
const python = process.env.COURSE_PYTHON ?? "C:/Python314/python.exe";
const reference = resolve("prisma/curriculum/python/control-flow/reference");
const source = await readFile(resolve(reference, "booking.py"), "utf8");
const tests = await readFile(resolve(reference, "test_booking.py"), "utf8");
const root = resolve(".local/python-booking-check");
await mkdir(root, { recursive: true });
function run(args: string[], cwd: string, input?: string) {
  const result = spawnSync(python, args, {
    cwd,
    input,
    encoding: "utf8",
    timeout: 15000,
    maxBuffer: 128000,
    windowsHide: true,
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" },
  });
  if (result.error) throw result.error;
  return result;
}
const suite = run(["-m", "unittest", "-v"], reference);
assert.equal(suite.status, 0, suite.stderr);
assert.match(suite.stderr, /Ran 14 tests/);
console.log("Reference: 14 unittest tests passed locally.");
const cli = run(
  ["-I", "booking.py"],
  reference,
  "python\n3\nweb\n2\npython\n2\npython\n1\nweb\n1\nquit\n",
);
assert.equal(cli.status, 0, cli.stderr);
const receipts = cli.stdout.match(/(?:Booked|Rejected) [^\r\n]+/g);
assert.deepEqual(receipts, [
  "Booked python: 3 seat(s); total 3.75; remaining 1",
  "Booked web: 2 seat(s); total 4.00; remaining 0",
  "Rejected python: insufficient_seats",
  "Booked python: 1 seat(s); total 1.25; remaining 0",
  "Rejected web: insufficient_seats",
]);
const invalidCli = run(["-I", "booking.py"], reference, "python\n\nunknown\n1\npython\n-1\nquit\n");
assert.equal(invalidCli.status, 0, invalidCli.stderr);
assert.deepEqual(invalidCli.stdout.match(/Rejected [^\r\n]+/g), [
  "Rejected python: invalid_quantity",
  "Rejected unknown: unknown_workshop",
  "Rejected python: invalid_quantity",
]);
assert.equal(run(["-I", "booking.py"], reference, "").status, 0, "EOF should exit cleanly");
console.log("CLI: ordered receipts, invalid input, quit and EOF verified.");

const practice = `${pythonFlowExercises.loops[2].referenceSolution}
assert process_counts(4, []) == (4, [])
assert process_counts(4, [-1, 0]) == (4, [False, False])
assert process_counts(4, [4, 1]) == (0, [True, False])
assert process_counts(4, [5, 1]) == (3, [False, True])
${pythonFlowExercises.functions[2].referenceSolution}
assert validate_booking(4, 4) == (True, 'accepted')
assert validate_booking(True, 4) == (False, 'invalid_quantity')
assert validate_booking(1, 0) == (False, 'insufficient_seats')
`;
await writeFile(resolve(root, "practice.py"), practice);
const practiceRun = run(["-I", "practice.py"], root);
assert.equal(practiceRun.status, 0, practiceRun.stderr);
console.log("Reviewed exercise reference functions passed their boundary checks.");
for (const [name, before, after] of [
  ["exact-capacity", "if quantity > remaining:", "if quantity >= remaining:"],
  ["shared-record", "copied[name] = record.copy()", "copied[name] = record"],
  [
    "reset-state",
    "state, result = book(state, workshop, quantity)",
    "state, result = book(catalog, workshop, quantity)",
  ],
]) {
  assert.ok(source.includes(before), `Missing mutation target ${name}`);
  const directory = resolve(root, name);
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(directory, "booking.py"), source.replace(before, after));
  await writeFile(resolve(directory, "test_booking.py"), tests);
  const result = run(["-m", "unittest", "-v"], directory);
  assert.equal(result.status, 1, `${name} must be detected by tests: ${result.stderr}`);
  assert.match(result.stderr, /FAILED \(failures=/, `${name} must fail assertions, not just crash`);
  console.log(`Regression sensitivity: ${name} mutation detected.`);
}
