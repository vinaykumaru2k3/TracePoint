// Compiles every lesson's reference code in all three languages, so a typo in
// a Java, Python or C++ snippet fails CI instead of reaching learners.
//
//   node scripts/check-code.mjs            # every language whose tool is installed
//   node scripts/check-code.mjs --strict   # fail if javac, python or g++ is missing (CI)
//
// The snippets are lesson excerpts, not programs: most have no main and some
// leave out their imports. So each is compiled, not run, with the standard
// prelude a learner would add (java.util.*, <bits/stdc++.h>). Behaviour is
// covered by the generator tests; this check catches code that would not build.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const lessonsDir = join(root, "src", "lessons");
const strict = process.argv.includes("--strict");

function has(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: "utf8" });
  return !r.error && r.status === 0;
}

const python = ["python3", "python"].find((p) => has(p, ["--version"]));
const tools = {
  java: has("javac", ["-version"]),
  python: Boolean(python),
  cpp: has("g++", ["--version"]),
};

// A lesson that builds on another lesson's class compiles with that code too.
const DEPENDS = { "kruskal-and-prim": "union-find" };

const work = mkdtempSync(join(tmpdir(), "tp-code-"));
const failures = [];
let checked = 0;

function run(cmd, args, label) {
  const r = spawnSync(cmd, args, { encoding: "utf8" });
  checked += 1;
  if (r.error || r.status !== 0) failures.push(`${label}\n${(r.stderr || r.stdout || String(r.error)).trim()}`);
}

const lessons = readdirSync(lessonsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(lessonsDir, d.name, "code")))
  .map((d) => d.name)
  .sort();

for (const id of lessons) {
  const code = join(lessonsDir, id, "code");
  const dir = join(work, id);
  mkdirSync(dir, { recursive: true });

  if (tools.java) {
    const files = [id, DEPENDS[id]].filter(Boolean).map((from, i) => {
      const src = readFileSync(join(lessonsDir, from, "code", "Main.java"), "utf8");
      const prelude = /^import java\.util\.\*;/m.test(src) ? "" : "import java.util.*;\n";
      const file = join(dir, i === 0 ? "Main.java" : "Dep.java");
      writeFileSync(file, prelude + src);
      return file;
    });
    run("javac", ["-Xlint:none", "-d", dir, ...files], `${id}/Main.java`);
  }
  if (tools.python) {
    // compile() checks syntax without writing __pycache__ into src.
    const check = "import sys; p = sys.argv[1]; compile(open(p, encoding='utf-8').read(), p, 'exec')";
    run(python, ["-c", check, join(code, "main.py")], `${id}/main.py`);
  }
  if (tools.cpp) {
    const file = join(dir, "main.cpp");
    const parts = [DEPENDS[id], id].filter(Boolean).map((from) => readFileSync(join(lessonsDir, from, "code", "main.cpp"), "utf8"));
    writeFileSync(file, ["#include <bits/stdc++.h>", "using namespace std;", ...parts].join("\n"));
    run("g++", ["-std=c++17", "-fsyntax-only", file], `${id}/main.cpp`);
  }
}

rmSync(work, { recursive: true, force: true });

const missing = Object.entries(tools).filter(([, ok]) => !ok).map(([k]) => k);
console.log(`Checked ${checked} files across ${lessons.length} lessons.`);
if (missing.length) console.log(`Skipped (tool not installed): ${missing.join(", ")}`);
if (failures.length) {
  console.error(`\n${failures.length} file(s) failed to compile:\n`);
  for (const f of failures) console.error(f + "\n");
  process.exit(1);
}
if (strict && missing.length) {
  console.error("--strict: every language must be checked.");
  process.exit(1);
}
console.log("All reference code compiles.");
