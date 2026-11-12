/**
 * Runs the three Node-side test suites.
 * Each suite is bundled with esbuild first (they import .ts directly).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const suites = ["test-photo", "test-checks", "test-pdf"];

mkdirSync(".tmp", { recursive: true });

let failures = 0;

for (const suite of suites) {
  const outfile = path.join(".tmp", `${suite}.cjs`);

  await build({
    entryPoints: [`scripts/${suite}.mjs`],
    bundle: true,
    platform: "node",
    format: "cjs",
    outfile,
    logLevel: "error",
  });

  console.log(`\n── ${suite} ──`);

  try {
    execFileSync(process.execPath, [outfile], { stdio: "inherit" });
  } catch {
    failures++;
  }
}

console.log(
  failures === 0
    ? "\nAll suites passed."
    : `\n${failures} suite(s) failed.`
);

process.exit(failures === 0 ? 0 : 1);
