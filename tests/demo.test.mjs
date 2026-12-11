import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

// demo.js is a plain script bundled by Hugo, so load it the same way: as a
// script, with just enough of a browser around it to define its functions.
const source = readFileSync(
  new URL("../assets/js/main/demo.js", import.meta.url),
  "utf8",
);
const browser = { document: { addEventListener() {} }, URLSearchParams };
vm.runInNewContext(source, browser);
const { demoSourcePage } = browser;

test("source page is the path the Book a demo button passed", () => {
  assert.equal(demoSourcePage("?from=/solutions/aws/"), "/solutions/aws/");
  assert.equal(demoSourcePage("?from=%2Fpricing%2F"), "/pricing/");
});

test("source page is (none) without a path on this site", () => {
  assert.equal(demoSourcePage(""), "(none)");
  assert.equal(demoSourcePage("?from="), "(none)");
  assert.equal(demoSourcePage("?from=//example.com/"), "(none)");
  assert.equal(demoSourcePage("?from=https://example.com/"), "(none)");
});
