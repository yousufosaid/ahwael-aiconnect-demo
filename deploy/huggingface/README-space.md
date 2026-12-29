---
title: Ahwael on AI Connect
emoji: 📰
colorFrom: green
colorTo: blue
sdk: docker
app_port: 7860
pinned: false
license: apache-2.0
---

# Ahwael on AI Connect (Hugging Face Space)

This file is the Space README. When creating the Space, copy its contents
into the Space repo's `README.md` (the frontmatter above is what HF reads),
and copy `Dockerfile`, `server.mjs`, `package.json`, `public/`, and `data/`
from this repo into the Space repo root.

Environment variables to set in Space settings:

- `HOST=0.0.0.0` (already the Dockerfile default)
- `TRUST_PROXY=1` (HF serves the Space behind its proxy, so rate limiting
  should key on X-Forwarded-For)
- `PORT` is provided by HF as 7860; do not override.

Health check: `GET /health` returns `{"ok":true,"records":2000}`.

Note: the Space URL is `<user>-<space>.hf.space`. A TensorPass site key is
tied to a domain; create the key for the Space domain, or put a custom
domain in front if you want Explore listing under your own name. See
DEPLOY.md in the GitHub repo for the site-key steps.
