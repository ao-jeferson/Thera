#!/usr/bin/env node
/**
 * Teste de carga concorrente contra a API .NET 10 do CR Digital.
 * Uso: API_URL=http://localhost:5001 VUS=50 DURATION_SEC=10 node scripts/teste-carga.mjs
 */

const API_URL = process.env.API_URL ?? 'http://localhost:5001';
const VUS = Number(process.env.VUS ?? 50);
const DURATION_MS = Number(process.env.DURATION_SEC ?? 10) * 1000;

const ENDPOINTS = [
  '/api/dashboard/1',
  '/api/reunioes?plantaId=1&page=1&pageSize=12',
  '/api/piaps?page=1&pageSize=12',
  '/api/escalonamentos?page=1&pageSize=15',
  '/api/reunioes/1/resumo',
];

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function main() {
  console.log(`Iniciando teste de carga: ${VUS} usuários virtuais por ${DURATION_MS / 1000}s em ${API_URL}`);

  const latencies = [];
  const statusCounts = {};
  let errors = 0;
  const endTime = Date.now() + DURATION_MS;

  const workers = Array.from({ length: VUS }, async (_, vuIdx) => {
    let i = vuIdx;
    while (Date.now() < endTime) {
      const path = ENDPOINTS[i % ENDPOINTS.length];
      i++;
      const t0 = performance.now();
      try {
        const res = await fetch(`${API_URL}${path}`, {
          headers: { 'X-Tenant-Id': `00000000-0000-0000-0000-00000000000${(vuIdx % 9) + 1}` },
        });
        await res.arrayBuffer();
        const ms = performance.now() - t0;
        latencies.push(ms);
        statusCounts[res.status] = (statusCounts[res.status] ?? 0) + 1;
      } catch {
        errors++;
      }
    }
  });

  const tStart = performance.now();
  await Promise.all(workers);
  const totalSec = (performance.now() - tStart) / 1000;

  latencies.sort((a, b) => a - b);
  const totalReq = latencies.length + errors;
  const rps = totalReq / totalSec;

  console.log('\n=== RESULTADO DO TESTE DE CARGA ===');
  console.log(`Duração real      : ${totalSec.toFixed(2)}s`);
  console.log(`Total requisições : ${totalReq}`);
  console.log(`Throughput (RPS)  : ${rps.toFixed(1)} req/s`);
  console.log(`Erros de rede     : ${errors}`);
  console.log(`Status HTTP       : ${JSON.stringify(statusCounts)}`);
  console.log(`Latência P50      : ${percentile(latencies, 50).toFixed(2)} ms`);
  console.log(`Latência P95      : ${percentile(latencies, 95).toFixed(2)} ms`);
  console.log(`Latência P99      : ${percentile(latencies, 99).toFixed(2)} ms`);
  console.log(`Latência Máx      : ${(latencies[latencies.length - 1] ?? 0).toFixed(2)} ms`);
}

main();
