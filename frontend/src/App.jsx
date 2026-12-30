import { useState, useEffect } from 'react';

const API = 'http://localhost:5000';
const DAY_START_HOUR = 8;
const TOTAL_HOURS = 10;

const AVATAR_COLORS = [
  'linear-gradient(135deg,#6366f1,#3b82f6)',
  'linear-gradient(135deg,#f59e0b,#ef4444)',
  'linear-gradient(135deg,#10b981,#059669)',
  'linear-gradient(135deg,#8b5cf6,#ec4899)',
];

function initials(name) {
  return (name || '?').split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase();
}

function StatusBadge({ status }) {
  const map = {
    'Planned': 'badge-planned', 'Assigned': 'badge-assigned',
    'In progress': 'badge-progress', 'Completed': 'badge-completed',
    'Cancelled': 'badge-cancelled',
  };
  return <span className={`badge ${map[status] || 'badge-planned'}`}>{status}</span>;
}

function PriorityBadge({ priority }) {
  const map = { High: 'badge-high', Medium: 'badge-medium', Low: 'badge-low' };
  return <span className={`badge ${map[priority] || 'badge-medium'}`}>{priority}</span>;
}

export default function App() {
  const [tab, setTab] = useState('dash');
  const [role, setRole] = useState('Dispatcher');
  const [orders, setOrders] = useState([]);
  const [techs, setTechs] = useState([]);
  const [workload, setWorkload] = useState([]);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [msg, setMsg] = useState({ text: '', type: 'success' });
  const [filterStatus, setFilterStatus] = useState('All');
  const [eventsModal, setEventsModal] = useState(null);
  const [assignOrder, setAssignOrder] = useState(null);
  const [assignStart, setAssignStart] = useState('');
  const [assignEnd, setAssignEnd] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [selectedTechId, setSelectedTechId] = useState(null);
  const [dash, setDash] = useState(null);
  const [clients, setClients] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [reports, setReports] = useState(null);
  const [skills, setSkills] = useState([]);
  const [weekStart, setWeekStart] = useState(() => {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    d.setDate(diff);
    return d.toISOString().split('T')[0];
  });
  const [weekData, setWeekData] = useState(null);
  const [jobTypes, setJobTypes] = useState([]);
  const [workflows, setWorkflows] = useState(null);

  const headers = { 'Content-Type': 'application/json', 'x-role': role };

  function showMsg(text, type = 'success') {
    setMsg({ text, type });
    setTimeout(() => setMsg({ text: '', type: 'success' }), 4000);
  }

  async function loadOrders() {
    const j = await (await fetch(API + '/api/work-orders')).json();
    setOrders(j.data || []);
  }
  async function loadTechs() {
    const j = await (await fetch(API + '/api/technicians')).json();
    setTechs(j.data || []);
  }
  async function loadWorkload() {
    const j = await (await fetch(API + '/api/workload?date=' + date)).json();
    setWorkload(j.data || []);
  }
  async function loadDash() {
    const j = await (await fetch(API + '/api/dashboard')).json();
    setDash(j.data || null);
  }
  async function loadClients() {
    const j = await (await fetch(API + '/api/clients')).json();
    setClients(j.data || []);
  }
  async function loadAlerts() {
    const j = await (await fetch(API + '/api/alerts')).json();
    setAlerts(j.data || []);
  }
  async function loadReports() {
    const j = await (await fetch(API + '/api/reports')).json();
    setReports(j.data || null);
  }
  async function loadSkills() {
    const j = await (await fetch(API + '/api/skills')).json();
    setSkills(j.data || []);
  }
  async function loadWeek() {
    const j = await (await fetch(API + '/api/schedule/week?start=' + weekStart)).json();
    setWeekData(j.data || null);
  }
  async function loadJobTypes() {
    const j = await (await fetch(API + '/api/job-types')).json();
    setJobTypes(j.data || []);
  }
  async function loadWorkflows() {
    const j = await (await fetch(API + '/api/workflows')).json();
    setWorkflows(j.data || null);
  }

  async function openEvents(woId) {
    const j = await (await fetch(API + '/api/work-orders/' + woId + '/events')).json();
    setEventsModal({ orderId: woId, events: j.data || [] });
  }

  function openAssign(order) {
    setAssignOrder(order);
    setAssignStart(date + 'T10:00');
    setAssignEnd(date + 'T11:00');
    setTab('workload');
  }

  useEffect(() => {
    async function fetchCandidates() {
      if (!assignOrder || !assignStart || !assignEnd) return;
      const url = `${API}/api/technicians?skill=${encodeURIComponent(assignOrder.required_skill)}&start=${encodeURIComponent(assignStart + ':00')}&end=${encodeURIComponent(assignEnd + ':00')}`;
      const j = await (await fetch(url)).json();
      setCandidates(j.data || []);
      setSelectedTechId(null);
    }
    fetchCandidates();
  }, [assignOrder, assignStart, assignEnd]);

  async function doAssign() {
    if (!selectedTechId) { showMsg('Select a technician', 'error'); return; }
    const body = {
      technician_id: selectedTechId,
      planned_start: assignStart + ':00',
      planned_end: assignEnd + ':00',
    };
    const j = await (await fetch(API + '/api/work-orders/' + assignOrder.id + '/assign', {
      method: 'POST', headers, body: JSON.stringify(body)
    })).json();
    if (j.success) {
      showMsg('Assigned #' + assignOrder.id);
      setAssignOrder(null);
      loadOrders(); loadWorkload(); loadDash();
    } else {
      showMsg(j.message, 'error');
    }
  }

  useEffect(() => { loadOrders(); loadTechs(); loadDash(); }, []);
  useEffect(() => { if (tab === 'workload') loadWorkload(); }, [tab, date]);
  useEffect(() => { if (tab === 'schedule') loadWeek(); }, [tab, weekStart]);

  async function createOrder(e) {
    e.preventDefault();
    const f = e.target;
    const body = {
      customer_ref: f.customer_ref.value,
      job_summary: f.job_summary.value,
      required_skill_id: Number(f.required_skill_id.value),
      priority: f.priority.value,
      planned_duration_minutes: Number(f.planned_duration_minutes.value),
      service_address: f.service_address.value,
    };
    const j = await (await fetch(API + '/api/work-orders', { method: 'POST', headers, body: JSON.stringify(body) })).json();
    if (j.success) { showMsg('Work order #' + j.data.id + ' created'); f.reset(); loadOrders(); loadDash(); }
    else showMsg(j.message, 'error');
  }

  async function completeOrder(e, woId) {
    e.preventDefault();
    const f = e.target;
    const body = { notes: f.notes.value, actual_minutes: Number(f.actual_minutes.value) };
    const j = await (await fetch(API + '/api/work-orders/' + woId + '/complete', { method: 'POST', headers, body: JSON.stringify(body) })).json();
    if (j.success) showMsg('Completed #' + woId);
    else showMsg(j.message, 'error');
    loadOrders(); loadWorkload(); loadDash();
  }

  async function cancelOrder(woId) {
    const j = await (await fetch(API + '/api/work-orders/' + woId + '/cancel', { method: 'POST', headers })).json();
    if (j.success) showMsg('Cancelled #' + woId);
    else showMsg(j.message, 'error');
    loadOrders(); loadWorkload(); loadDash();
  }

  const stats = {
    total: orders.length,
    planned: orders.filter(o => o.status === 'Planned').length,
    assigned: orders.filter(o => o.status === 'Assigned' || o.status === 'In progress').length,
    completed: orders.filter(o => o.status === 'Completed').length,
  };

  const statuses = ['All', 'Planned', 'Assigned', 'In progress', 'Completed', 'Cancelled'];
  const filteredOrders = filterStatus === 'All' ? orders : orders.filter(o => o.status === filterStatus);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">F</div>
          <div>
            <div className="brand-name">FieldOps</div>
            <div className="brand-tag">Dispatch & Capacity</div>
          </div>
        </div>

        <div style={{ overflowY: 'auto' }}>
          <div className="nav-label">OPERATIONS</div>
          <button className={`nav-btn ${tab === 'dash' ? 'active' : ''}`} onClick={() => { setTab('dash'); loadDash(); }}>
            <span className="nav-icon">🏠</span> Dashboard
          </button>
          <button className={`nav-btn ${tab === 'quick' ? 'active' : ''}`} onClick={() => setTab('quick')}>
            <span className="nav-icon">⚡</span> Quick Actions
          </button>
          <button className={`nav-btn ${tab === 'workload' ? 'active' : ''}`} onClick={() => { setTab('workload'); loadWorkload(); }}>
            <span className="nav-icon">📊</span> Dispatch Board
          </button>
          <button className={`nav-btn ${tab === 'schedule' ? 'active' : ''}`} onClick={() => { setTab('schedule'); loadWeek(); }}>
            <span className="nav-icon">📅</span> Schedule
          </button>
          <button className={`nav-btn ${tab === 'orders' ? 'active' : ''}`} onClick={() => { setTab('orders'); loadOrders(); }}>
            <span className="nav-icon">📋</span> Jobs <span className="nav-badge">{orders.length}</span>
          </button>
          <button className={`nav-btn ${tab === 'techs' ? 'active' : ''}`} onClick={() => { setTab('techs'); loadTechs(); }}>
            <span className="nav-icon">👷</span> Technicians <span className="nav-badge">{techs.length}</span>
          </button>
          <button className={`nav-btn ${tab === 'clients' ? 'active' : ''}`} onClick={() => { setTab('clients'); loadClients(); }}>
            <span className="nav-icon">🏢</span> Clients
          </button>
          <button className={`nav-btn ${tab === 'reports' ? 'active' : ''}`} onClick={() => { setTab('reports'); loadReports(); }}>
            <span className="nav-icon">📈</span> Reports
          </button>
          <button className={`nav-btn ${tab === 'alerts' ? 'active' : ''}`} onClick={() => { setTab('alerts'); loadAlerts(); }}>
            <span className="nav-icon">🔔</span> Alerts
          </button>

          <div className="nav-label" style={{ marginTop: 16 }}>CONFIGURATION</div>
          <button className={`nav-btn ${tab === 'skills' ? 'active' : ''}`} onClick={() => { setTab('skills'); loadSkills(); }}>
            <span className="nav-icon">🛠</span> Skills & Services
          </button>
          <button className={`nav-btn ${tab === 'jobTypes' ? 'active' : ''}`} onClick={() => { setTab('jobTypes'); loadJobTypes(); }}>
            <span className="nav-icon">🏷️</span> Job Types
          </button>
          <button className={`nav-btn ${tab === 'workflows' ? 'active' : ''}`} onClick={() => { setTab('workflows'); loadWorkflows(); }}>
            <span className="nav-icon">🔄</span> Workflows
          </button>
          <button className={`nav-btn ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}>
            <span className="nav-icon">⚙️</span> Settings
          </button>
          <button className={`nav-btn ${tab === 'help' ? 'active' : ''}`} onClick={() => setTab('help')}>
            <span className="nav-icon">❓</span> Help & Support
          </button>
        </div>

        <div className="role-panel">
          <label>Active Role (x-role)</label>
          <select value={role} onChange={e => setRole(e.target.value)}>
            <option value="Dispatcher">Dispatcher</option>
            <option value="Technician">Technician</option>
            <option value="Manager">Manager</option>
          </select>
        </div>
      </aside>

      <main className="main">
        <header className="top-header">
          <div className="top-search">
            <input placeholder="Search work orders, technicians..." />
          </div>
          <div className="top-actions">
            <button className="icon-btn">🔔</button>
            <button className="icon-btn">⚙️</button>
            <div className="user-chip">
              <div className="user-avatar">{role[0]}</div>
              <div>
                <div className="user-name">{role}</div>
                <div className="user-role">SE-04 Session</div>
              </div>
            </div>
          </div>
        </header>

        <div className="content">
          <div className="page-head">
            <h1 className="page-title">
              {tab === 'dash' && 'Dashboard'}
              {tab === 'quick' && 'Quick Actions'}
              {tab === 'workload' && 'Dispatch Board'}
              {tab === 'schedule' && 'Schedule'}
              {tab === 'orders' && 'Work Orders'}
              {tab === 'techs' && 'Technician Directory'}
              {tab === 'clients' && 'Clients'}
              {tab === 'reports' && 'Reports & Analytics'}
              {tab === 'alerts' && 'Alerts'}
              {tab === 'skills' && 'Skills & Services'}
              {tab === 'jobTypes' && 'Job Types'}
              {tab === 'workflows' && 'Workflows'}
              {tab === 'settings' && 'Settings'}
              {tab === 'help' && 'Help & Support'}
            </h1>
            <div className="page-sub">Neirah Tech SE-04 · Smart Dispatch & Capacity Management</div>
          </div>

          {msg.text && (
            <div className={`alert ${msg.type === 'error' ? 'alert-error' : 'alert-success'}`}>
              {msg.type === 'error' ? '⚠️' : '✅'} {msg.text}
            </div>
          )}

          {/* SCHEDULE */}
          {tab === 'schedule' && (
            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Weekly Schedule</div>
                  <div className="panel-sub">All assignments this week</div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => {
                    const d = new Date(weekStart);
                    d.setDate(d.getDate() - 7);
                    setWeekStart(d.toISOString().split('T')[0]);
                  }}>← Prev</button>
                  <input type="date" value={weekStart} onChange={e => setWeekStart(e.target.value)} style={{ maxWidth: 160 }} />
                  <button className="btn btn-ghost btn-sm" onClick={() => {
                    const d = new Date(weekStart);
                    d.setDate(d.getDate() + 7);
                    setWeekStart(d.toISOString().split('T')[0]);
                  }}>Next →</button>
                  <button className="btn btn-sm" onClick={loadWeek}>Load</button>
                </div>
              </div>

              {!weekData && <div className="empty">Loading week...</div>}
              {weekData && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8 }}>
                  {weekData.days.map(d => {
                    const dateObj = new Date(d + 'T00:00:00');
                    const isToday = d === new Date().toISOString().split('T')[0];
                    const dayJobs = weekData.byDay[d] || [];
                    return (
                      <div key={d} style={{
                        background: isToday ? '#eff6ff' : '#f8fafc',
                        borderRadius: 10,
                        padding: 10,
                        border: isToday ? '2px solid #3b82f6' : '1px solid #e2e8f0',
                        minHeight: 160,
                      }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: isToday ? '#1e40af' : '#64748b', textTransform: 'uppercase' }}>
                          {dateObj.toLocaleDateString('en-US', { weekday: 'short' })}
                        </div>
                        <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 8, color: isToday ? '#1e40af' : '#0f172a' }}>
                          {dateObj.getDate()}
                        </div>
                        {dayJobs.length === 0 && (
                          <div style={{ fontSize: 10, color: '#cbd5e1', fontStyle: 'italic' }}>No jobs</div>
                        )}
                        {dayJobs.slice(0, 3).map(a => (
                          <div key={a.id} style={{
                            background: a.status === 'Completed' ? '#94a3b8'
                              : a.priority === 'High' ? '#ef4444'
                              : a.priority === 'Medium' ? '#3b82f6' : '#10b981',
                            color: '#fff', fontSize: 10, padding: '4px 6px',
                            borderRadius: 4, marginBottom: 4, fontWeight: 600,
                          }}>
                            {new Date(a.planned_start).toTimeString().slice(0, 5)} · {a.job_summary.substring(0, 16)}
                          </div>
                        ))}
                        {dayJobs.length > 3 && (
                          <div style={{ fontSize: 10, color: '#64748b' }}>+{dayJobs.length - 3} more</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* QUICK ACTIONS */}
          {tab === 'quick' && (
            <div style={{ display: 'grid', gap: 16 }}>
              <div className="panel">
                <div className="panel-header">
                  <div className="panel-title">Quick Actions</div>
                  <div className="panel-sub">Common dispatcher tasks</div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                  <button className="btn" onClick={() => setTab('orders')}>📋 View All Jobs</button>
                  <button className="btn" onClick={() => setTab('workload')}>📊 Open Dispatch Board</button>
                  <button className="btn" onClick={() => { setTab('alerts'); loadAlerts(); }}>🔔 Check Alerts</button>
                  <button className="btn" onClick={() => { setTab('reports'); loadReports(); }}>📈 View Reports</button>
                  <button className="btn" onClick={() => { setTab('clients'); loadClients(); }}>🏢 Client List</button>
                  <button className="btn" onClick={() => { setTab('techs'); loadTechs(); }}>👷 Technicians</button>
                </div>
              </div>
              <div className="panel">
                <div className="panel-header">
                  <div>
                    <div className="panel-title">Today's Summary</div>
                    <div className="panel-sub">{new Date().toDateString()}</div>
                  </div>
                </div>
                {dash && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
                    <div><div style={{ fontSize: 12, color: '#64748b' }}>Planned</div><div style={{ fontSize: 24, fontWeight: 700 }}>{dash.planned}</div></div>
                    <div><div style={{ fontSize: 12, color: '#64748b' }}>Assigned</div><div style={{ fontSize: 24, fontWeight: 700 }}>{dash.assigned}</div></div>
                    <div><div style={{ fontSize: 12, color: '#64748b' }}>Completed</div><div style={{ fontSize: 24, fontWeight: 700 }}>{dash.completed}</div></div>
                    <div><div style={{ fontSize: 12, color: '#64748b' }}>Utilisation</div><div style={{ fontSize: 24, fontWeight: 700 }}>{dash.avgUtil}%</div></div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* DASHBOARD */}
          {tab === 'dash' && (
            <>
              {!dash && <div className="empty">Loading dashboard...</div>}
              {dash && (
                <>
                  <div className="stats-grid">
                    <div className="stat-card blue">
                      <div className="stat-icon">📋</div>
                      <div className="stat-label">Total Tasks</div>
                      <div className="stat-value">{dash.total}</div>
                      <div className="stat-trend">All work orders</div>
                    </div>
                    <div className="stat-card green">
                      <div className="stat-icon">✅</div>
                      <div className="stat-label">Completed</div>
                      <div className="stat-value">{dash.completed}</div>
                      <div className="stat-trend">{dash.total > 0 ? Math.round((dash.completed / dash.total) * 100) : 0}% completion rate</div>
                    </div>
                    <div className="stat-card amber">
                      <div className="stat-icon">⏳</div>
                      <div className="stat-label">Unassigned</div>
                      <div className="stat-value">{dash.planned}</div>
                      <div className="stat-trend">Needs dispatch</div>
                    </div>
                    <div className="stat-card purple">
                      <div className="stat-icon">⚡</div>
                      <div className="stat-label">In Progress</div>
                      <div className="stat-value">{dash.inProgress + dash.assigned}</div>
                      <div className="stat-trend">Active assignments</div>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
                    <div className="panel" style={{ marginBottom: 0 }}>
                      <div className="panel-header">
                        <div>
                          <div className="panel-title">Fleet Utilisation</div>
                          <div className="panel-sub">Average across active technicians</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '16px 0' }}>
                        <div style={{
                          width: 140, height: 140, borderRadius: '50%',
                          background: `conic-gradient(#3b82f6 ${dash.avgUtil}%, #e2e8f0 0)`,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          <div style={{
                            width: 108, height: 108, borderRadius: '50%', background: '#fff',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            flexDirection: 'column'
                          }}>
                            <div style={{ fontSize: 28, fontWeight: 800 }}>{dash.avgUtil}%</div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>avg util</div>
                          </div>
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ marginBottom: 10 }}>
                            <div style={{ fontSize: 12, color: '#64748b' }}>Active Technicians</div>
                            <div style={{ fontSize: 22, fontWeight: 700 }}>{dash.activeTechs} / {dash.totalTechs}</div>
                          </div>
                          <div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>Total Planned Minutes</div>
                            <div style={{ fontSize: 22, fontWeight: 700 }}>{dash.totalMinutes} min</div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="panel" style={{ marginBottom: 0 }}>
                      <div className="panel-header">
                        <div>
                          <div className="panel-title">Status Breakdown</div>
                          <div className="panel-sub">Work order distribution</div>
                        </div>
                      </div>
                      {[
                        { label: 'Planned', value: dash.planned, color: '#6366f1' },
                        { label: 'Assigned', value: dash.assigned, color: '#3b82f6' },
                        { label: 'In progress', value: dash.inProgress, color: '#f59e0b' },
                        { label: 'Completed', value: dash.completed, color: '#10b981' },
                        { label: 'Cancelled', value: dash.cancelled, color: '#ef4444' },
                      ].map(row => (
                        <div key={row.label} style={{ marginBottom: 12 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                            <span style={{ fontWeight: 600 }}>{row.label}</span>
                            <span style={{ color: '#64748b' }}>{row.value}</span>
                          </div>
                          <div style={{ height: 8, background: '#e2e8f0', borderRadius: 999 }}>
                            <div style={{
                              height: '100%', borderRadius: 999, background: row.color,
                              width: dash.total > 0 ? (row.value / dash.total * 100) + '%' : '0%',
                              transition: 'width 0.4s'
                            }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {/* DISPATCH BOARD */}
          {tab === 'workload' && (
            <div className="gantt-layout">
              <div className="gantt-panel">
                <div className="gantt-toolbar">
                  <div>
                    <div className="gantt-title">{new Date(date + 'T00:00:00').toDateString()}</div>
                    <div className="gantt-sub">{workload.length} technicians · 08:00–18:00 window</div>
                  </div>
                  <div className="gantt-controls">
                    <input type="date" value={date} onChange={e => setDate(e.target.value)} style={{ maxWidth: 160 }} />
                    <button className="btn btn-ghost btn-sm" onClick={loadWorkload}>↻ Refresh</button>
                  </div>
                </div>

                <div className="gantt-grid">
                  <div className="gantt-grid-header">Technician</div>
                  <div className="gantt-hours">
                    {Array.from({ length: TOTAL_HOURS }).map((_, i) => (
                      <div key={i} className="gantt-hour-cell">
                        {String(DAY_START_HOUR + i).padStart(2, '0')}:00
                      </div>
                    ))}
                  </div>
                </div>

                {workload.map((t, ti) => {
                  const active = (t.assignments || []).filter(a => a.status !== 'Completed' && a.status !== 'Cancelled');
                  const util = t.planned_utilisation;
                  const statusDot = util >= 90 ? 'red' : util >= 50 ? 'amber' : 'green';
                  const statusLabel = util >= 90 ? 'Overloaded' : util >= 50 ? 'Busy' : 'Available';

                  let shiftBand = null;
                  if (t.shift_start && t.shift_end) {
                    const [sh, sm] = t.shift_start.split(':').map(Number);
                    const [eh, em] = t.shift_end.split(':').map(Number);
                    const left = ((sh + sm / 60 - DAY_START_HOUR) / TOTAL_HOURS) * 100;
                    const width = (((eh + em / 60) - (sh + sm / 60)) / TOTAL_HOURS) * 100;
                    shiftBand = <div className="gantt-shift-band" style={{ left: left + '%', width: width + '%' }} />;
                  }

                  return (
                    <div key={t.id} className="gantt-row">
                      <div className="gantt-tech-cell">
                        <div className="gantt-tech-name">
                          <div className="tech-avatar" style={{ background: AVATAR_COLORS[ti % AVATAR_COLORS.length] }}>
                            {initials(t.name)}
                          </div>
                          {t.name}
                        </div>
                        <div className="gantt-tech-skills">
                          {(t.skills || []).map(s => <span key={s} className="gantt-tech-skill">{s}</span>)}
                        </div>
                        <div className="gantt-tech-status">
                          <span className={`status-dot ${statusDot}`} />
                          {statusLabel} · {util}%
                        </div>
                      </div>

                      <div className="gantt-track">
                        {shiftBand}
                        {active.length === 0 && <div className="gantt-empty-row">No assignments</div>}
                        {active.map(a => {
                          const s = new Date(a.planned_start);
                          const e = new Date(a.planned_end);
                          const left = Math.max(0, Math.min(100, ((s.getHours() + s.getMinutes() / 60 - DAY_START_HOUR) / TOTAL_HOURS) * 100));
                          const width = Math.max(4, ((e - s) / 3600000 / TOTAL_HOURS) * 100);
                          let cls = 'gantt-job ';
                          if (a.status === 'In progress') cls += 's-in-progress';
                          else if (a.status === 'Completed') cls += 's-completed';
                          else if (a.priority === 'High') cls += 'p-high';
                          else if (a.priority === 'Medium') cls += 'p-medium';
                          else cls += 'p-low';
                          return (
                            <div key={a.id} className={cls} style={{ left: left + '%', width: `calc(${width}% - 4px)` }}
                                 title={`${a.job_summary} · ${a.status}`}>
                              <div className="gantt-job-title">{a.job_summary}</div>
                              <div className="gantt-job-time">{s.toTimeString().slice(0, 5)}–{e.toTimeString().slice(0, 5)}</div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="assign-panel">
                <div className="assign-panel-title">Assign Technician</div>
                <div className="assign-panel-sub">Smart match by skill, availability & capacity</div>

                {!assignOrder && (
                  <div className="empty" style={{ padding: '24px 8px' }}>
                    Select a Planned job → "🚀 Assign (Smart Match)"
                  </div>
                )}

                {assignOrder && (
                  <>
                    <div style={{ background: '#f8fafc', borderRadius: 10, padding: 12, marginBottom: 14, border: '1px solid #e2e8f0' }}>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>#{assignOrder.id} · {assignOrder.job_summary}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        {assignOrder.required_skill} · {assignOrder.planned_duration_minutes} min
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                      <div>
                        <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4 }}>Start</div>
                        <input type="datetime-local" value={assignStart} onChange={e => setAssignStart(e.target.value)} />
                      </div>
                      <div>
                        <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4 }}>End</div>
                        <input type="datetime-local" value={assignEnd} onChange={e => setAssignEnd(e.target.value)} />
                      </div>
                    </div>

                    <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', marginBottom: 8 }}>
                      ELIGIBLE TECHNICIANS ({candidates.length})
                    </div>

                    {candidates.map(c => (
                      <div key={c.id}
                           className={`candidate ${selectedTechId === c.id ? 'selected' : ''}`}
                           onClick={() => setSelectedTechId(c.id)}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>{c.name}</div>
                          <span className={`match-pill ${c.match_score >= 85 ? 'best' : c.match_score >= 65 ? 'good' : 'fair'}`}>
                            {c.match_score}%
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                          {c.match_label} {c.available ? '· ✅ Available' : '· ❌ Conflict'}
                        </div>
                      </div>
                    ))}

                    <button className="btn" style={{ width: '100%', marginTop: 12 }} disabled={!selectedTechId} onClick={doAssign}>
                      🚀 Assign & Dispatch
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* WORK ORDERS */}
          {tab === 'orders' && (
            <>
              <div className="stats-grid">
                <div className="stat-card blue">
                  <div className="stat-icon">📋</div>
                  <div className="stat-label">Total Jobs</div>
                  <div className="stat-value">{stats.total}</div>
                </div>
                <div className="stat-card amber">
                  <div className="stat-icon">⏳</div>
                  <div className="stat-label">Planned</div>
                  <div className="stat-value">{stats.planned}</div>
                </div>
                <div className="stat-card purple">
                  <div className="stat-icon">⚡</div>
                  <div className="stat-label">Active</div>
                  <div className="stat-value">{stats.assigned}</div>
                </div>
                <div className="stat-card green">
                  <div className="stat-icon">✅</div>
                  <div className="stat-label">Completed</div>
                  <div className="stat-value">{stats.completed}</div>
                </div>
              </div>

              {role === 'Dispatcher' && (
                <div className="panel">
                  <div className="panel-header">
                    <div className="panel-title">Create Work Order</div>
                  </div>
                  <form onSubmit={createOrder}>
                    <div className="form-grid">
                      <input name="customer_ref" placeholder="Customer Ref" required />
                      <input name="job_summary" placeholder="Job Summary" required />
                      <select name="required_skill_id" defaultValue="1">
                        <option value="1">Electrical</option>
                        <option value="2">Plumbing</option>
                        <option value="3">HVAC</option>
                        <option value="4">General</option>
                      </select>
                      <select name="priority" defaultValue="Medium">
                        <option>Low</option><option>Medium</option><option>High</option>
                      </select>
                      <input name="planned_duration_minutes" type="number" placeholder="Duration (min)" required />
                      <input name="service_address" placeholder="Address" />
                      <button type="submit" className="btn">+ Create</button>
                    </div>
                  </form>
                </div>
              )}

              <div className="panel">
                <div className="panel-header">
                  <div>
                    <div className="panel-title">Jobs ({filteredOrders.length})</div>
                    <div className="panel-sub">Filter by status</div>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={loadOrders}>↻ Refresh</button>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                  {statuses.map(s => (
                    <button key={s}
                      className={`btn btn-sm ${filterStatus === s ? '' : 'btn-ghost'}`}
                      onClick={() => setFilterStatus(s)}>
                      {s}
                    </button>
                  ))}
                </div>

                {filteredOrders.length === 0 && <div className="empty">No jobs match this filter.</div>}

                {filteredOrders.map(o => (
                  <div key={o.id} className="order-card">
                    <div className="order-head">
                      <div>
                        <div className="order-title">#{o.id} · {o.job_summary}</div>
                        <div className="order-meta">
                          {o.customer_ref} · {o.required_skill} · {o.planned_duration_minutes} min
                          {o.service_address ? ' · ' + o.service_address : ''}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <PriorityBadge priority={o.priority} />
                        <StatusBadge status={o.status} />
                      </div>
                    </div>

                    {o.status === 'Planned' && o.unassigned_reason && (
                      <div style={{ fontSize: 11, color: '#92400e', background: '#fef3c7', padding: '6px 10px', borderRadius: 6, marginTop: 8 }}>
                        ℹ️ {o.unassigned_reason}
                      </div>
                    )}

                    {role === 'Dispatcher' && o.status === 'Planned' && (
                      <div style={{ marginTop: 10 }}>
                        <button className="btn btn-sm" onClick={() => openAssign(o)}>
                          🚀 Assign (Smart Match)
                        </button>
                      </div>
                    )}

                    {role === 'Dispatcher' && o.status === 'Assigned' && (
                      <div style={{ marginTop: 10 }}>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => cancelOrder(o.id)}>Cancel</button>
                      </div>
                    )}

                    {(o.status === 'Assigned' || o.status === 'Completed' || o.status === 'Cancelled' || o.status === 'In progress') && (
                      <button className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => openEvents(o.id)}>
                        🕘 History
                      </button>
                    )}

                    {role === 'Technician' && o.status === 'Assigned' && (
                      <form onSubmit={e => completeOrder(e, o.id)} className="inline-form">
                        <input name="notes" placeholder="Completion notes" required style={{ maxWidth: 300 }} />
                        <input name="actual_minutes" type="number" placeholder="Actual min" required style={{ maxWidth: 130 }} />
                        <button type="submit" className="btn btn-success btn-sm">Complete</button>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {/* TECHNICIANS */}
          {tab === 'techs' && (
            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Technician Directory</div>
                  <div className="panel-sub">Skills, status and shifts</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={loadTechs}>↻ Refresh</button>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>ID</th><th>Name</th><th>Status</th><th>Skills</th></tr>
                  </thead>
                  <tbody>
                    {techs.map(t => (
                      <tr key={t.id}>
                        <td>#{t.id}</td>
                        <td><strong>{t.name}</strong></td>
                        <td>
                          <span className={`badge ${t.is_active ? 'badge-active' : 'badge-inactive'}`}>
                            {t.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td>{(t.skills || '').split(',').map(s => (
                          <span key={s} className="badge badge-skill" style={{ marginRight: 4 }}>{s}</span>
                        ))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CLIENTS */}
          {tab === 'clients' && (
            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Clients ({clients.length})</div>
                  <div className="panel-sub">Grouped by customer reference</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={loadClients}>↻ Refresh</button>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Customer Ref</th><th>Total Jobs</th><th>Planned</th><th>Completed</th><th>Cancelled</th><th>Addresses</th></tr>
                  </thead>
                  <tbody>
                    {clients.map(c => (
                      <tr key={c.customer_ref}>
                        <td><strong>{c.customer_ref}</strong></td>
                        <td>{c.total_orders}</td>
                        <td><span className="badge badge-planned">{c.planned}</span></td>
                        <td><span className="badge badge-completed">{c.completed}</span></td>
                        <td><span className="badge badge-cancelled">{c.cancelled}</span></td>
                        <td style={{ fontSize: 12, color: '#64748b' }}>{c.addresses || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* REPORTS */}
          {tab === 'reports' && (
            <>
              {!reports && <div className="empty">Loading reports...</div>}
              {reports && (
                <>
                  <div className="panel">
                    <div className="panel-header">
                      <div>
                        <div className="panel-title">Technician Performance</div>
                        <div className="panel-sub">Assignments, completion rate, utilisation</div>
                      </div>
                    </div>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr><th>Technician</th><th>Total</th><th>Completed</th><th>Completion %</th><th>Planned Min</th><th>Actual Min</th><th>Utilisation</th></tr>
                        </thead>
                        <tbody>
                          {reports.techStats.map(t => (
                            <tr key={t.id}>
                              <td><strong>{t.name}</strong></td>
                              <td>{t.total_assignments}</td>
                              <td>{t.completed}</td>
                              <td>
                                <span className={`badge ${t.completion_rate >= 70 ? 'badge-completed' : 'badge-planned'}`}>
                                  {t.completion_rate}%
                                </span>
                              </td>
                              <td>{t.planned_minutes} min</td>
                              <td>{t.actual_minutes} min</td>
                              <td>{t.utilisation}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="panel">
                    <div className="panel-header">
                      <div>
                        <div className="panel-title">Skill Coverage</div>
                        <div className="panel-sub">Technicians and jobs per skill</div>
                      </div>
                    </div>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr><th>Skill</th><th>Technicians</th><th>Work Orders</th></tr>
                        </thead>
                        <tbody>
                          {reports.skillStats.map(s => (
                            <tr key={s.skill}>
                              <td><strong>{s.skill}</strong></td>
                              <td>{s.technicians}</td>
                              <td>{s.work_orders}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {/* ALERTS */}
          {tab === 'alerts' && (
            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">System Alerts ({alerts.length})</div>
                  <div className="panel-sub">Live monitoring</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={loadAlerts}>↻ Refresh</button>
              </div>
              {alerts.length === 0 && <div className="empty">✅ No alerts. All systems healthy!</div>}
              {alerts.map((a, i) => (
                <div key={i} className={`alert ${a.type === 'danger' ? 'alert-error' : 'alert-success'}`} style={{ marginBottom: 12 }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>{a.title}</div>
                    <div style={{ fontSize: 12 }}>{a.message}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* SKILLS */}
          {tab === 'skills' && (
            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Skills & Services ({skills.length})</div>
                  <div className="panel-sub">Manage service categories</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={loadSkills}>↻ Refresh</button>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>ID</th><th>Skill</th><th>Technicians</th><th>Work Orders</th></tr>
                  </thead>
                  <tbody>
                    {skills.map(s => (
                      <tr key={s.id}>
                        <td>#{s.id}</td>
                        <td><strong>{s.name}</strong></td>
                        <td>{s.technician_count}</td>
                        <td>{s.order_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* JOB TYPES */}
          {tab === 'jobTypes' && (
            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Job Types ({jobTypes.length})</div>
                  <div className="panel-sub">Service categories grouped by skill</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={loadJobTypes}>↻ Refresh</button>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Job Type</th>
                      <th>Total Jobs</th>
                      <th>Planned Minutes</th>
                      <th>Qualified Techs</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobTypes.map(jt => (
                      <tr key={jt.id}>
                        <td>#{jt.id}</td>
                        <td><strong>{jt.job_type}</strong></td>
                        <td>{jt.total_jobs}</td>
                        <td>{jt.total_planned_minutes} min</td>
                        <td>{jt.qualified_techs}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* WORKFLOWS */}
          {tab === 'workflows' && (
            <>
              {!workflows && <div className="empty">Loading workflows...</div>}
              {workflows && (
                <>
                  <div className="panel">
                    <div className="panel-header">
                      <div>
                        <div className="panel-title">Status Distribution</div>
                        <div className="panel-sub">Current work orders by status</div>
                      </div>
                    </div>
                    <div className="stats-grid">
                      {Object.entries(workflows.counts).map(([status, count]) => (
                        <div key={status} className="stat-card blue">
                          <div className="stat-icon">📊</div>
                          <div className="stat-label">{status}</div>
                          <div className="stat-value">{count}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="panel">
                    <div className="panel-header">
                      <div>
                        <div className="panel-title">Status Transition Rules</div>
                        <div className="panel-sub">Enforced on server-side</div>
                      </div>
                    </div>
                    {workflows.workflows.map((wf, i) => (
                      <div key={i} style={{
                        border: '1px solid #e2e8f0', borderRadius: 10, padding: 16,
                        marginBottom: 12, background: '#f8fafc'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                          <span className="badge badge-assigned">{wf.from}</span>
                          <span style={{ color: '#64748b' }}>→</span>
                          {wf.to.length === 0
                            ? <span className="badge badge-completed">Terminal</span>
                            : wf.to.map(t => (
                                <span key={t} className="badge badge-planned" style={{ marginRight: 4 }}>{t}</span>
                              ))}
                        </div>
                        <div style={{ fontSize: 13, color: '#475569', marginBottom: 4 }}>{wf.description}</div>
                        <div style={{ fontSize: 12, color: '#64748b' }}>
                          <strong>Rule:</strong> {wf.rule}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {/* SETTINGS */}
          {tab === 'settings' && (
            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">System Settings</div>
              </div>
              <div style={{ display: 'grid', gap: 14 }}>
                <div><strong>API Base URL:</strong> {API}</div>
                <div><strong>Active Role:</strong> <span className="badge badge-assigned">{role}</span></div>
                <div><strong>Session:</strong> Neirah Tech SE-04</div>
                <div><strong>Version:</strong> 1.0.0</div>
                <div><strong>Stack:</strong> React + Vite · Node.js · Express 5 · MySQL 8.0</div>
              </div>
            </div>
          )}

          {/* HELP */}
          {tab === 'help' && (
            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">Help & Support</div>
              </div>
              <div style={{ display: 'grid', gap: 16 }}>
                <div>
                  <strong>API Health</strong>
                  <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
                    Endpoint: <code>{API}/api/health</code>
                  </div>
                </div>
                <div>
                  <strong>Documentation</strong>
                  <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
                    See <code>docs/API.md</code>, <code>docs/ER_DIAGRAM.md</code>, <code>docs/TEST_EVIDENCE.md</code>
                  </div>
                </div>
                <div>
                  <strong>Business Rules</strong>
                  <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
                    Skill match · Shift containment · Half-open overlap · Concurrency-safe (FOR UPDATE)
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {eventsModal && (
        <div className="modal-backdrop" onClick={() => setEventsModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-title">Activity Timeline · Order #{eventsModal.orderId}</div>
            <div className="modal-sub">Full audit trail</div>
            {eventsModal.events.length === 0 && <div className="empty">No events yet</div>}
            {eventsModal.events.map(ev => (
              <div key={ev.id} style={{ padding: '10px 0', borderBottom: '1px solid #f1f5f9', fontSize: 13 }}>
                <div style={{ fontWeight: 700 }}>{ev.event_type}</div>
                <div style={{ fontSize: 11, color: '#64748b' }}>
                  {new Date(ev.created_at).toLocaleString()}
                </div>
                {ev.payload && (
                  <div style={{ fontSize: 11, color: '#475569', marginTop: 4 }}>
                    {typeof ev.payload === 'string' ? ev.payload : JSON.stringify(ev.payload)}
                  </div>
                )}
              </div>
            ))}
            <div className="modal-actions">
              <button className="btn" onClick={() => setEventsModal(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}