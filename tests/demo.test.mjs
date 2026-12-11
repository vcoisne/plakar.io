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
const { demoIsBot, demoIsWorkEmail, demoSourcePage } = browser;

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

const person = { first_name: "Jane", last_name: "Doe", favorite_color: "" };

test("a person filling the form is not a bot", () => {
  assert.equal(demoIsBot(person, 5000), false);
  for (const [first_name, last_name] of [
    ["Réda", "El Aaraje"],
    ["Mary-Jane", "O'Neil"],
  ]) {
    assert.equal(demoIsBot({ ...person, first_name, last_name }, 5000), false);
  }
});

test("a filled honeypot is a bot", () => {
  assert.equal(demoIsBot({ ...person, favorite_color: "blue" }, 5000), true);
});

test("a form sent within 2 seconds is a bot", () => {
  assert.equal(demoIsBot(person, 1999), true);
  assert.equal(demoIsBot(person, 2000), false);
});

test("markup or a link in a name is a bot", () => {
  const probe = '<a href="https://www.google.com">HTML</a';
  assert.equal(demoIsBot({ ...person, first_name: probe }, 5000), true);
  assert.equal(demoIsBot({ ...person, last_name: "https://x.y" }, 5000), true);
  assert.equal(
    demoIsBot({ ...person, last_name: "www.spam.example" }, 5000),
    true,
  );
});

test("a work address is offered a calendar slot", () => {
  assert.equal(demoIsWorkEmail("jane.doe@example-corp.com"), true);
  // Provider names match a whole label, not a prefix.
  assert.equal(demoIsWorkEmail("jane@livestorm.co"), true);
});

test("personal and throwaway mailboxes are not", () => {
  for (const email of [
    "jane@gmail.com",
    "Jane@GMAIL.com",
    "jane@yahoo.fr",
    "jane@outlook.de",
    "jane@proton.me",
    "bot+tag@fastmail.com",
  ]) {
    assert.equal(demoIsWorkEmail(email), false, email);
  }
});

test("shared inboxes are not", () => {
  for (const email of [
    "contact@example-corp.com",
    "Info@example-corp.com",
    "hello@example-corp.com",
  ]) {
    assert.equal(demoIsWorkEmail(email), false, email);
  }
});
