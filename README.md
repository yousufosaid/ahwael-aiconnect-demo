# Ahwael on AI Connect

A demo that puts Ahwael, a structured MENA news dataset, behind an AI Connect
chat. Visitors ask questions in plain language. Answers run on each visitor's
own ChatGPT, Claude, Gemini, or OpenRouter account through AI Wallet, and the
model reads Ahwael data through this site's MCP server. The site pays nothing
per answer and holds no provider key.

## Why this pairing

Ahwael is structured data with an API: 116,454+ records as of Dec 8, 2026,
growing about 900 a day, from 100 hand-picked regional sources across 24 MENA
countries, in English, Arabic, Turkish, and Farsi. Each record carries a
facts-only summary, category, relevant countries, source, timestamp, and a
reliability score.

That shape is exactly what AI Connect is built for. The site keeps its data
and tools on its own server, exposed over MCP. The visitor's model does the
reading and answering on the visitor's account. For a data product, that
removes the per-answer inference cost that usually kills a public demo, and it
keeps the dataset behind tool calls instead of shipping rows to the browser.

## How it works

```
Visitor page (AI Connect web component)
   -> AI Wallet (visitor's own AI account)
   -> model calls MCP tools on this server (/api/mcp)
   -> Ahwael sample data (read-only)
```

MCP tools, implemented in `server.mjs` with no external dependencies
(JSON-RPC over HTTP: `initialize`, `tools/list`, `tools/call`):

- `search_events`: keyword, country, category, language, date range, capped
  at 25 results. Facts-only summaries with source and date.
- `get_event`: one record by id.
- `aggregate_trends`: counts by country, category, day, or language. For
  level and coverage questions.
- `list_coverage`: what the dataset covers, and what production adds.

The page also has a direct search UI that calls the same tools over plain
HTTP, so the demo works with no wallet and no site key. The chat is the
product experience; the search box is the proof the tools are real.

The system prompt sets the house rules: measure the news, do not predict
markets or events, cite source and date, treat the reliability score as a
trust label rather than a truth verdict, and say plainly when the sample does
not cover a question.

## Run it

Requires Node 18+. No install step.

```bash
node server.mjs
# open http://localhost:8787
```

To enable the AI Connect chat with free answers and Explore listing, replace
the placeholder site key in `public/index.html` with a real one:

```bash
npx @tensorpass/aiconnect site-key <your-domain>
```

The site key is public (`tpk_...`). It grants no data access by itself.

## Sample data note

`data/sample-events.json` is a capped sample snapshot: 2,000 records drawn
evenly from Nov 17 to Nov 30, 2026, facts-only summaries plus metadata, with
publisher-written title, source, and URL kept for citation; the summaries
are facts-only and no article body text is included. No API keys, no
customer data. It is enough to ask real questions (Kuwait in late November is
a good one) and small enough to publish.

One known artifact, disclosed rather than filtered: `REGIONAL` appears as a
value in `relevant_countries` on some records (108 of the 2,000 in this
sample), so it shows up in country aggregates. It is not a country. It is a
tagging artifact from the production pipeline, currently under audit, and the
sample keeps it because hiding known data issues in a demo would misrepresent
the dataset. Country-level reads should ignore the `REGIONAL` bucket.

## What production Ahwael adds

- Live ingestion, about 900 new structured records a day, RSS parsed at scale
  including malformed feeds.
- Fine-tuned multilingual models in the pipeline: an XLM-RoBERTa topic
  classifier (95.8% accuracy) and a DeBERTa reliability scorer, both trained
  on the weaker languages specifically to close the Turkish/Farsi gap.
- A second-pass agent that fixes flagged summaries before they ship.
- Tiered API access with scoped per-client keys: historical corpus, rolling
  30-day feed, full-history feed.
- Backtested signal guidance: weekly content deviation and standing level
  are the two supported reads, with base rates attached. Trend extrapolation
  is explicitly not supported. The demo system prompt carries the same rule.

## Operations notes

- Tests: `npm test` runs a `node:test` suite covering argument validation,
  filtering, the MCP handshake, and JSON-RPC error codes.
- Logging: one structured JSON line per tool call (request id, tool name,
  latency, error or null). No query text or personal data is logged.
- Rate limiting keys on the socket address by default. Behind a platform
  proxy that means every visitor shares the proxy's address and one limit.
  Set `TRUST_PROXY=1` to key on the first `X-Forwarded-For` entry instead,
  but only when a proxy you control sets or overwrites that header;
  otherwise clients can spoof it and evade the limit, which is why it is
  off by default.
- The AI Connect script is pinned to an exact version with an SRI integrity
  hash, and the page is served with a Content-Security-Policy allowing the
  pinned CDN script and same-origin API calls.

## Screenshots

Placeholder. Add after first deploy: chat answering a Kuwait question with
citations, direct search results, coverage card.

## Files

- `server.mjs`: MCP server, fallback tool endpoints, static page. Zero deps.
- `public/index.html`: AI Connect embed plus direct search UI.
- `data/sample-events.json`: 2,000-record sample snapshot.
