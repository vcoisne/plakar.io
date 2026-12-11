// Targets: layouts/demo/list.html, layouts/demo/single.html
// Elements: #demo-request-form, #demo-thanks
// Depends: assets/js/main/toast.js

const DEMO_PORTAL_ID = "48034556";
const DEMO_FORM_ID = "8230a5c9-edf7-492e-ae14-b9246a6206d5";
// Hands the request from /demo/ to /demo/thanks/: one tab, gone when it closes.
const DEMO_LEAD_KEY = "plakar-demo-lead";
const DEMO_MIN_FILL_MS = 2000;

// The page whose "Book a demo" button led here, from ?from= (see
// layouts/partials/demo-url.html). Only a path on this site is kept.
function demoSourcePage(search) {
  const from = new URLSearchParams(search).get("from") || "";
  return from.startsWith("/") && !from.startsWith("//") ? from : "(none)";
}

// A bot rather than a person: it filled the honeypot, sent the form faster
// than anyone types, or put markup or a link in a name.
function demoIsBot({ favorite_color, first_name, last_name }, elapsedMs) {
  return (
    Boolean(favorite_color) ||
    elapsedMs < DEMO_MIN_FILL_MS ||
    /[<>]|:\/\/|www\./i.test(`${first_name} ${last_name}`)
  );
}

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("demo-request-form");
  if (!form) return;
  const loadedAt = Date.now();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const { favorite_color, ...data } = Object.fromEntries(new FormData(form));
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(data.email || "")) {
      window.addToast({
        title: "Invalid email",
        message: "Please enter a valid email address.",
        type: "error",
      });
      return;
    }

    // Same thank-you page, but nothing reaches HubSpot or the dataLayer.
    if (demoIsBot({ ...data, favorite_color }, Date.now() - loadedAt)) {
      window.location.assign(form.dataset.thanks);
      return;
    }

    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;

    // Pass the HubSpot tracking cookie so HubSpot attributes this submission to
    // the visitor's tracked session (Original/Latest Source, e.g. LinkedIn paid).
    const hutk = document.cookie.match(/(?:^|;\s*)hubspotutk=([^;]+)/)?.[1];
    const payload = {
      fields: Object.keys(data).map((key) => ({ name: key, value: data[key] })),
      context: {
        ...(hutk ? { hutk } : {}),
        pageUri: window.location.href,
        pageName: document.title,
      },
    };

    try {
      const res = await fetch(
        `https://api.hsforms.com/submissions/v3/integration/submit/${DEMO_PORTAL_ID}/${DEMO_FORM_ID}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!res.ok) throw new Error("Submission failed");
    } catch {
      submit.disabled = false;
      window.addToast({
        title: "Something went wrong",
        message: "Please try again.",
        type: "error",
      });
      return;
    }

    try {
      sessionStorage.setItem(
        DEMO_LEAD_KEY,
        JSON.stringify({ source_page: demoSourcePage(window.location.search) }),
      );
    } catch {
      // Storage blocked: the request is in HubSpot, only the event is lost.
    }
    window.location.assign(form.dataset.thanks);
  });
});

document.addEventListener("DOMContentLoaded", () => {
  if (!document.getElementById("demo-thanks")) return;

  let lead = null;
  try {
    lead = JSON.parse(sessionStorage.getItem(DEMO_LEAD_KEY));
  } catch {
    return;
  }
  // A direct visit or a reload counts nothing.
  if (!lead || lead.counted) return;

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: "generate_lead",
    form: "demo",
    source_page: lead.source_page,
  });
  sessionStorage.setItem(
    DEMO_LEAD_KEY,
    JSON.stringify({ ...lead, counted: true }),
  );
});
