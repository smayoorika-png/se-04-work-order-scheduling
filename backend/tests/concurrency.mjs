import assert from 'node:assert/strict';
import { pool } from '../src/db.js';
const base=process.env.API_URL || 'http://localhost:5000';
const headers={'Content-Type':'application/json','x-role':'Dispatcher'};
const ids=[];
async function create(ref) {
  const r=await fetch(base+'/api/work-orders',{method:'POST',headers,body:JSON.stringify({
    customer_ref:ref,job_summary:'Concurrency test',required_skill_id:1,planned_duration_minutes:60,service_address:'Test address'
  })});
  const j=await r.json();assert.equal(r.status,201,JSON.stringify(j));ids.push(j.data.id);return j.data.id;
}
async function assign(id,start,end){
  const r=await fetch(base+'/api/work-orders/'+id+'/assign',{method:'POST',headers,body:JSON.stringify({technician_id:1,planned_start:start,planned_end:end})});
  return {id,status:r.status,body:await r.json()};
}
try {
  // Run against a fresh demo DB; date is a Monday ten weeks ahead of today.
  const day=new Date(); day.setDate(day.getDate()+((8-day.getDay())%7)+70);
  const pad=n=>String(n).padStart(2,'0');
  const d=day.getFullYear()+'-'+pad(day.getMonth()+1)+'-'+pad(day.getDate());
  const a=await create('CONC-A-'+Date.now()),b=await create('CONC-B-'+Date.now());
  const results=await Promise.all([assign(a,d+'T14:00:00',d+'T15:00:00'),assign(b,d+'T14:00:00',d+'T15:00:00')]);
  const winners=results.filter(x=>x.status===200);assert.equal(winners.length,1,JSON.stringify(results));
  const loser=results.find(x=>x.status!==200);assert.equal(loser.status,400);
  const [assignments]=await pool.query('SELECT work_order_id,status FROM schedule_assignments WHERE work_order_id IN (?,?)',[a,b]);
  const [events]=await pool.query('SELECT work_order_id,event_type FROM schedule_events WHERE work_order_id IN (?,?)',[a,b]);
  const [orders]=await pool.query('SELECT id,status FROM work_orders WHERE id IN (?,?)',[a,b]);
  assert.equal(assignments.length,1);assert.equal(assignments[0].work_order_id,winners[0].id);
  assert.equal(events.length,1);assert.equal(events[0].work_order_id,winners[0].id);
  assert.equal(orders.find(x=>x.id===loser.id).status,'Planned');
  console.log('PASS: exactly one succeeded; rejected order remains Planned with no assignment or event.');
} finally {
  // Only remove test records created by this script.
  if(ids.length){
    await pool.query('DELETE FROM schedule_events WHERE work_order_id IN (?)',[ids]);
    await pool.query('DELETE FROM schedule_assignments WHERE work_order_id IN (?)',[ids]);
    await pool.query('DELETE FROM work_orders WHERE id IN (?)',[ids]);
  }
  await pool.end();
}
