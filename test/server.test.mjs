// Black-box tests: spawn the real server, exercise MCP + REST surfaces.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = 18787;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  child = spawn(process.execPath, [join(here, '..', 'server.mjs')], {
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(base + '/health'); if (r.ok) return; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('server did not start');
});
after(() => child.kill());

async function mcp(body) {
  const r = await fetch(base + '/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });
  const text = await r.text();
  return { status: r.status, json: text ? JSON.parse(text) : null };
}
const call = (name, args) => mcp({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });

test('MCP handshake: initialize negotiates protocol', async () => {
  const ok = await mcp({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } });
  assert.equal(ok.json.result.protocolVersion, '2025-03-26');
  assert.equal(ok.json.result.serverInfo.name, 'ahwael-demo');
  const bad = await mcp({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: 'banana' } });
  assert.equal(bad.json.result.protocolVersion, '2025-03-26');
});

test('tools/list exposes the four tools', async () => {
  const r = await mcp({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  assert.deepEqual(r.json.result.tools.map(t => t.name),
    ['search_events', 'get_event', 'aggregate_trends', 'list_coverage']);
});

test('error codes: parse, invalid request, method not found, bad params', async () => {
  assert.equal((await mcp('{nope')).json.error.code, -32700);
  assert.equal((await mcp({ id: 1 })).json.error.code, -32600);
  assert.equal((await mcp({ jsonrpc: '2.0', id: 1, method: 'nope/nope' })).json.error.code, -32601);
  assert.equal((await mcp({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: {} })).json.error.code, -32602);
  assert.equal((await call('nope_tool', {})).json.error.code, -32602);
});

test('notifications get 202 and no body', async () => {
  const r = await mcp({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.equal(r.status, 202);
  assert.equal(r.json, null);
});

test('filtering: KW conflict search matches known sample count', async () => {
  const r = await call('search_events', { country: 'KW', category: 'conflict' });
  assert.equal(r.json.result.structuredContent.total_matched, 19);
  for (const e of r.json.result.structuredContent.events) {
    assert.equal(e.category, 'conflict');
    assert.ok(e.relevant_countries.includes('KW'));
  }
});

test('limit is clamped to 1..25', async () => {
  const big = await call('search_events', { limit: 99999 });
  assert.equal(big.json.result.structuredContent.returned, 25);
  const zero = await call('search_events', { limit: 0 });
  assert.equal(zero.json.result.structuredContent.returned, 1);
});

test('argument validation returns actionable tool errors', async () => {
  for (const args of [
    { country: 'Kuwait' }, { category: 'sports' }, { language: 'xx' },
    { date_from: '2026-13-01' }, { date_from: '2026-11-20', date_to: '2026-11-10' },
    { query: 42 }, { query: 'x'.repeat(501) }
  ]) {
    const r = await call('search_events', args);
    assert.equal(r.json.result.isError, true, JSON.stringify(args));
  }
  const agg = await call('aggregate_trends', { group_by: 'title' });
  assert.equal(agg.json.result.isError, true);
});

test('get_event round-trip and unknown id', async () => {
  const s = await call('search_events', { limit: 1 });
  const id = s.json.result.structuredContent.events[0].id;
  const g = await call('get_event', { id });
  assert.equal(g.json.result.structuredContent.id, id);
  const missing = await call('get_event', { id: 'does-not-exist' });
  assert.equal(missing.json.result.isError, true);
});

test('aggregate and coverage shapes', async () => {
  const a = await call('aggregate_trends', { group_by: 'category' });
  assert.ok(a.json.result.structuredContent.counts.conflict > 0);
  const c = await call('list_coverage', {});
  assert.equal(c.json.result.structuredContent.sample_records, 2000);
});

test('REST fallback + page + CSP header', async () => {
  const r = await fetch(base + '/api/tools/search_events?country=KW&category=conflict');
  assert.equal((await r.json()).total_matched, 19);
  const page = await fetch(base + '/');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy') || '', /cdn\.jsdelivr\.net/);
  const html = await page.text();
  assert.match(html, /aiconnect-elements@0\.1\.30/);
  assert.match(html, /integrity="sha384-/);
});
