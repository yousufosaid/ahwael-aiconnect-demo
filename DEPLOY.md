# Deploying the Ahwael AI Connect demo

The demo is a zero-dependency Node server. Any host that runs a container
or a Node process works. Health check path everywhere: `GET /health`.

Environment variables:

- `PORT`: assigned by the platform. The server reads it; locally it
  defaults to 8787. In the Dockerfile it defaults to 7860 (HF Spaces).
- `HOST=0.0.0.0`: required when deploying. Locally the server binds
  loopback by default so a local MCP server is not exposed to DNS
  rebinding. The Dockerfile already sets this.
- `TRUST_PROXY=1`: set behind a platform proxy (HF, Render, Fly,
  Cloudflare) so per-IP rate limiting keys on X-Forwarded-For instead of
  the proxy's single socket address. Leave it off when clients connect
  directly, because the header is spoofable.

## Option A: Hugging Face Space (recommended if you already use HF)

1. Create a new Space, SDK: Docker, blank template.
2. Copy into the Space repo root: `Dockerfile`, `server.mjs`,
   `package.json`, `public/`, `data/`, and use
   `deploy/huggingface/README-space.md` as the Space `README.md`.
3. In Space settings, add variable `TRUST_PROXY=1`.
4. The Space builds and serves on port 7860 at
   `https://<user>-<space>.hf.space`. Check `/health`.

Free Spaces sleep after inactivity and cold-start on the next visit,
which a reviewer may read as broken. A keep-warm ping to `/health`
every few hours avoids most of that.

## Option B: Render

1. New Web Service from this GitHub repo, runtime: Docker (Render finds
   the Dockerfile) or Node with start command `node server.mjs`.
2. Environment: `HOST=0.0.0.0`, `TRUST_PROXY=1`. Render assigns `PORT`.
3. Health check path: `/health`.
4. You get `https://<service>.onrender.com`. Free tier sleeps after
   ~15 minutes idle with a slow cold start; the paid tier does not.
   Custom domains are supported, which helps the site key below.

## Option C: Fly.io

1. `fly launch` in this repo; it detects the Dockerfile.
2. `fly secrets set TRUST_PROXY=1` (HOST is in the Dockerfile).
   Set the internal port to match `PORT` in fly.toml.
3. Health check path: `/health`. Fly machines can scale to zero;
   set min machines to 1 if cold starts matter.

## Option D: Cloudflare

The server is a long-lived Node process, so Workers do not fit without
a rewrite. Cloudflare Containers or a tunnel to a small VPS both work;
set the same env vars and health check. Only worth it if the demo
should live on an ahwael.com subdomain, which is also the nicest
domain for the site key.

## TensorPass site key (after the domain exists)

The chat works without a key for visitors who have AI Wallet, but free
answers and Explore listing need a site key tied to your domain.

1. Get the key (needs your TensorPass login):
   `npx @tensorpass/aiconnect site-key <your-domain>`
   or create it at https://plan.tensorpass.app/sites
2. Replace `tpk_PLACEHOLDER_REPLACE_WITH_YOUR_SITE_KEY` in
   `public/index.html` with the real key. The key is public (`tpk_...`),
   it belongs in page code and grants no data access by itself.
3. For Explore listing, publish the domain proof line
   `tensorpass-key=tpk_...` at
   `https://<domain>/.well-known/tensorpass-site.txt`
   or as a DNS TXT record named `_tensorpass.<domain>`.
4. Redeploy, open the page with AI Wallet installed, and ask it a
   Kuwait question end to end. That live chat check is the one thing
   local testing cannot prove.
