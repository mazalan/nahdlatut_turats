/**
 * Zero-dependency lightweight HTTP stress test for Nahdlatut Turats public hot paths.
 * Usage:
 *   node scripts/stress-test.mjs --base=http://localhost:3000 --concurrency=25 --requests=200
 */
const args = process.argv.slice(2);
function getArg(prefix, fallback) {
  const hit = args.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

const BASE = getArg('--base=', 'http://localhost:3000').replace(/\/$/, '');
const CONCURRENCY = Math.max(1, Number(getArg('--concurrency=', '20')) || 20);
const TOTAL = Math.max(CONCURRENCY, Number(getArg('--requests=', '120')) || 120);
const PATHS = ['/', '/kitab', '/wacana', '/ulama', '/api/maktabah/books?page=1&limit=24'];

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx];
}

async function run() {
  console.log(`[stress-test] target=${BASE} concurrency=${CONCURRENCY} requests=${TOTAL}`);
  let nextIdx = 0;
  let ok = 0;
  let failed = 0;
  const latencies = [];
  const startedAt = performance.now();

  async function worker() {
    while (true) {
      const i = nextIdx;
      nextIdx += 1;
      if (i >= TOTAL) return;
      const path = PATHS[i % PATHS.length];
      const t0 = performance.now();
      try {
        const res = await fetch(`${BASE}${path}`, { signal: AbortSignal.timeout(15_000) });
        await res.arrayBuffer();
        const ms = performance.now() - t0;
        latencies.push(ms);
        if (res.ok) ok += 1;
        else failed += 1;
      } catch {
        failed += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const elapsedSec = (performance.now() - startedAt) / 1000;
  latencies.sort((a, b) => a - b);

  console.log(
    JSON.stringify(
      {
        totalRequests: TOTAL,
        ok,
        failed,
        rps: Number((TOTAL / elapsedSec).toFixed(1)),
        elapsedSec: Number(elapsedSec.toFixed(2)),
        p50Ms: Number(percentile(latencies, 50).toFixed(1)),
        p95Ms: Number(percentile(latencies, 95).toFixed(1)),
        p99Ms: Number(percentile(latencies, 99).toFixed(1)),
      },
      null,
      2,
    ),
  );
}

void run();
