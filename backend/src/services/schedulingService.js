import { pool } from '../db.js';

// Half-open interval overlap: [aStart, aEnd) vs [bStart, bEnd)
// Back-to-back (aEnd === bStart) is NOT overlap
export function intervalsOverlap(aStart, aEnd, bStart, bEnd) {
  const norm = (d) => {
    if (d instanceof Date) {
      const pad = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    }
    return String(d).replace('T', ' ').slice(0, 19);
  };
  const aS = norm(aStart), aE = norm(aEnd), bS = norm(bStart), bE = norm(bEnd);
  return aS < bE && bS < aE;
}
export async function assignWorkOrder({ workOrderId, technicianId, plannedStart, plannedEnd }) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Lock work order
    const [woRows] = await conn.query(
      'SELECT * FROM work_orders WHERE id = ? FOR UPDATE',
      [workOrderId]
    );
    if (woRows.length === 0) throw new Error('Work order not found');
    const wo = woRows[0];

    if (!['Planned','Assigned'].includes(wo.status)) {
      throw new Error('Cannot assign work order in status: ' + wo.status);
    }

    // 2. Lock technician
    const [techRows] = await conn.query(
      'SELECT * FROM technicians WHERE id = ? FOR UPDATE',
      [technicianId]
    );
    if (techRows.length === 0) throw new Error('Technician not found');
    if (!techRows[0].is_active) throw new Error('Technician is inactive');

    // 3. Skill check
    const [skillRows] = await conn.query(
      'SELECT 1 FROM technician_skills WHERE technician_id = ? AND skill_id = ?',
      [technicianId, wo.required_skill_id]
    );
    if (skillRows.length === 0) throw new Error('Technician lacks required skill');

    // 4. Time bounds
    const start = new Date(plannedStart);
    const end = new Date(plannedEnd);
    if (!(start < end)) throw new Error('Start must be before end');
    if (start.toDateString() !== end.toDateString()) throw new Error('Assignment must stay within one shift day');
    if ((end-start)/60000 < wo.planned_duration_minutes) throw new Error('Time window is shorter than planned duration');

    // 5. Shift containment (day_of_week: 0=Mon)
    const dayOfWeek = (start.getDay() + 6) % 7;
    const [shiftRows] = await conn.query(
      'SELECT start_time, end_time FROM shifts WHERE technician_id = ? AND day_of_week = ?',
      [technicianId, dayOfWeek]
    );
    if (shiftRows.length === 0) throw new Error('No shift defined for this day');

    const startTime = start.toTimeString().slice(0,8);
    const endTime = end.toTimeString().slice(0,8);
    if (startTime < shiftRows[0].start_time || endTime > shiftRows[0].end_time) {
      throw new Error('Assignment outside technician shift');
    }

    // 6. Current read under the technician lock: serialize overlap checks.
    // Rescheduling excludes the existing assignment for this order, then supersedes it.
    const [previous] = await conn.query(
      "SELECT id, technician_id, planned_start, planned_end FROM schedule_assignments WHERE work_order_id=? AND status='Assigned' FOR UPDATE", [workOrderId]
    );
    const [existing] = await conn.query(
      "SELECT id, planned_start, planned_end FROM schedule_assignments WHERE technician_id=? AND work_order_id<>? AND status IN ('Assigned','In progress') FOR UPDATE",
      [technicianId, workOrderId]
    );
    for (const row of existing) {
      if (intervalsOverlap(start, end, row.planned_start, row.planned_end)) {
        throw new Error('Overlapping assignment exists for this technician');
      }
    }
    if (previous.length) {
      await conn.query("UPDATE schedule_assignments SET status='Cancelled', version=version+1 WHERE work_order_id=? AND status='Assigned'", [workOrderId]);
    }

    // 7. Insert assignment
    const [ins] = await conn.query(
      "INSERT INTO schedule_assignments (work_order_id, technician_id, planned_start, planned_end, status) VALUES (?, ?, ?, ?, 'Assigned')",
      [workOrderId, technicianId, plannedStart, plannedEnd]
    );

    // 8. Update work order
    await conn.query(
      "UPDATE work_orders SET status='Assigned', version=version+1 WHERE id=?",
      [workOrderId]
    );

    // 9. Schedule event (same transaction)
    await conn.query(
      "INSERT INTO schedule_events (work_order_id, assignment_id, event_type, payload) VALUES (?, ?, ?, ?)",
      [workOrderId, ins.insertId, previous.length ? 'RESCHEDULED' : 'ASSIGNED', JSON.stringify({ technicianId, plannedStart, plannedEnd, previous })]
    );

    await conn.commit();
    return { assignmentId: ins.insertId };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
