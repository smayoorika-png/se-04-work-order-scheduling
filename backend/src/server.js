import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { pool } from './db.js';
import { assignWorkOrder } from './services/schedulingService.js';

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

function requireRole(...roles) {
  return (req, res, next) => {
    const role = req.headers['x-role'];
    if (!role || !roles.includes(role)) {
      return res.status(403).json({ success: false, message: 'Forbidden: role not allowed' });
    }
    next();
  };
}

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Work Order Scheduling API is running!' });
});

app.get('/api/health/db', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ success: true, message: 'Database connected' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/dashboard
app.get('/api/dashboard', async (req, res) => {
  try {
    const [orders] = await pool.query('SELECT status FROM work_orders');
    const [techs] = await pool.query('SELECT id, is_active FROM technicians');
    const [assigns] = await pool.query(
      `SELECT planned_start, planned_end FROM schedule_assignments WHERE status IN ('Assigned','In progress')`
    );
    const total = orders.length;
    const planned = orders.filter(o => o.status === 'Planned').length;
    const completed = orders.filter(o => o.status === 'Completed').length;
    const cancelled = orders.filter(o => o.status === 'Cancelled').length;
    const inProgress = orders.filter(o => o.status === 'In progress').length;
    const assigned = orders.filter(o => o.status === 'Assigned').length;
    const activeTechs = techs.filter(t => t.is_active).length;
    const totalMinutes = assigns.reduce(
      (sum, a) => sum + (new Date(a.planned_end) - new Date(a.planned_start)) / 60000, 0
    );
    const avgUtil = activeTechs > 0 ? Math.round((totalMinutes / (activeTechs * 480)) * 100) : 0;
    res.json({
      success: true,
      data: {
        total, planned, completed, cancelled, inProgress, assigned,
        activeTechs, totalTechs: techs.length, avgUtil, totalMinutes
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/clients
app.get('/api/clients', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT customer_ref,
              COUNT(*) AS total_orders,
              SUM(CASE WHEN status='Completed' THEN 1 ELSE 0 END) AS completed,
              SUM(CASE WHEN status='Planned' THEN 1 ELSE 0 END) AS planned,
              SUM(CASE WHEN status='Cancelled' THEN 1 ELSE 0 END) AS cancelled,
              GROUP_CONCAT(DISTINCT service_address) AS addresses
       FROM work_orders
       GROUP BY customer_ref
       ORDER BY total_orders DESC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/alerts
app.get('/api/alerts', async (req, res) => {
  try {
    const alerts = [];
    const [unassigned] = await pool.query("SELECT COUNT(*) AS cnt FROM work_orders WHERE status='Planned'");
    if (unassigned[0].cnt > 0) {
      alerts.push({
        type: 'warning',
        title: 'Unassigned Jobs',
        message: unassigned[0].cnt + ' work order(s) waiting for dispatch'
      });
    }
    const [techs] = await pool.query('SELECT id, name FROM technicians WHERE is_active=TRUE');
    for (const t of techs) {
      const [assigns] = await pool.query(
        "SELECT planned_start, planned_end FROM schedule_assignments WHERE technician_id=? AND status IN ('Assigned','In progress')",
        [t.id]
      );
      const total = assigns.reduce(
        (s, a) => s + (new Date(a.planned_end) - new Date(a.planned_start)) / 60000, 0
      );
      const util = Math.round((total / 480) * 100);
      if (util >= 80) {
        alerts.push({
          type: 'danger',
          title: 'Overloaded Technician',
          message: t.name + ' is at ' + util + '% utilisation'
        });
      }
    }
    const [inProg] = await pool.query("SELECT COUNT(*) AS cnt FROM work_orders WHERE status='In progress'");
    if (inProg[0].cnt > 0) {
      alerts.push({
        type: 'info',
        title: 'In-Progress Work',
        message: inProg[0].cnt + ' job(s) currently in progress'
      });
    }
    res.json({ success: true, data: alerts });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/reports
app.get('/api/reports', async (req, res) => {
  try {
    const [techStats] = await pool.query(`
      SELECT t.id, t.name,
             COUNT(sa.id) AS total_assignments,
             SUM(CASE WHEN sa.status='Completed' THEN 1 ELSE 0 END) AS completed,
             COALESCE(SUM(CASE WHEN sa.status='Completed' THEN sa.actual_minutes ELSE 0 END), 0) AS actual_minutes,
             COALESCE(SUM(CASE WHEN sa.status IN ('Assigned','In progress','Completed') THEN
               TIMESTAMPDIFF(MINUTE, sa.planned_start, sa.planned_end) ELSE 0 END), 0) AS planned_minutes
      FROM technicians t
      LEFT JOIN schedule_assignments sa ON sa.technician_id = t.id
      GROUP BY t.id
      ORDER BY t.name
    `);
    for (const t of techStats) {
      t.utilisation = Math.round((t.planned_minutes / 480) * 100);
      t.completion_rate = t.total_assignments > 0
        ? Math.round((t.completed / t.total_assignments) * 100) : 0;
    }
    const [skillStats] = await pool.query(`
      SELECT s.name AS skill,
             COUNT(DISTINCT ts.technician_id) AS technicians,
             COUNT(DISTINCT wo.id) AS work_orders
      FROM skills s
      LEFT JOIN technician_skills ts ON ts.skill_id = s.id
      LEFT JOIN work_orders wo ON wo.required_skill_id = s.id
      GROUP BY s.id
    `);
    res.json({ success: true, data: { techStats, skillStats } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/skills
app.get('/api/skills', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT s.id, s.name,
             COUNT(DISTINCT ts.technician_id) AS technician_count,
             COUNT(DISTINCT wo.id) AS order_count
      FROM skills s
      LEFT JOIN technician_skills ts ON ts.skill_id = s.id
      LEFT JOIN work_orders wo ON wo.required_skill_id = s.id
      GROUP BY s.id
      ORDER BY s.id
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/schedule/week?start=YYYY-MM-DD
app.get('/api/schedule/week', async (req, res) => {
  try {
    const { start } = req.query;
    if (!start) return res.status(400).json({ success: false, message: 'start date required' });
    const startDate = new Date(start + 'T00:00:00');
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      days.push(d.toISOString().split('T')[0]);
    }
    const [assigns] = await pool.query(
      `SELECT sa.id, sa.work_order_id, sa.technician_id, sa.planned_start, sa.planned_end, sa.status,
              wo.job_summary, wo.priority, t.name AS technician_name
       FROM schedule_assignments sa
       JOIN work_orders wo ON wo.id = sa.work_order_id
       JOIN technicians t ON t.id = sa.technician_id
       WHERE sa.status IN ('Assigned','In progress','Completed')
         AND sa.planned_start >= ? AND sa.planned_end <= ?
       ORDER BY sa.planned_start`,
      [days[0] + ' 00:00:00', days[6] + ' 23:59:59']
    );
    const byDay = {};
    days.forEach(d => { byDay[d] = []; });
    assigns.forEach(a => {
      const d = new Date(a.planned_start).toISOString().split('T')[0];
      if (byDay[d]) byDay[d].push(a);
    });
    res.json({ success: true, data: { days, byDay } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/technicians?skill=&start=&end=
app.get('/api/technicians', async (req, res) => {
  try {
    const { skill, start, end, work_order_id } = req.query;
    const [techs] = await pool.query(`
      SELECT t.id, t.name, t.is_active,
             GROUP_CONCAT(DISTINCT s.name) AS skills,
             GROUP_CONCAT(DISTINCT s.id) AS skill_ids,
             (SELECT MIN(start_time) FROM shifts WHERE technician_id=t.id) AS shift_start,
             (SELECT MAX(end_time) FROM shifts WHERE technician_id=t.id) AS shift_end
      FROM technicians t
      LEFT JOIN technician_skills ts ON ts.technician_id = t.id
      LEFT JOIN skills s ON s.id = ts.skill_id
      GROUP BY t.id
      ORDER BY t.id
    `);
    let result = techs;
    if (skill) {
      result = techs.filter(t => (t.skills || '').toLowerCase().split(',').includes(skill.toLowerCase()));
    }
    if (start && end) {
      const startDate = new Date(start);
      const endDate = new Date(end);
      if (!(startDate < endDate)) return res.status(400).json({success:false,message:'Start must be before end'});
      const dayOfWeek = (startDate.getDay() + 6) % 7;
      for (const t of result) {
        const [shiftRows] = await pool.query(
          'SELECT start_time, end_time FROM shifts WHERE technician_id = ? AND day_of_week = ?',
          [t.id, dayOfWeek]
        );
        t.available = false;
        t.shift_fit = false;
        if (shiftRows.length) {
          const s = startDate.toTimeString().slice(0, 8);
          const e = endDate.toTimeString().slice(0, 8);
          t.shift_start = shiftRows[0].start_time;
          t.shift_end = shiftRows[0].end_time;
          t.shift_fit = startDate.toDateString() === endDate.toDateString() && s >= shiftRows[0].start_time && e <= shiftRows[0].end_time;
        }
        const [existing] = await pool.query(
          `SELECT id, planned_start, planned_end, status FROM schedule_assignments
           WHERE technician_id = ? AND status IN ('Assigned','In progress')
             AND work_order_id <> ? AND planned_start < ? AND planned_end > ?`,
          [t.id, Number(work_order_id)||0, endDate, startDate]
        );
        t.conflicts = existing;
        t.available = t.is_active && t.shift_fit && existing.length === 0;

        const dayStart = start.slice(0, 10) + ' 00:00:00';
        const dayEnd = start.slice(0, 10) + ' 23:59:59';
        const [dayAssigns] = await pool.query(
          `SELECT planned_start, planned_end FROM schedule_assignments
           WHERE technician_id = ? AND status IN ('Assigned','In progress')
             AND planned_start <= ? AND planned_end >= ?`,
          [t.id, dayEnd, dayStart]
        );
        const dayMinutes = dayAssigns.reduce(
          (sum, a) => sum + (new Date(a.planned_end) - new Date(a.planned_start)) / 60000, 0
        );

        const hasSkill = skill
          ? (t.skills || '').toLowerCase().split(',').includes(skill.toLowerCase())
          : true;
        const skillScore = hasSkill ? 50 : 0;
        const availScore = t.available ? 30 : 0;
        const newTotal = dayMinutes + (endDate - startDate) / 60000;
        const utilisation = newTotal / 480;
        const capacityScore = utilisation <= 0.6 ? 20 : utilisation <= 0.85 ? 12 : 5;

        t.match_score = skillScore + availScore + capacityScore;
        t.match_label = t.match_score >= 85 ? 'Best Match'
          : t.match_score >= 65 ? 'Good Match'
          : t.match_score >= 45 ? 'Fair Match' : 'Poor Match';
        t.day_minutes = dayMinutes;
      }
      result.sort((a, b) => b.match_score - a.match_score);
    }
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Create a technician with a weekday shift and skill tags atomically.
app.post('/api/technicians', requireRole('Dispatcher'), async (req,res) => {
  const { name, is_active=true, skill_ids, start_time, end_time } = req.body;
  const validTime = v => typeof v==='string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
  if (typeof name!=='string' || !name.trim() || name.length>100 ||
      !Array.isArray(skill_ids) || !skill_ids.length || !skill_ids.every(Number.isInteger) ||
      !validTime(start_time) || !validTime(end_time) || start_time>=end_time || typeof is_active!=='boolean') {
    return res.status(400).json({success:false,message:'Name, skills and valid shift start/end are required'});
  }
  const conn=await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result]=await conn.query('INSERT INTO technicians (name,is_active) VALUES (?,?)',[name.trim(),is_active]);
    const id=result.insertId;
    for (const skill of new Set(skill_ids)) await conn.query('INSERT INTO technician_skills (technician_id,skill_id) VALUES (?,?)',[id,skill]);
    for(let day=0;day<5;day++) await conn.query('INSERT INTO shifts (technician_id,day_of_week,start_time,end_time) VALUES (?,?,?,?)',[id,day,start_time,end_time]);
    await conn.commit();res.status(201).json({success:true,data:{id}});
  } catch(error){await conn.rollback();res.status(400).json({success:false,message:'Unable to create technician; check skill tags and shift values'});}
  finally{conn.release();}
});

// GET /api/work-orders/:id/events
app.get('/api/work-orders/:id/events', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, event_type, payload, created_at
       FROM schedule_events
       WHERE work_order_id = ?
       ORDER BY created_at DESC`,
      [req.params.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});
// GET /api/job-types - Group jobs by required skill (service category)
app.get('/api/job-types', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT s.id, s.name AS job_type,
             COUNT(wo.id) AS total_jobs,
             COALESCE(SUM(wo.planned_duration_minutes), 0) AS total_planned_minutes,
             COUNT(DISTINCT ts.technician_id) AS qualified_techs
      FROM skills s
      LEFT JOIN work_orders wo ON wo.required_skill_id = s.id
      LEFT JOIN technician_skills ts ON ts.skill_id = s.id
      GROUP BY s.id
      ORDER BY total_jobs DESC
    `);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/workflows - Status transition rules
app.get('/api/workflows', async (req, res) => {
  try {
    const [counts] = await pool.query(`
      SELECT status, COUNT(*) AS count
      FROM work_orders
      GROUP BY status
    `);
    const statusMap = {};
    counts.forEach(c => { statusMap[c.status] = c.count; });

    const workflows = [
      {
        from: 'Planned',
        to: ['Assigned', 'Cancelled'],
        description: 'Dispatcher assigns a technician or cancels before start',
        rule: 'Requires skill match + shift fit + no overlap'
      },
      {
        from: 'Assigned',
        to: ['In progress', 'Cancelled', 'Assigned'],
        description: 'Technician starts work; dispatcher can reschedule or cancel before start',
        rule: 'No free reassignment after work starts'
      },
      {
        from: 'In progress',
        to: ['Completed'],
        description: 'Technician completes with notes + actual minutes',
        rule: 'Actual minutes must be positive; notes mandatory'
      },
      {
        from: 'Completed',
        to: [],
        description: 'Terminal state — actual duration preserved',
        rule: 'Audit history immutable'
      },
      {
        from: 'Cancelled',
        to: [],
        description: 'Terminal state — time slot released',
        rule: 'Assignment marked Cancelled; capacity freed'
      }
    ];

    res.json({ success: true, data: { workflows, counts: statusMap } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/work-orders (with unassigned_reason)
app.get('/api/work-orders', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT wo.*, s.name AS required_skill, sa.technician_id, sa.planned_start, sa.planned_end, sa.actual_minutes, sa.actual_start, sa.actual_end, sa.notes
       FROM work_orders wo
       JOIN skills s ON s.id = wo.required_skill_id
       LEFT JOIN schedule_assignments sa ON sa.id=(SELECT MAX(id) FROM schedule_assignments WHERE work_order_id=wo.id)
       WHERE (? <> 'Technician' OR sa.technician_id=?)
       ORDER BY wo.id DESC`, [req.headers['x-role'] || '', Number(req.headers['x-technician-id']) || 0]
    );
    for (const wo of rows) {
      if (wo.status === 'Planned') {
        const [techs] = await pool.query(
          `SELECT t.id FROM technicians t
           JOIN technician_skills ts ON ts.technician_id = t.id
           WHERE t.is_active = TRUE AND ts.skill_id = ?`,
          [wo.required_skill_id]
        );
        wo.unassigned_reason = techs.length === 0
          ? 'No active technician has skill: ' + wo.required_skill
          : techs.length + ' skill-qualified technician(s); select a time to check availability';
      }
    }
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/work-orders', requireRole('Dispatcher'), async (req, res) => {
  try {
    const { customer_ref, job_summary, required_skill_id, priority, planned_duration_minutes, service_address } = req.body;
    if (!customer_ref || !job_summary || !required_skill_id || !planned_duration_minutes || planned_duration_minutes <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid input' });
    }
    const [r] = await pool.query(
      'INSERT INTO work_orders (customer_ref, job_summary, required_skill_id, priority, planned_duration_minutes, service_address) VALUES (?,?,?,?,?,?)',
      [customer_ref, job_summary, required_skill_id, priority || 'Medium', planned_duration_minutes, service_address || null]
    );
    res.status(201).json({ success: true, data: { id: r.insertId } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/work-orders/:id/assign', requireRole('Dispatcher'), async (req, res) => {
  try {
    const { technician_id, planned_start, planned_end } = req.body;
    const result = await assignWorkOrder({
      workOrderId: req.params.id,
      technicianId: technician_id,
      plannedStart: planned_start,
      plannedEnd: planned_end,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// Start work and preserve the actual start independently of planned time.
app.post('/api/work-orders/:id/start', requireRole('Technician'), async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [orders] = await conn.query("SELECT status FROM work_orders WHERE id=? FOR UPDATE", [req.params.id]);
    if (orders[0]?.status !== 'Assigned') throw new Error('Only assigned work can be started');
    const [rows] = await conn.query("SELECT id, technician_id FROM schedule_assignments WHERE work_order_id=? AND status='Assigned' FOR UPDATE", [req.params.id]);
    if (rows.length !== 1) throw new Error('Expected one active assignment');
    if (rows[0].technician_id !== Number(req.headers['x-technician-id'])) throw new Error('Work order is not assigned to this technician');
    await conn.query("UPDATE schedule_assignments SET status='In progress', actual_start=NOW(), version=version+1 WHERE id=?", [rows[0].id]);
    await conn.query("UPDATE work_orders SET status='In progress', version=version+1 WHERE id=?", [req.params.id]);
    await conn.query("INSERT INTO schedule_events (work_order_id, assignment_id, event_type) VALUES (?,?,'STARTED')", [req.params.id,rows[0].id]);
    await conn.commit();
    res.json({success:true});
  } catch (err) {
    await conn.rollback(); res.status(400).json({success:false,message:err.message});
  } finally { conn.release(); }
});

app.post('/api/work-orders/:id/complete', requireRole('Technician'), async (req, res) => {
  const { notes, actual_minutes } = req.body;
  if (typeof notes !== 'string' || !notes.trim() || !Number.isInteger(actual_minutes) || actual_minutes <= 0) {
    return res.status(400).json({ success: false, message: 'Completion notes and positive actual_minutes required' });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [orders] = await conn.query('SELECT status FROM work_orders WHERE id=? FOR UPDATE', [req.params.id]);
    if (orders[0]?.status !== 'In progress') throw new Error('Start the work order before completing it');
    const [rows] = await conn.query(
      "SELECT id, technician_id FROM schedule_assignments WHERE work_order_id=? AND status='In progress' FOR UPDATE",
      [req.params.id]
    );
    if (rows.length !== 1) throw new Error('No active assignment to complete');
    if (rows[0].technician_id !== Number(req.headers['x-technician-id'])) throw new Error('Work order is not assigned to this technician');
    await conn.query(
      "UPDATE schedule_assignments SET status='Completed', notes=?, actual_minutes=?, actual_end=NOW(), version=version+1 WHERE id=?",
      [notes.trim(), actual_minutes, rows[0].id]
    );
    await conn.query("UPDATE work_orders SET status='Completed', version=version+1 WHERE id=?", [req.params.id]);
    await conn.query(
      "INSERT INTO schedule_events (work_order_id, assignment_id, event_type, payload) VALUES (?,?,'COMPLETED',?)",
      [req.params.id, rows[0].id, JSON.stringify({ notes, actual_minutes })]
    );
    await conn.commit();
    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    res.status(400).json({ success: false, message: err.message });
  } finally { conn.release(); }
});

app.post('/api/work-orders/:id/cancel', requireRole('Dispatcher'), async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [orders] = await conn.query('SELECT status FROM work_orders WHERE id=? FOR UPDATE', [req.params.id]);
    if (!['Planned','Assigned'].includes(orders[0]?.status)) throw new Error('Only planned or assigned work can be cancelled');
    const [rows] = await conn.query(
      "SELECT id FROM schedule_assignments WHERE work_order_id=? AND status='Assigned' FOR UPDATE",
      [req.params.id]
    );
    if (rows.length) {
      await conn.query("UPDATE schedule_assignments SET status='Cancelled', version=version+1 WHERE work_order_id=? AND status='Assigned'", [req.params.id]);
    }
    await conn.query("UPDATE work_orders SET status='Cancelled', version=version+1 WHERE id=?", [req.params.id]);
    await conn.query("INSERT INTO schedule_events (work_order_id, event_type) VALUES (?, 'CANCELLED')", [req.params.id]);
    await conn.commit();
    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    res.status(400).json({ success: false, message: err.message });
  } finally { conn.release(); }
});

// GET /api/workload?date=YYYY-MM-DD
app.get('/api/workload', async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) return res.status(400).json({ success: false, message: 'date required' });
    const [techs] = await pool.query('SELECT id, name, is_active FROM technicians ORDER BY id');
    const dayStart = date + ' 00:00:00';
    const dayEnd = date + ' 23:59:59';
    for (const t of techs) {
      const [assigns] = await pool.query(
        `SELECT sa.id, sa.work_order_id, sa.planned_start, sa.planned_end, sa.status,
                wo.job_summary, wo.priority, wo.customer_ref, s.name AS required_skill
         FROM schedule_assignments sa
         JOIN work_orders wo ON wo.id = sa.work_order_id
         JOIN skills s ON s.id = wo.required_skill_id
         WHERE sa.technician_id = ?
           AND sa.status IN ('Assigned','In progress','Completed')
           AND sa.planned_start <= ? AND sa.planned_end >= ?
         ORDER BY sa.planned_start`,
        [t.id, dayEnd, dayStart]
      );
      const d = new Date(date + 'T00:00:00');
      const dayOfWeek = (d.getDay() + 6) % 7;
      const [shiftRows] = await pool.query(
        'SELECT start_time, end_time FROM shifts WHERE technician_id = ? AND day_of_week = ?',
        [t.id, dayOfWeek]
      );
      const [skillRows] = await pool.query(
        `SELECT s.name FROM technician_skills ts
         JOIN skills s ON s.id = ts.skill_id
         WHERE ts.technician_id = ?`,
        [t.id]
      );
      const activeAssigns = assigns;
      const total = activeAssigns.reduce(
        (sum, a) => sum + (new Date(a.planned_end) - new Date(a.planned_start)) / 60000, 0
      );
      t.assignments = assigns;
      t.planned_minutes = total;
      const timeMinutes = value => { const [h,m] = value.split(':').map(Number); return h*60+m; };
      const shiftMinutes = shiftRows.length && t.is_active ? timeMinutes(shiftRows[0].end_time) - timeMinutes(shiftRows[0].start_time) : 0;
      t.planned_utilisation = shiftMinutes > 0 ? Math.round(total / shiftMinutes * 100) : 0;
      t.free_minutes = Math.max(0, shiftMinutes-total);
      t.shift_start = shiftRows[0]?.start_time || null;
      t.shift_end = shiftRows[0]?.end_time || null;
      t.skills = skillRows.map(s => s.name);
    }
    res.json({ success: true, data: techs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, async () => {
  console.log('🚀 Server running on http://localhost:' + PORT);
  try {
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    console.log('✅ MySQL connected successfully');
  } catch (err) {
    console.error('❌ MySQL connection failed:', err.message);
  }
});