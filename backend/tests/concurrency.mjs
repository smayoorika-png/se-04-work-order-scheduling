const base = 'http://localhost:5000';
const headers = { 'Content-Type': 'application/json', 'x-role': 'Dispatcher' };

async function createWO(ref) {
  const r = await fetch(base + '/api/work-orders', {
    method: 'POST', headers,
    body: JSON.stringify({
      customer_ref: ref,
      job_summary: 'Concurrency test',
      required_skill_id: 1,
      planned_duration_minutes: 60,
    })
  });
  return (await r.json()).data.id;
}

async function assign(woId, techId, start, end) {
  const r = await fetch(base + '/api/work-orders/' + woId + '/assign', {
    method: 'POST', headers,
    body: JSON.stringify({ technician_id: techId, planned_start: start, planned_end: end })
  });
  return { status: r.status, body: await r.json() };
}

async function main() {
  console.log('Creating 2 work orders...');
  const wo1 = await createWO('CONC-A-' + Date.now());
  const wo2 = await createWO('CONC-B-' + Date.now());
  console.log('WO1 =', wo1, ', WO2 =', wo2);

  const start = '2027-01-04T14:00:00';
const end   = '2027-01-04T15:00:00';

  console.log('Sending 2 concurrent assign requests...');
  const [r1, r2] = await Promise.all([
    assign(wo1, 1, start, end),
    assign(wo2, 1, start, end),
  ]);

  console.log('Response 1:', JSON.stringify(r1));
  console.log('Response 2:', JSON.stringify(r2));

  const successes = [r1, r2].filter(r => r.status === 200).length;
  console.log(successes === 1
    ? 'PASS: exactly one succeeded'
    : 'FAIL: expected 1 success, got ' + successes);
  }

main().catch(e => { console.error(e); process.exit(1); });
