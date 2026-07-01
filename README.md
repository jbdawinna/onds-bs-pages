# ONDS Black-Scholes / Warrant Valuation — Static Snapshot

A **pre-built static snapshot** of the current ONDS Black-Scholes / warrant
valuation page from the SIGINT Feed dashboard, rendered in the **Bloomberg
terminal theme** (amber-on-black). Live at:

**https://jbdawinna.github.io/onds-bs-pages/**

## What this is

This repo hosts a single, self-contained page — no backend, no API keys, no
secrets. Every network request the app would normally make to the live backend
is served from a **frozen JSON snapshot** captured at build time (see
`snapshot/`), so the page loads and runs entirely from static files.

- **Market data** (ONDS price, price history, warrant tranches, quarter
  baselines, quarterly P&L) is a **snapshot as of the build date
  (2026-07-01)** — it does not update on its own.
- The page defaults to the current reporting quarter, **Q2 2026** (the just-
  completed quarter, with its 10-Q still pending during the ~45-day filing lag).

## Still interactive

Even though the underlying market data is frozen, the analytical tools **compute
live in your browser** from that snapshot:

- **BS Engine** — Black-Scholes pricing and inputs
- **Greeks** — delta / gamma / theta / vega / rho
- **Scenario Matrix** — liability across price × volatility grids
- **Monte-Carlo** — simulated liability / price-percentile distributions

Change the inputs and the models recompute instantly, on-device.

## Deployment

Deployed by **GitHub Actions** (`.github/workflows/deploy.yml`) on every push to
`master` (and via manual `workflow_dispatch`). There is **no build step** — the
repo root already contains the built site (`index.html`, `assets/`, `snapshot/`);
the workflow simply uploads it as a Pages artifact and deploys it. `.nojekyll`
disables Jekyll so the hashed `assets/` are served verbatim.

To refresh the data, re-run the capture + static build in the source project and
replace the contents of this repo root.
