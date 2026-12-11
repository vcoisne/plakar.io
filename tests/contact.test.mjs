import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const source = readFileSync(
  new URL("../assets/js/main/contact.js", import.meta.url),
  "utf8",
);

// Loads contact.js in a stub browser and sends the contact form.
async function send(values, { ok = true } = {}) {
  const ready = [];
  const form = {
    addEventListener: (_, fn) => (form.onsubmit = fn),
    reset() {},
  };
  const browser = {
    document: {
      cookie: "",
      title: "Contact",
      addEventListener: (_, fn) => ready.push(fn),
      getElementById: (id) => (id === "contact-form" ? form : null),
    },
    location: { href: "https://www.plakar.io/contact/", pathname: "/contact/" },
    FormData: class {
      constructor() {
        return Object.entries(values);
      }
    },
    fetch: async () => ({ ok }),
    addToast() {},
  };
  browser.window = browser;
  vm.runInNewContext(source, browser);
  ready.forEach((fn) => fn());
  await form.onsubmit({ preventDefault() {} });
  return browser.dataLayer ?? [];
}

const message = {
  firstname: "Jane",
  lastname: "Doe",
  email: "jane.doe@example-corp.com",
  message: "Pricing for 20 TB?",
};

test("a sent message pushes generate_lead with its subject", async () => {
  const events = await send({ ...message, subject: "sales" });
  assert.deepEqual(JSON.parse(JSON.stringify(events)), [
    {
      event: "generate_lead",
      form: "contact",
      source_page: "/contact/",
      subject: "sales",
    },
  ]);
});

test("a message without a subject says (none)", async () => {
  const [event] = await send(message);
  assert.equal(event.subject, "(none)");
});

test("a message HubSpot refused pushes nothing", async () => {
  assert.deepEqual(await send(message, { ok: false }), []);
});
