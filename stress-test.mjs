/**
 * Stress Test - Backend POS
 * Prueba de carga para medir rendimiento y límites
 */

const BASE = 'http://localhost:3001';

async function timedFetch(url) {
  const start = performance.now();
  try {
    const res = await fetch(url);
    await res.json();
    return { ok: true, ms: performance.now() - start };
  } catch (err) {
    return { ok: false, ms: performance.now() - start, error: err.message };
  }
}

async function timedPost(url, body) {
  const start = performance.now();
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    await res.json();
    return { ok: true, ms: performance.now() - start };
  } catch (err) {
    return { ok: false, ms: performance.now() - start, error: err.message };
  }
}

function stats(results) {
  const times = results.filter(r => r.ok).map(r => r.ms);
  const failed = results.filter(r => !r.ok).length;
  if (times.length === 0) return { avg: 0, min: 0, max: 0, p95: 0, failed, total: results.length };
  times.sort((a, b) => a - b);
  const avg = times.reduce((s, t) => s + t, 0) / times.length;
  const p95 = times[Math.floor(times.length * 0.95)] || times[times.length - 1];
  return {
    avg: avg.toFixed(1),
    min: times[0].toFixed(1),
    max: times[times.length - 1].toFixed(1),
    p95: p95.toFixed(1),
    failed,
    total: results.length,
    success: times.length,
  };
}

async function runBatch(label, concurrency, fn) {
  const promises = [];
  for (let i = 0; i < concurrency; i++) {
    promises.push(fn(i));
  }
  const results = await Promise.all(promises);
  const s = stats(results);
  console.log(`  ${label.padEnd(35)} | ${String(concurrency).padStart(5)} req | avg ${s.avg.padStart(7)}ms | p95 ${s.p95.padStart(7)}ms | max ${s.max.padStart(7)}ms | fail ${s.failed}`);
  return s;
}

async function main() {
  console.log('='.repeat(110));
  console.log('  STRESS TEST - POS Backend (Express + SQLite)');
  console.log('='.repeat(110));
  console.log('');

  // Warmup
  await timedFetch(`${BASE}/api/categories`);
  await timedFetch(`${BASE}/api/orders`);

  // ---- TEST 1: GET /api/categories (lectura principal del menú) ----
  console.log('── GET /api/categories (Menú completo) ──');
  for (const n of [1, 5, 10, 25, 50, 100, 200]) {
    await runBatch('GET /api/categories', n, () => timedFetch(`${BASE}/api/categories`));
  }

  console.log('');

  // ---- TEST 2: GET /api/orders (lectura de pedidos - polling) ----
  console.log('── GET /api/orders (Polling de pedidos) ──');
  for (const n of [1, 5, 10, 25, 50, 100, 200]) {
    await runBatch('GET /api/orders', n, () => timedFetch(`${BASE}/api/orders`));
  }

  console.log('');

  // ---- TEST 3: GET /api/settings ----
  console.log('── GET /api/settings ──');
  for (const n of [1, 10, 50, 100]) {
    await runBatch('GET /api/settings', n, () => timedFetch(`${BASE}/api/settings`));
  }

  console.log('');

  // ---- TEST 4: POST /api/orders (crear pedidos - la más pesada) ----
  console.log('── POST /api/orders (Crear pedidos) ──');
  for (const n of [1, 5, 10, 25, 50]) {
    await runBatch('POST /api/orders', n, (i) => timedPost(`${BASE}/api/orders`, {
      type: 'mostrador',
      source: 'web',
      total: 99.50,
      customer_name: `StressTest User ${i}`,
      customer_phone: `555000${String(i).padStart(4, '0')}`,
      items: [
        { product_name: 'Test Roll', quantity: 2, price: 49.75 }
      ]
    }));
  }

  console.log('');

  // ---- TEST 5: Simulación mixta (lo que pasa en la vida real) ----
  console.log('── Simulación Mixta (menú + polling + pedido) ──');
  for (const users of [5, 10, 25, 50, 100]) {
    const start = performance.now();
    const promises = [];
    for (let i = 0; i < users; i++) {
      // Cada "usuario" hace: 1 GET menú + 1 GET orders (polling) + ~20% crean pedido
      promises.push(timedFetch(`${BASE}/api/categories`));
      promises.push(timedFetch(`${BASE}/api/orders`));
      if (i % 5 === 0) {
        promises.push(timedPost(`${BASE}/api/orders`, {
          type: 'mostrador', source: 'web', total: 50,
          customer_name: `MixUser${i}`, customer_phone: `555999${i}`,
          items: [{ product_name: 'Mix Item', quantity: 1, price: 50 }]
        }));
      }
    }
    const results = await Promise.all(promises);
    const elapsed = performance.now() - start;
    const s = stats(results);
    console.log(`  ${users} usuarios simultáneos`.padEnd(35) + ` | ${String(results.length).padStart(5)} req | avg ${s.avg.padStart(7)}ms | p95 ${s.p95.padStart(7)}ms | max ${s.max.padStart(7)}ms | total ${elapsed.toFixed(0)}ms | fail ${s.failed}`);
  }

  console.log('');
  console.log('='.repeat(110));
  console.log('  RESUMEN');
  console.log('='.repeat(110));
  console.log('  < 50ms avg  = Excelente (instantáneo)');
  console.log('  < 200ms avg = Bueno (apenas perceptible)');
  console.log('  < 500ms avg = Aceptable (usuario nota lentitud leve)');
  console.log('  > 500ms avg = Lento (experiencia degradada)');
  console.log('  > 1000ms    = Inaceptable');
  console.log('='.repeat(110));

  // Cleanup: eliminar pedidos de prueba
  try {
    const res = await fetch(`${BASE}/api/orders`);
    const orders = await res.json();
    const testOrders = orders.filter(o => o.customer_name?.startsWith('StressTest') || o.customer_name?.startsWith('MixUser'));
    for (const o of testOrders) {
      await fetch(`${BASE}/api/orders/${o.id}`, { method: 'DELETE' });
    }
    console.log(`\n  🧹 Limpieza: ${testOrders.length} pedidos de prueba eliminados.`);
  } catch (_) {}
}

main().catch(console.error);
