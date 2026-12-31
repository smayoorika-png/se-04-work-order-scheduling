import { useState, useEffect } from 'react';
import { LayoutDashboard, Zap, CalendarRange, CalendarDays, ClipboardList, Users, Building2, ChartNoAxesCombined, Bell, Wrench, Tags, Workflow, Settings, CircleHelp, Search, Plus, RefreshCw, ArrowRight, Clock, CheckCircle2, AlertCircle, ChevronRight, ChevronLeft, Menu, X, History, Filter, CalendarClock, Play, ArrowUpRight } from 'lucide-react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const localTime = d => `${localDate(d)}T${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
const dateLabel = d => new Date(d+'T00:00:00').toLocaleDateString('en-GB',{weekday:'long', day:'numeric',month:'long',year:'numeric'});
const minutesText = n => `${Math.floor(n/60)}h ${n%60}m`;
const pageTitles = {dash:'Overview',quick:'Quick actions',workload:'Dispatch board',schedule:'Weekly schedule',orders:'Work orders',techs:'Technicians',clients:'Clients',reports:'Reports',alerts:'Alerts',skills:'Skills & services',jobTypes:'Job types',workflows:'Workflows',settings:'Settings',help:'Help & support'};
const pageDescriptions = {dash:'Monitor work orders and field capacity in one place.', workload:'Plan visits, review available capacity and assign qualified technicians.', orders:'Create, track and manage every service request.', techs:'Review technician availability and skill coverage.', schedule:'Review the week’s planned service visits.', reports:'Review operational performance and skill coverage.'};
const DAY_START_HOUR = 8;
const TOTAL_HOURS = 10;

const AVATAR_COLORS = [
  '#426b9f', '#8b694b', '#377e76', '#796698',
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
  const [techId, setTechId] = useState('1');
  const [techOpen, setTechOpen] = useState(false);
  const [role, setRole] = useState('Dispatcher');
  const [orders, setOrders] = useState([]);
  const [techs, setTechs] = useState([]);
  const [workload, setWorkload] = useState([]);
  const [today] = useState(localDate);
  const [date, setDate] = useState(today);
  const [search, setSearch] = useState('');
  const [boardSkill, setBoardSkill] = useState('All');
  const [boardStatus, setBoardStatus] = useState('All');
  const [createOpen, setCreateOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [apiError, setApiError] = useState('');
  const [candidateLoading, setCandidateLoading] = useState(false);
  const [busy, setBusy] = useState(false);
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
    return localDate(d);
  });
  const [weekData, setWeekData] = useState(null);
  const [jobTypes, setJobTypes] = useState([]);
  const [workflows, setWorkflows] = useState(null);

  const headers = { 'Content-Type': 'application/json', 'x-role': role, 'x-technician-id': techId };

  async function read(path, setter) {
    try {
      const response = await fetch(API + path, { headers });
      const json = await response.json();
      if (!response.ok || !json.success) throw new Error(json.message || 'Request failed');
      setter(json.data); setApiError('');
    } catch (error) { setApiError('Unable to load data. Check that the API and database are running.'); console.error(error); }
  }

  function showMsg(text, type = 'success') {
    setMsg({ text, type });
    setTimeout(() => setMsg({ text: '', type: 'success' }), 4000);
  }

  async function loadOrders() {
    await read('/api/work-orders', setOrders);
  }
  async function loadTechs() {
    await read('/api/technicians', setTechs);
  }
  async function loadWorkload(day=date) {
    await read('/api/workload?date=' + (typeof day==='string'?day:date), setWorkload);
  }
  async function loadDash() {
    await read('/api/dashboard', setDash);
  }
  async function loadClients() {
    await read('/api/clients', setClients);
  }
  async function loadAlerts() {
    await read('/api/alerts', setAlerts);
  }
  async function loadReports() {
    await read('/api/reports', setReports);
  }
  async function loadSkills() {
    await read('/api/skills', setSkills);
  }
  async function loadWeek() {
    await read('/api/schedule/week?start=' + weekStart, setWeekData);
  }
  async function loadJobTypes() {
    await read('/api/job-types', setJobTypes);
  }
  async function loadWorkflows() {
    await read('/api/workflows', setWorkflows);
  }

  async function openEvents(woId) {
    const j = await (await fetch(API + '/api/work-orders/' + woId + '/events')).json();
    setEventsModal({ orderId: woId, events: j.data || [] });
  }

  function openAssign(order) {
    setAssignOrder(order);
    const start = order.status==='Assigned' && order.planned_start ? new Date(order.planned_start) : new Date(date + 'T10:00');
    if(order.status==='Assigned'&&order.planned_start)setDate(localDate(start));
    setAssignStart(localTime(start));
    setAssignEnd(order.status==='Assigned'&&order.planned_end ? localTime(new Date(order.planned_end)) : localTime(new Date(start.getTime() + Number(order.planned_duration_minutes) * 60000)));
    setSelectedTechId(null); setCandidates([]);
    setTab('workload');
  }

  useEffect(() => {
    let ignore = false;
    setCandidates([]); setSelectedTechId(null);
    if (!assignOrder || !assignStart || !assignEnd || assignStart >= assignEnd) { setCandidateLoading(false); return; }
    setCandidateLoading(true);
    const url = `${API}/api/technicians?skill=${encodeURIComponent(assignOrder.required_skill)}&start=${encodeURIComponent(assignStart + ':00')}&end=${encodeURIComponent(assignEnd + ':00')}&work_order_id=${assignOrder.id}`;
    fetch(url, {headers}).then(async r => {
      const j = await r.json();
      if (!r.ok || !j.success) throw new Error(j.message || 'Could not check availability');
      if (!ignore) setCandidates(j.data || []);
    }).catch(error => { if (!ignore) showMsg(error.message, 'error'); }).finally(() => { if (!ignore) setCandidateLoading(false); });
    return () => { ignore = true; };
  }, [assignOrder, assignStart, assignEnd,role,techId]);

  async function doAssign() {
    if (!selectedTechId || busy || !candidates.some(c => c.id === selectedTechId && c.available)) { showMsg('Select an available technician', 'error'); return; }
    setBusy(true);
    try {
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
    } catch (error) { showMsg('Assignment failed: ' + error.message, 'error'); } finally { setBusy(false); }
  }

  useEffect(() => { loadOrders(); loadTechs(); loadDash(); loadSkills(); loadWorkload(); }, [role,techId]);
  useEffect(() => { if (tab === 'workload') loadWorkload(); }, [tab, date]);
  useEffect(() => { if (tab === 'schedule') loadWeek(); }, [tab, weekStart]);

  async function createOrder(e) {
    e.preventDefault();
    try {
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
    if (j.success) { showMsg('Work order #' + j.data.id + ' created'); f.reset(); setCreateOpen(false); loadOrders(); loadDash(); }
    else showMsg(j.message, 'error');
    } catch (error) { showMsg('Could not create work order: '+error.message, 'error'); }
  }

  async function createTechnician(e) {
    e.preventDefault();
    const f=e.currentTarget;
    const skillIds=Array.from(f.querySelectorAll('input[name=skills]:checked')).map(x=>Number(x.value));
    if(!skillIds.length){showMsg('Select at least one skill','error');return;}
    try{
      const response=await fetch(API+'/api/technicians',{method:'POST',headers,body:JSON.stringify({name:f.name.value,is_active:f.is_active.checked,skill_ids:skillIds,start_time:f.start_time.value,end_time:f.end_time.value})});
      const j=await response.json();if(!j.success)throw new Error(j.message);
      showMsg('Technician added');setTechOpen(false);loadTechs();loadWorkload();loadDash();loadSkills();
    }catch(error){showMsg(error.message,'error');}
  }

  async function startOrder(woId) {
    try {
      const response = await fetch(API + '/api/work-orders/' + woId + '/start', {method:'POST', headers});
      const j = await response.json();
      if (!response.ok || !j.success) throw new Error(j.message);
      showMsg('Started work order #' + woId); loadOrders(); loadDash(); loadWorkload();
    } catch (error) { showMsg(error.message, 'error'); }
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

  const statuses = ['All', 'Planned', 'Assigned', 'In progress', 'Completed', 'Cancelled'];
  const filteredOrders = orders.filter(o => (filterStatus === 'All' || o.status === filterStatus) && [o.id,o.customer_ref,o.job_summary,o.required_skill,o.service_address].some(v=>String(v ?? '').toLowerCase().includes(search.toLowerCase())));
  const unassigned = orders.filter(o => o.status === 'Planned');
  const navigate = (target) => { if(target==='dash') {setDate(today);loadWorkload(today);} setTab(target); setSidebarOpen(false); setSearch(''); };
  const moveDay = n => { const d = new Date(date+'T12:00:00'); d.setDate(d.getDate()+n); setDate(localDate(d)); };
  const boardRows = workload.filter(t=>boardSkill === 'All' || t.skills?.includes(boardSkill));
  const availableCount = candidates.filter(c=>c.available).length;
  const refresh = () => { loadOrders(); loadTechs(); loadDash(); loadWorkload(); if(tab==='schedule')loadWeek(); };


  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'mobile-open' : ''}`}>
        <div className="brand">
          <div className="brand-logo"><Workflow size={24} strokeWidth={2.2}/></div>
          <div>
            <div className="brand-name">FieldOps</div>
            <div className="brand-tag">Field service workspace</div>
          </div>
        </div>

        <div style={{ overflowY: 'auto' }}>
          <div className="nav-label">OPERATIONS</div>
          <button className={`nav-btn ${tab === 'dash' ? 'active' : ''}`} onClick={() => { navigate('dash'); loadDash(); }}>
            <span className="nav-icon"><LayoutDashboard size={18} strokeWidth={1.8}/></span> Overview
          </button>
          <button className={`nav-btn ${tab === 'quick' ? 'active' : ''}`} onClick={() => navigate('quick')}>
            <span className="nav-icon"><Zap size={18} strokeWidth={1.8}/></span> Quick Actions
          </button>
          <button className={`nav-btn ${tab === 'workload' ? 'active' : ''}`} onClick={() => { navigate('workload'); loadWorkload(); }}>
            <span className="nav-icon"><CalendarRange size={18} strokeWidth={1.8}/></span> Dispatch Board
          </button>
          <button className={`nav-btn ${tab === 'schedule' ? 'active' : ''}`} onClick={() => { navigate('schedule'); loadWeek(); }}>
            <span className="nav-icon"><CalendarDays size={18} strokeWidth={1.8}/></span> Schedule
          </button>
          <button className={`nav-btn ${tab === 'orders' ? 'active' : ''}`} onClick={() => { navigate('orders'); loadOrders(); }}>
            <span className="nav-icon"><ClipboardList size={18} strokeWidth={1.8}/></span> Jobs <span className="nav-badge">{orders.length}</span>
          </button>
          <button className={`nav-btn ${tab === 'techs' ? 'active' : ''}`} onClick={() => { navigate('techs'); loadTechs(); }}>
            <span className="nav-icon"><Users size={18} strokeWidth={1.8}/></span> Technicians <span className="nav-badge">{techs.length}</span>
          </button>
          <button className={`nav-btn ${tab === 'clients' ? 'active' : ''}`} onClick={() => { navigate('clients'); loadClients(); }}>
            <span className="nav-icon"><Building2 size={18} strokeWidth={1.8}/></span> Clients
          </button>
          <button className={`nav-btn ${tab === 'reports' ? 'active' : ''}`} onClick={() => { navigate('reports'); loadReports(); }}>
            <span className="nav-icon"><ChartNoAxesCombined size={18} strokeWidth={1.8}/></span> Reports
          </button>
          <button className={`nav-btn ${tab === 'alerts' ? 'active' : ''}`} onClick={() => { navigate('alerts'); loadAlerts(); }}>
            <span className="nav-icon"><Bell size={18} strokeWidth={1.8}/></span> Alerts
          </button>

          <div className="nav-label" style={{ marginTop: 16 }}>CONFIGURATION</div>
          <button className={`nav-btn ${tab === 'skills' ? 'active' : ''}`} onClick={() => { navigate('skills'); loadSkills(); }}>
            <span className="nav-icon"><Wrench size={18} strokeWidth={1.8}/></span> Skills & Services
          </button>
          <button className={`nav-btn ${tab === 'jobTypes' ? 'active' : ''}`} onClick={() => { navigate('jobTypes'); loadJobTypes(); }}>
            <span className="nav-icon"><Tags size={18} strokeWidth={1.8}/></span> Job Types
          </button>
          <button className={`nav-btn ${tab === 'workflows' ? 'active' : ''}`} onClick={() => { navigate('workflows'); loadWorkflows(); }}>
            <span className="nav-icon"><Workflow size={18} strokeWidth={1.8}/></span> Workflows
          </button>
          <button className={`nav-btn ${tab === 'settings' ? 'active' : ''}`} onClick={() => navigate('settings')}>
            <span className="nav-icon"><Settings size={18} strokeWidth={1.8}/></span> Settings
          </button>
          <button className={`nav-btn ${tab === 'help' ? 'active' : ''}`} onClick={() => navigate('help')}>
            <span className="nav-icon"><CircleHelp size={18} strokeWidth={1.8}/></span> Help & Support
          </button>
        </div>

        <div className="role-panel">
          <label>Demo session role</label>
          <select value={role} onChange={e => { setRole(e.target.value); setAssignOrder(null); setCreateOpen(false); navigate(e.target.value === 'Technician' ? 'orders' : 'dash'); }}>
            <option value="Dispatcher">Dispatcher</option>
            <option value="Technician">Technician</option>
            <option value="Manager">Manager</option>
          </select>
          {role==='Technician'&&<select aria-label="Select technician identity" value={techId} onChange={e=>setTechId(e.target.value)} style={{marginTop:8}}>{techs.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select>}
        </div>
      </aside>

      <main className="main">
        <header className="top-header">
          <div className="breadcrumb"><button className="icon-btn mobile-menu" aria-label="Open navigation" onClick={()=>setSidebarOpen(!sidebarOpen)}><Menu size={20}/></button><span>Workspace</span><ChevronRight size={15}/><strong>{pageTitles[tab]}</strong></div>
          <div className="top-actions">
            <form className="top-search" onSubmit={e=>{e.preventDefault();setTab('orders');setFilterStatus('All');}}><Search size={17}/><input aria-label="Search work orders" placeholder="Search work orders…" value={search} onChange={e=>setSearch(e.target.value)}/></form>
            <button className="icon-btn" aria-label="Open alerts" onClick={()=>{navigate('alerts');loadAlerts();}}><Bell size={19}/></button>
            <div className="user-chip"><div className="user-avatar">{role[0]}</div><div><div className="user-name">{role}</div><div className="user-role">Demo workspace</div></div></div>
          </div>
        </header>
        <div className="content">
          <div className="page-head">
            <div><h1 className="page-title">{pageTitles[tab]}</h1><div className="page-sub">{pageDescriptions[tab] || 'Review workspace information and configuration.'}</div></div>
            <div className="page-actions">
              {role==='Dispatcher' && tab==='techs' && <button className="btn" onClick={()=>{setTechOpen(true);loadSkills();}}><Plus size={18}/> New technician</button>}
              {tab==='dash' && <button className="btn btn-ghost" onClick={()=>navigate('workload')}><CalendarRange size={16}/> Dispatch board</button>}
              {role==='Dispatcher' && ['dash','orders','workload'].includes(tab) && <button className="btn" onClick={()=>{setCreateOpen(true);loadSkills();}}><Plus size={18}/> New work order</button>}
            </div>
          </div>
          {apiError && <div className="alert alert-error" role="alert"><AlertCircle size={18}/><span>{apiError}</span><button className="btn btn-ghost btn-sm" onClick={refresh}>Retry</button></div>}
          {msg.text && <div className={`toast ${msg.type==='error'?'alert-error':'alert-success'}`} role="status">{msg.type==='error'?<AlertCircle size={19}/>:<CheckCircle2 size={19}/>}<span>{msg.text}</span><button className="icon-btn" aria-label="Dismiss message" onClick={()=>setMsg({text:'',type:'success'})}><X size={16}/></button></div>}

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
                    setWeekStart(localDate(d));
                  }}>Previous</button>
                  <input type="date" value={weekStart} onChange={e => setWeekStart(e.target.value)} style={{ maxWidth: 160 }} />
                  <button className="btn btn-ghost btn-sm" onClick={() => {
                    const d = new Date(weekStart);
                    d.setDate(d.getDate() + 7);
                    setWeekStart(localDate(d));
                  }}>Next</button>
                  <button className="btn btn-sm" onClick={loadWeek}>Load</button>
                </div>
              </div>

              {!weekData && <div className="empty">Loading week...</div>}
              {weekData && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8 }}>
                  {weekData.days.map(d => {
                    const dateObj = new Date(d + 'T00:00:00');
                    const isToday = d === localDate();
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
                  <button className="btn" onClick={() => navigate('orders')}><ClipboardList size={16}/> View All Jobs</button>
                  <button className="btn" onClick={() => navigate('workload')}><CalendarRange size={16}/> Open Dispatch Board</button>
                  <button className="btn" onClick={() => { navigate('alerts'); loadAlerts(); }}><Bell size={16}/> Check Alerts</button>
                  <button className="btn" onClick={() => { navigate('reports'); loadReports(); }}><ChartNoAxesCombined size={16}/> View Reports</button>
                  <button className="btn" onClick={() => { navigate('clients'); loadClients(); }}><Building2 size={16}/> Client List</button>
                  <button className="btn" onClick={() => { navigate('techs'); loadTechs(); }}><Users size={16}/> Technicians</button>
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

          {/* OVERVIEW */}
          {tab === 'dash' && (
            <>
              <div className="section-line"><div><CalendarDays size={17}/><strong>{dateLabel(today)}</strong></div><button className="btn btn-ghost btn-sm" onClick={refresh}><RefreshCw size={14}/> Refresh</button></div>
              <div className="stats-grid">
                {[
                  {label:'Total work orders', value:dash?.total, detail:'Across all statuses', Icon:ClipboardList, color:'blue'},
                  {label:'Awaiting assignment', value:dash?.planned, detail:'Ready for dispatch', Icon:Clock, color:'amber'},
                  {label:'Active assignments', value:dash ? dash.assigned + dash.inProgress : null, detail:'Assigned and in progress', Icon:CalendarClock, color:'purple'},
                  {label:'Completed orders', value:dash?.completed, detail:dash?.total ? Math.round(dash.completed/dash.total*100)+'% completion rate':'All completed jobs', Icon:CheckCircle2, color:'green'}
                ].map(({label,value,detail,Icon,color})=><div className={`stat-card ${color}`} key={label}><div className="stat-card-top"><span className="stat-label">{label}</span><div className="stat-icon"><Icon size={19} strokeWidth={1.8}/></div></div><div className="stat-value">{value ?? '–'}</div><div className="stat-trend">{detail}</div></div>)}
              </div>
              <div className="dashboard-grid">
                <section className="panel queue-dashboard">
                  <div className="panel-header"><div><h2 className="panel-title">Needs assignment</h2><div className="panel-sub">{unassigned.length} work orders in the queue</div></div><button className="text-btn" onClick={()=>{navigate('orders');setFilterStatus('Planned');}}>View all <ArrowRight size={15}/></button></div>
                  {unassigned.length ? unassigned.slice(0,5).map(o=><div className="queue-row" key={o.id}><div className="queue-icon"><ClipboardList size={19}/></div><div className="queue-info"><strong>{o.job_summary}</strong><span>WO-{String(o.id).padStart(3,'0')} · {o.required_skill} · {o.planned_duration_minutes} min</span></div><PriorityBadge priority={o.priority}/>{role==='Dispatcher' && <button className="icon-btn" title="Assign work order" aria-label={'Assign '+o.job_summary} onClick={()=>openAssign(o)}><ArrowRight size={17}/></button>}</div>):<div className="empty"><CheckCircle2 size={28}/><strong>All caught up</strong><span>No work orders awaiting assignment.</span></div>}
                </section>
                <section className="panel capacity-dashboard">
                  <div className="panel-header"><div><h2 className="panel-title">Today's technician capacity</h2><div className="panel-sub">Planned workload by shift</div></div><button className="text-btn" onClick={()=>{setDate(localDate());navigate('workload');}}>Board <ArrowUpRight size={15}/></button></div>
                  {workload.length ? workload.map((t,i)=><div className="capacity-item" key={t.id}><div className="capacity-person"><div className="tech-avatar" style={{background:AVATAR_COLORS[i%4]}}>{initials(t.name)}</div><strong>{t.name}</strong><span>{t.shift_start ? t.planned_utilisation+'%' : 'Off shift'}</span></div><div className="util-bar"><div className="util-fill" style={{width:Math.min(100,t.planned_utilisation)+'%'}}/></div><div className="capacity-meta">{t.shift_start ? minutesText(t.planned_minutes)+' planned · '+minutesText(t.free_minutes ?? Math.max(0,480-t.planned_minutes))+' free':'No shift scheduled'}</div></div>):<div className="empty">No technician capacity loaded.</div>}
                </section>
              </div>
              <section className="panel status-overview">
                <div className="panel-header"><div><h2 className="panel-title">Work order distribution</h2><div className="panel-sub">Current status across all orders</div></div><button className="text-btn" onClick={()=>navigate('reports')}>Reports <ArrowRight size={15}/></button></div>
                {dash && <><div className="status-track">{[{key:'planned',color:'#94a3b8'},{key:'assigned',color:'#3879c6'},{key:'inProgress',color:'#d39b38'},{key:'completed',color:'#3b927c'},{key:'cancelled',color:'#c87979'}].map(x=><div key={x.key} style={{background:x.color,width:(dash.total?dash[x.key]/dash.total*100:0)+'%'}}/>)}</div><div className="status-legend">{[['Planned','planned','#94a3b8'],['Assigned','assigned','#3879c6'],['In progress','inProgress','#d39b38'],['Completed','completed','#3b927c'],['Cancelled','cancelled','#c87979']].map(([label,k,c])=><div key={k}><i style={{background:c}}/><span>{label}</span><strong>{dash[k]}</strong></div>)}</div></>}
              </section>
            </>
          )}

          {/* DISPATCH BOARD */}
          {tab === 'workload' && (
            <>
              <section className="panel board-summary"><div className="board-summary-item"><span>Technicians on shift</span><strong>{workload.filter(t=>t.is_active && t.shift_start).length}</strong></div><div className="board-summary-item"><span>Scheduled visits</span><strong>{workload.reduce((n,t)=>n+(t.assignments||[]).length,0)}</strong></div><div className="board-summary-item"><span>Unassigned orders</span><strong>{unassigned.length}</strong></div><div className="board-summary-item"><span>Free capacity</span><strong>{minutesText(workload.reduce((n,t)=>n+(t.is_active&&t.shift_start ? (t.free_minutes ?? Math.max(0,480-t.planned_minutes)):0),0))}</strong></div></section>
              <div className="gantt-layout">
                <section className="gantt-panel">
                  <div className="gantt-toolbar"><div><h2 className="gantt-title">{dateLabel(date)}</h2><div className="gantt-sub">Daily technician schedule · 08:00–18:00</div></div><div className="gantt-controls"><button className="icon-btn" aria-label="Previous day" onClick={()=>moveDay(-1)}><ChevronLeft size={17}/></button><input type="date" aria-label="Schedule date" value={date} onChange={e=>e.target.value&&setDate(e.target.value)}/><button className="icon-btn" aria-label="Next day" onClick={()=>moveDay(1)}><ChevronRight size={17}/></button><button className="icon-btn" aria-label="Refresh board" onClick={loadWorkload}><RefreshCw size={15}/></button></div></div>
                  <div className="board-filters"><Filter size={15}/><select aria-label="Filter technician skills" value={boardSkill} onChange={e=>setBoardSkill(e.target.value)}><option value="All">All skills</option>{[...new Set(workload.flatMap(t=>t.skills||[]))].map(s=><option key={s}>{s}</option>)}</select><select aria-label="Filter assignment status" value={boardStatus} onChange={e=>setBoardStatus(e.target.value)}><option value="All">All statuses</option>{['Assigned','In progress','Completed'].map(s=><option key={s}>{s}</option>)}</select><span className="board-count">{boardRows.length} technicians</span></div>
                  <div className="timeline-scroll">
                    <div className="gantt-grid"><div className="gantt-grid-header">Technician / utilisation</div><div className="gantt-hours">{Array.from({length:TOTAL_HOURS}).map((_,i)=><div key={i} className="gantt-hour-cell">{String(DAY_START_HOUR+i).padStart(2,'0')}:00</div>)}</div></div>
                    {boardRows.map((t,ti)=>{
                      const assignments=(t.assignments||[]).filter(a=>boardStatus==='All'||a.status===boardStatus);
                      const util=t.planned_utilisation;
                      const timeToPct=time=>{const [h,m]=time.split(':').map(Number);return ((h+m/60-DAY_START_HOUR)/TOTAL_HOURS)*100;};
                      return <div className="gantt-row" key={t.id}><div className="gantt-tech-cell"><div className="gantt-tech-name"><div className="tech-avatar" style={{background:AVATAR_COLORS[ti%4]}}>{initials(t.name)}</div>{t.name}</div><div className="gantt-tech-skills">{(t.skills||[]).map(s=><span className="gantt-tech-skill" key={s}>{s}</span>)}</div><div className="gantt-tech-status"><span className={'status-dot '+(!t.is_active||!t.shift_start?'red':util>=80?'amber':'green')}/>{!t.is_active?'Inactive':!t.shift_start?'Off shift':util+'% utilised · '+minutesText(t.free_minutes ?? Math.max(0,480-t.planned_minutes))+' free'}</div></div><div className="gantt-track">
                        {t.is_active && t.shift_start && <div className="gantt-shift-band" style={{left:Math.max(0,timeToPct(t.shift_start))+'%',width:Math.max(0,Math.min(100,timeToPct(t.shift_end))-Math.max(0,timeToPct(t.shift_start)))+'%'}}/>}
                        {assignments.length===0 && <div className="gantt-empty-row">{t.shift_start && t.is_active?'Available':'Unavailable'}</div>}
                        {assignments.map(a=>{const start=new Date(a.planned_start),end=new Date(a.planned_end);const left=Math.max(0,timeToPct(start.toTimeString().slice(0,5)));const right=Math.min(100,timeToPct(end.toTimeString().slice(0,5)));return right>left && <button key={a.id} className={`gantt-job p-${a.priority.toLowerCase()} s-${a.status.toLowerCase().replace(' ','-')}`} style={{left:left+'%',width:(right-left)+'%'}} title={a.job_summary+' · '+start.toTimeString().slice(0,5)+'–'+end.toTimeString().slice(0,5)} onClick={()=>openEvents(a.work_order_id)}><span className="gantt-job-title">{a.job_summary}</span><span className="gantt-job-time">{start.toTimeString().slice(0,5)}–{end.toTimeString().slice(0,5)}</span></button>})}
                      </div></div>
                    })}
                    {!boardRows.length && <div className="empty">No technicians match these filters.</div>}
                  </div>
                  <div className="timeline-legend"><span><i className="legend-shift"/> On shift</span><span><i style={{background:'#b6cce7'}}/> Assigned</span><span><i style={{background:'#e4c587'}}/> In progress</span><span><i style={{background:'#c9d1d9'}}/> Completed</span></div>
                </section>
                <aside className="assign-panel">
                  {!assignOrder ? <><div className="panel-header"><div><h2 className="panel-title">Unassigned queue</h2><div className="panel-sub">{unassigned.length} pending work orders</div></div><span className="queue-count">{unassigned.length}</span></div>
                  {unassigned.map(o=><div className="dispatch-queue-card" key={o.id}><div className="queue-card-top"><span>WO-{String(o.id).padStart(3,'0')}</span><PriorityBadge priority={o.priority}/></div><strong>{o.job_summary}</strong><div className="queue-card-meta">{o.required_skill} · {o.planned_duration_minutes} min</div>{o.unassigned_reason&&<div className="reason-text">{o.unassigned_reason}</div>}{role==='Dispatcher'&&<button className="btn btn-ghost full-width" onClick={()=>openAssign(o)}>Find technician <ArrowRight size={15}/></button>}</div>)}{!unassigned.length&&<div className="empty"><CheckCircle2 size={26}/><strong>Queue is clear</strong><span>No unassigned work orders.</span></div>}</>:
                  <><div className="panel-header"><div><h2 className="panel-title">{assignOrder.status==='Assigned'?'Reschedule':'Assign technician'}</h2><div className="panel-sub">Select a service window</div></div><button className="icon-btn" aria-label="Close assignment" onClick={()=>setAssignOrder(null)}><X size={18}/></button></div><div className="selected-order"><span>WO-{String(assignOrder.id).padStart(3,'0')}</span><strong>{assignOrder.job_summary}</strong><span>{assignOrder.required_skill} · {assignOrder.planned_duration_minutes} min</span></div>
                    <div className="assign-dates"><label>Planned start<input type="datetime-local" value={assignStart} onChange={e=>{setAssignStart(e.target.value);const d=new Date(e.target.value);if(!isNaN(d))setAssignEnd(localTime(new Date(d.getTime()+Number(assignOrder.planned_duration_minutes)*60000)));}}/></label><label>Planned end<input type="datetime-local" value={assignEnd} onChange={e=>setAssignEnd(e.target.value)}/></label></div>
                    <div className="candidate-heading">Available technicians <span>{availableCount} eligible</span></div>
                    {candidateLoading?<div className="empty">Checking availability…</div>:!assignStart||!assignEnd||assignStart>=assignEnd?<div className="alert alert-error">Start must be before end.</div>:!candidates.length?<div className="alert alert-error">No technician has the required skill.</div>:!availableCount&&<div className="alert alert-error">No qualified technician is available in this time window.</div>}
                    {candidates.map(c=><button type="button" key={c.id} disabled={!c.available} className={`candidate ${selectedTechId===c.id?'selected':''}`} onClick={()=>setSelectedTechId(c.id)}><div className="candidate-top"><strong>{c.name}</strong><span className={`badge ${c.available?'badge-active':'badge-inactive'}`}>{c.available?'Available':'Unavailable'}</span></div><div className="candidate-meta">{c.available?c.match_label+' · '+c.match_score+'% match':!c.is_active?'Technician inactive':!c.shift_fit?'Outside shift':c.conflicts?.length?'Overlapping assignment':'Unavailable'}</div></button>)}
                    <button className="btn full-width" disabled={!selectedTechId||busy||candidateLoading} onClick={doAssign}>{busy?'Saving…':'Confirm assignment'}<ArrowRight size={16}/></button>
                  </>}
                </aside>
              </div>
            </>
          )}

          {/* WORK ORDERS */}
          {tab==='orders' && <section className="panel orders-panel">
            <div className="panel-header"><div><h2 className="panel-title">All work orders</h2><div className="panel-sub">{filteredOrders.length} of {orders.length} orders</div></div><button className="btn btn-ghost btn-sm" onClick={loadOrders}><RefreshCw size={14}/> Refresh</button></div>
            <div className="order-filters"><div className="filter-tabs">{statuses.map(s=><button type="button" key={s} className={filterStatus===s?'active':''} onClick={()=>setFilterStatus(s)}>{s} <span>{s==='All'?orders.length:orders.filter(o=>o.status===s).length}</span></button>)}</div><div className="inline-search"><Search size={16}/><input aria-label="Filter work orders" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search jobs…"/></div></div>
            <div className="table-wrap"><table className="orders-table"><thead><tr><th>Work order</th><th>Skill / duration</th><th>Priority</th><th>Status</th><th>Actions</th></tr></thead><tbody>
              {filteredOrders.map(o=><tr key={o.id}><td><span className="order-id">WO-{String(o.id).padStart(3,'0')}</span><strong className="table-job-title">{o.job_summary}</strong><span className="table-secondary">{o.customer_ref}{o.service_address?' · '+o.service_address:''}</span>{o.status==='Planned'&&o.unassigned_reason&&<span className="table-secondary reason-text">{o.unassigned_reason}</span>}</td><td><span className="badge badge-skill">{o.required_skill}</span><span className="table-secondary">{o.planned_duration_minutes} min planned{o.actual_minutes != null?' · '+o.actual_minutes+' min actual':''}</span></td><td><PriorityBadge priority={o.priority}/></td><td><StatusBadge status={o.status}/></td><td><div className="table-actions">{role==='Dispatcher'&&['Planned','Assigned'].includes(o.status)&&<><button className="btn btn-sm" onClick={()=>openAssign(o)}>{o.status==='Assigned'?'Reschedule':'Assign'}<ArrowRight size={14}/></button><button className="btn btn-ghost btn-sm" onClick={()=>{if(window.confirm('Cancel this work order? Any assigned capacity will be released.'))cancelOrder(o.id);}}>Cancel</button></>}{o.status!=='Planned'&&<button className="icon-btn" title="Activity history" aria-label="Activity history" onClick={()=>openEvents(o.id)}><History size={17}/></button>}{role==='Technician'&&o.status==='Assigned'&&<button className="btn btn-sm" onClick={()=>startOrder(o.id)}><Play size={14}/> Start work</button>}</div>{role==='Technician'&&o.status==='In progress'&&<form onSubmit={e=>completeOrder(e,o.id)} className="completion-form"><input name="notes" aria-label="Completion notes" placeholder="Completion notes" required/><input name="actual_minutes" aria-label="Actual minutes" type="number" min="1" placeholder="Actual min" required/><button type="submit" className="btn btn-success btn-sm">Complete</button></form>}</td></tr>)}
            </tbody></table>{!filteredOrders.length&&<div className="empty"><ClipboardList size={29}/><strong>No matching orders</strong><span>Try another search or status filter.</span></div>}</div>
          </section>}
          {createOpen&&role==='Dispatcher'&&<div className="modal-backdrop" onClick={()=>setCreateOpen(false)}><div className="modal create-modal" role="dialog" aria-modal="true" aria-label="Create work order" onClick={e=>e.stopPropagation()}><div className="panel-header"><div><h2 className="modal-title">New work order</h2><div className="modal-sub">Enter the service request details.</div></div><button className="icon-btn" aria-label="Close form" onClick={()=>setCreateOpen(false)}><X size={20}/></button></div><form onSubmit={createOrder}><div className="form-fields"><label>Customer reference<input name="customer_ref" placeholder="e.g. CUST-005" required maxLength="100"/></label><label>Job summary<input name="job_summary" placeholder="e.g. Replace circuit breaker" required maxLength="255"/></label><label>Required skill<select name="required_skill_id" required><option value="">Select skill</option>{skills.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>Priority<select name="priority" defaultValue="Medium"><option>Low</option><option>Medium</option><option>High</option></select></label><label>Planned duration (minutes)<input name="planned_duration_minutes" type="number" min="1" step="1" required placeholder="60"/></label><label>Service address<input name="service_address" placeholder="Service location" required maxLength="255"/></label></div><div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={()=>setCreateOpen(false)}>Cancel</button><button type="submit" className="btn"><Plus size={16}/> Create work order</button></div></form></div></div>}
          {/* TECHNICIANS */}
          {tab === 'techs' && (
            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Technician Directory</div>
                  <div className="panel-sub">Skills, status and shifts</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={loadTechs}><RefreshCw size={16}/> Refresh</button>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>ID</th><th>Name</th><th>Status</th><th>Skills</th><th>Shift (weekdays)</th></tr>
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
                        ))}</td><td>{t.shift_start? t.shift_start.slice(0,5)+'–'+t.shift_end.slice(0,5):'—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {techOpen&&role==='Dispatcher'&&<div className="modal-backdrop" onClick={()=>setTechOpen(false)}><div className="modal create-modal" role="dialog" aria-modal="true" aria-label="New technician" onClick={e=>e.stopPropagation()}><div className="panel-header"><div><h2 className="modal-title">New technician</h2><div className="modal-sub">Set skills and weekday shift availability.</div></div><button className="icon-btn" aria-label="Close technician form" onClick={()=>setTechOpen(false)}><X size={20}/></button></div><form onSubmit={createTechnician}><div className="form-fields"><label>Full name<input name="name" required maxLength="100"/></label><label className="checkbox-label"><input name="is_active" type="checkbox" defaultChecked/> Active technician</label><label>Shift start<input name="start_time" type="time" defaultValue="09:00" required/></label><label>Shift end<input name="end_time" type="time" defaultValue="17:00" required/></label></div><fieldset className="skill-field"><legend>Skill tags</legend>{skills.map(s=><label key={s.id}><input type="checkbox" name="skills" value={s.id}/>{s.name}</label>)}</fieldset><div className="modal-actions"><button className="btn btn-ghost" type="button" onClick={()=>setTechOpen(false)}>Cancel</button><button className="btn" type="submit"><Plus size={16}/> Add technician</button></div></form></div></div>}

          {/* CLIENTS */}
          {tab === 'clients' && (
            <div className="panel">
              <div className="panel-header">
                <div>
                  <div className="panel-title">Clients ({clients.length})</div>
                  <div className="panel-sub">Grouped by customer reference</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={loadClients}><RefreshCw size={16}/> Refresh</button>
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
                <button className="btn btn-ghost btn-sm" onClick={loadAlerts}><RefreshCw size={16}/> Refresh</button>
              </div>
              {alerts.length === 0 && <div className="empty"><CheckCircle2 size={16}/> No alerts. No alerts currently reported.</div>}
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
                <button className="btn btn-ghost btn-sm" onClick={loadSkills}><RefreshCw size={16}/> Refresh</button>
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
                <button className="btn btn-ghost btn-sm" onClick={loadJobTypes}><RefreshCw size={16}/> Refresh</button>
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
                          <div className="stat-icon"><CalendarRange size={20}/></div>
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
          <div className="modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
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