import { readFile, mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import assert from "node:assert/strict";
// Executes ONLY this explicit allowlist of repository-authored teaching examples.
// Never accepts user code, a submission ID, or an arbitrary input path.
const expected = {
  "python/assignment": "360\n480",
  "python/numbers": "5 2 6\n-3 2",
  "python/strings": "Work\nTickets: 3; cents: 375\nTrue",
  "python/collections": "3 4\n3\n2",
  "python/logic": "Booking accepted",
  "python/control-flow/loops":
    "1 accepted 3\n2 rejected 3\n3 rejected 3\n4 accepted 0\n5 rejected 0\npython 0\nweb 2\ncommand 1 book\nrange [1, 2, 3]",
  "python/control-flow/functions":
    "True accepted\nFalse invalid_quantity\nFalse insufficient_seats\nFalse invalid_quantity\nFalse invalid_quantity\nunchanged 3",
  "python/control-flow/design": "3 None None\nBooked python: 3 seat(s); total 3.75; remaining 1\n1",
  "python/control-flow/testing": "8 boundary cases passed",
  "java/values": "375\n500",
  "java/arithmetic": "3.0\n3.5\n-2\n2500000000",
  "java/decisions": "Student booking accepted\nfalse",
  "python/project-guide": "3 None",
  "java/project-guide": "375",
};
const python = process.env.COURSE_PYTHON ?? "C:/Python314/python.exe";
const javac =
  process.env.COURSE_JAVAC ?? "C:/Program Files/Common Files/Oracle/Java/javapath/javac.exe";
const java =
  process.env.COURSE_JAVA ?? "C:/Program Files/Common Files/Oracle/Java/javapath/java.exe";
function run(command: string, args: string[], cwd: string) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    timeout: 15000,
    maxBuffer: 64000,
    windowsHide: true,
  });
  assert.equal(
    result.status,
    0,
    "Authored example failed: " + (result.error?.message ?? result.stderr),
  );
  return result.stdout.trim().replace(/\r\n/g, "\n");
}
for (const [name, output] of Object.entries(expected)) {
  const text = await readFile(resolve("prisma/curriculum", name + ".md"), "utf8");
  const matches = [...text.matchAll(/~~~(?:python|java)\r?\n([\s\S]*?)~~~/g)];
  assert.equal(matches.length, 1);
  const directory = resolve(".local/course-examples", name);
  await mkdir(directory, { recursive: true });
  const isPython = name.startsWith("python/");
  const file = isPython ? "example.py" : "Main.java";
  await writeFile(resolve(directory, file), matches[0][1]);
  if (!isPython) run(javac, [file], directory);
  assert.equal(
    run(isPython ? python : java, isPython ? ["-I", file] : ["-cp", directory, "Main"], directory),
    output,
    name,
  );
  console.log(name + ": authored example output verified");
}
