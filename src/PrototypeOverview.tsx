import { useMemo, useState, type CSSProperties } from 'react';
import {
  Activity,
  ArrowRight,
  Banknote,
  CalendarDays,
  CalendarClock,
  CheckCircle2,
  Clock3,
  FileText,
  Megaphone,
  Plus,
  ShieldCheck,
  Users,
  UserRoundPlus,
  Wallet,
} from 'lucide-react';
import type {
  Announcement,
  AttendanceEntry,
  Employee,
  JobOpening,
  LeaveRequest,
  Payslip,
  Profile,
} from './types';

type PageKey = 'overview' | 'employees' | 'leave' | 'attendance' | 'recruitment' | 'payroll' | 'reports' | 'departments' | 'announcements' | 'settings';

const leaveLabels: Record<string, string> = {
  vacation: 'Leje vjetore', sick: 'Leje mjekësore', personal: 'Leje personale', parental: 'Leje prindërore', other: 'Leje tjetër',
};

function employeeName(employee?: Employee) {
  return employee ? `${employee.first_name} ${employee.last_name}`.trim() : 'Punonjës';
}

function initials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'NX';
}

function formatMoney(value: number, currency = 'ALL') {
  return `${new Intl.NumberFormat('sq-AL', { maximumFractionDigits: 0 }).format(Number(value) || 0)} ${currency}`;
}

function relativeTime(value: string) {
  const diff = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(diff)) return 'Së fundmi';
  const minutes = Math.max(1, Math.round(diff / 60_000));
  if (minutes < 60) return `Para ${minutes} ${minutes === 1 ? 'minute' : 'minutash'}`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Para ${hours} ${hours === 1 ? 'ore' : 'orësh'}`;
  const days = Math.round(hours / 24);
  return `Para ${days} ${days === 1 ? 'dite' : 'ditësh'}`;
}

function displayDate(value: string) {
  return new Intl.DateTimeFormat('sq-AL', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${value}T12:00:00`));
}

function getEmployeeName(employees: Employee[], id: string) {
  return employeeName(employees.find((employee) => employee.id === id));
}

function monthName(value: string) {
  const [year, month] = value.split('-').map(Number);
  return new Intl.DateTimeFormat('sq-AL', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));
}

type ActivityItem = {
  id: string;
  icon: typeof Activity;
  title: string;
  body: string;
  createdAt: string;
  tone: 'blue' | 'gold' | 'green' | 'purple';
};

export default function PrototypeOverviewPage(props: {
  profile: Profile;
  canManage: boolean;
  employees: Employee[];
  leaveRequests: LeaveRequest[];
  attendance: AttendanceEntry[];
  announcements: Announcement[];
  jobOpenings: JobOpening[];
  payslips: Payslip[];
  ownEmployee: Employee | null;
  todayEntry: AttendanceEntry | null;
  onNavigate: (page: PageKey) => void;
  onAddLeave: () => void;
  onClock: () => void;
  onOpenPayslip: (payslip: Payslip) => void;
  working: boolean;
}) {
  const {
    profile, canManage, employees, leaveRequests, attendance, announcements, jobOpenings,
    payslips, ownEmployee, todayEntry, onNavigate, onAddLeave, onClock, onOpenPayslip, working,
  } = props;
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Tirane', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const currentMonth = today.slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const monthChoices = useMemo(() => Array.from({ length: 3 }, (_, index) => {
    const date = new Date(Number(currentMonth.slice(0, 4)), Number(currentMonth.slice(5, 7)) - 1 - index, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }), [currentMonth]);
  const activeEmployees = employees.filter((employee) => employee.status !== 'terminated');
  const requestsForMe = ownEmployee ? leaveRequests.filter((request) => request.employee_id === ownEmployee.id) : leaveRequests;
  const pendingCount = (canManage ? leaveRequests : requestsForMe).filter((request) => request.status === 'pending').length;
  const hiredThisMonth = employees.filter((employee) => employee.start_date.slice(0, 7) === currentMonth && employee.start_date <= today).length;
  const presentToday = attendance.filter((entry) => entry.work_date === today && Boolean(entry.check_in)).length;
  const attendanceRate = activeEmployees.length ? Math.min(100, Math.round((presentToday / activeEmployees.length) * 100)) : 0;
  const usedVacation = requestsForMe
    .filter((request) => request.category === 'vacation' && request.status === 'approved' && request.start_date.slice(0, 4) === today.slice(0, 4))
    .reduce((sum, request) => sum + Number(request.days), 0);
  const leaveBalance = Math.max(0, Number(ownEmployee?.annual_leave_days ?? 18) - usedVacation);
  const latestPayslip = payslips
    .filter((item) => !ownEmployee || item.employee_id === ownEmployee.id)
    .sort((a, b) => b.period_year - a.period_year || b.period_month - a.period_month)[0];
  const monthDayCount = (() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    return new Date(year, month, 0).getDate();
  })();
  const [chartYear, chartMonth] = selectedMonth.split('-').map(Number);
  const weekdays = Array.from({ length: monthDayCount }, (_, index) => index + 1)
    .filter((day) => ![0, 6].includes(new Date(chartYear, chartMonth - 1, day).getDay()));
  const chartDayNumbers = Array.from({ length: Math.min(10, weekdays.length) }, (_, index) => weekdays[Math.round(index * (weekdays.length - 1) / Math.max(1, Math.min(10, weekdays.length) - 1))]);
  const chartValues = chartDayNumbers.map((day) => {
    const date = `${selectedMonth}-${String(day).padStart(2, '0')}`;
    const eligible = employees.filter((employee) => employee.status !== 'terminated' && employee.start_date <= date).length;
    const count = attendance.filter((entry) => entry.work_date === date && Boolean(entry.check_in)).length;
    return eligible ? Math.min(100, Math.round((count / eligible) * 100)) : 0;
  });
  const monthAttendance = attendance.filter((entry) => entry.work_date.startsWith(selectedMonth));

  const activityItems = useMemo<ActivityItem[]>(() => {
    const leaveItems = leaveRequests.map((request) => {
      const person = getEmployeeName(employees, request.employee_id);
      return {
        id: `leave-${request.id}`, icon: CalendarClock, title: 'Kërkesë e re për leje',
        body: `${person} · ${leaveLabels[request.category] ?? 'Leje'} · ${request.days} ditë`,
        createdAt: request.created_at, tone: 'blue' as const,
      };
    });
    const hireItems = employees.map((employee) => ({
      id: `employee-${employee.id}`, icon: UserRoundPlus, title: 'Punonjës i ri u shtua',
      body: `${employeeName(employee)} · ${employee.job_title || 'Dosja e personelit'}`,
      createdAt: employee.created_at, tone: 'green' as const,
    }));
    const announcementItems = announcements.map((announcement) => ({
      id: `announcement-${announcement.id}`, icon: Megaphone, title: announcement.title,
      body: announcement.body || 'Njoftim i ri për ekipin',
      createdAt: announcement.created_at, tone: 'purple' as const,
    }));
    const presenceItems = attendance.filter((entry) => entry.work_date === today).map((entry) => ({
      id: `attendance-${entry.id}`, icon: Clock3, title: 'Prezenca u regjistrua',
      body: `${getEmployeeName(employees, entry.employee_id)} · ${new Intl.DateTimeFormat('sq-AL', { hour: '2-digit', minute: '2-digit' }).format(new Date(entry.check_in))}`,
      createdAt: entry.check_in, tone: 'gold' as const,
    }));
    return [...leaveItems, ...hireItems, ...announcementItems, ...presenceItems]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 4);
  }, [announcements, attendance, employees, leaveRequests, today]);

  const displayName = profile.full_name.trim() || profile.email.split('@')[0] || 'Përdorues';
  const firstName = displayName.split(/\s+/)[0];
  const openClock = Boolean(todayEntry && !todayEntry.check_out);
  const dateLabel = displayDate(today);
  const openPositions = jobOpenings.filter((job) => job.status === 'open').length;

  return (
    <div className="prototype-dashboard">
      <div className="proto-intro">
        <div>
          <span className="eyebrow"><i /> PËRMBLEDHJE</span>
          <h1>Paneli Kryesor</h1>
          <p>Mirë se erdhe, {firstName}! Ja çfarë po ndodh me ekipin tënd sot.</p>
        </div>
        <div className="proto-date"><CalendarDays size={16} />{dateLabel}</div>
      </div>

      <div className="kpis proto-kpis">
        <article className="kpi" style={{ '--tone': '#397fe7', '--tint': '#ebf3ff' } as CSSProperties}>
          <span className="tileico"><Users size={18} /></span><div className="klabel">Stafi total</div>
          <div className="number">{canManage ? activeEmployees.length : ownEmployee ? 1 : 0}</div>
          <div className="kfoot">{canManage ? `${employees.length} gjithsej në regjistër` : ownEmployee?.job_title || 'Profili yt i punës'}</div>
        </article>
        <article className="kpi" style={{ '--tone': '#d99a2e', '--tint': '#fff5e1' } as CSSProperties}>
          <span className="tileico"><CalendarClock size={18} /></span><div className="klabel">Leje në pritje</div>
          <div className="number">{pendingCount}</div>
          <div className="kfoot"><button className="review" onClick={() => onNavigate('leave')}>Shqyrto kërkesat <ArrowRight size={13} /></button></div>
        </article>
        <article className="kpi" style={{ '--tone': '#2eaa82', '--tint': '#e7f7f0' } as CSSProperties}>
          <span className="tileico"><UserRoundPlus size={18} /></span><div className="klabel">Punësime të reja</div>
          <div className="number">{hiredThisMonth}</div>
          <div className="kfoot">Gjatë muajit aktual</div>
        </article>
        <article className="kpi" style={{ '--tone': '#9461d3', '--tint': '#f2ebfb' } as CSSProperties}>
          <span className="tileico"><Activity size={18} /></span><div className="klabel">Prezenca ditore</div>
          <div className="number">{canManage ? `${attendanceRate}%` : todayEntry ? (todayEntry.check_out ? 'Përfunduar' : 'Në punë') : '—'}</div>
          <div className="kfoot">{canManage ? `${presentToday} nga ${activeEmployees.length} punonjës` : todayEntry ? `Hyrja ${new Intl.DateTimeFormat('sq-AL', { hour: '2-digit', minute: '2-digit' }).format(new Date(todayEntry.check_in))}` : 'Nuk ka regjistrim për sot'}</div>
        </article>
      </div>

      <div className="middle proto-middle">
        <article className="card graph proto-graph">
          <div className="cardhead">
            <div><h2>Prezenca mujore</h2><p>Ecuria e prezencës së punonjësve</p></div>
            <label className="proto-month-select"><CalendarDays size={15} /><select aria-label="Muaji i grafikut" value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)}>{monthChoices.map((month) => <option key={month} value={month}>{monthName(month)}</option>)}</select></label>
          </div>
          <div className="legend proto-legend"><span><i />Të pranishëm</span><span><i />Mungesa / leje</span></div>
          <div className="proto-chart" role="img" aria-label={`Prezenca mujore për ${monthName(selectedMonth)}`}>
            <div className="chart-axis">{[100, 75, 50, 25, 0].map((value) => <div className="chart-tick" key={value}><span>{value}%</span></div>)}</div>
            <div className="chart-bars">{chartDayNumbers.map((day, index) => {
              const present = chartValues[index];
              return <div className="chart-bar-group" key={`${selectedMonth}-${day}`} title={`${day} ${monthName(selectedMonth)} · ${present}%`}>
                <div className="chart-bar-stack"><span className="chart-bar-present" style={{ height: `${present}%` }} /><span className="chart-bar-absence" style={{ height: `${100 - present}%` }} /></div>
                <span className="chart-bar-label">{String(day).padStart(2, '0')}</span>
              </div>;
            })}</div>
          </div>
          <div className="chartnote"><Activity size={14} />Të dhënat paraqiten në përqindje ditore · {monthAttendance.length} regjistrime reale.<button className="chart-view-link" onClick={() => onNavigate('attendance')}>Shiko regjistrimet</button></div>
        </article>

        <article className="card feed proto-feed">
          <div className="cardhead"><div><h2>Aktivitetet e fundit</h2><p>Njoftime nga ekipi yt</p></div><span className="live"><i /> Live</span></div>
          <div className="activity-feed" id="feed">
            {activityItems.length ? activityItems.map((item) => {
              const Icon = item.icon;
              return <div className="entry" key={item.id}><span className={`feedico feedico-${item.tone}`}><Icon size={16} /></span><div className="feed-copy"><div className="etitle">{item.title}</div><p>{item.body}</p><time>{relativeTime(item.createdAt)}</time></div></div>;
            }) : <div className="activity-empty"><span><Activity size={18} /></span><strong>Ende pa aktivitet</strong><p>Kërkesat, prezenca dhe njoftimet e reja do të shfaqen këtu.</p></div>}
          </div>
          <button className="feedlink" onClick={() => onNavigate(canManage ? 'leave' : 'announcements')}>Shiko aktivitetet e ekipit <ArrowRight size={15} /></button>
        </article>
      </div>

      <article className="card ess proto-ess">
        <div className="esshead"><span className="essicon"><FileText size={19} /></span><div><div className="eyebrow">VETËSHËRBIMI</div><h2>Portali i punonjësit</h2></div><span className="essbadge">Hapësira ime</span></div>
        <div className="essgrid">
          <div className="selfservice-item"><div className="actiontitle"><CalendarDays size={16} />Kërkesë për leje</div><p>Dërgo një kërkesë të re për leje.</p><button className="primary" onClick={onAddLeave}><Plus size={14} />Apliko për leje</button></div>
          <div className="selfservice-item"><div className="actiontitle"><CheckCircle2 size={16} />Balanca e lejes</div><p>Ditë të disponueshme për këtë vit.</p><div className="balance">{leaveBalance} <small>ditë të mbetura</small></div></div>
          <div className="selfservice-item"><div className="actiontitle"><Banknote size={16} />Fletëpaga e fundit</div><p>{latestPayslip ? `${monthName(`${latestPayslip.period_year}-${String(latestPayslip.period_month).padStart(2, '0')}`)} · ${formatMoney(latestPayslip.net_amount, latestPayslip.currency)}` : 'Fletëpaga e fundit do të shfaqet këtu.'}</p>
            {latestPayslip ? <button className="outline" onClick={() => onOpenPayslip(latestPayslip)}><Wallet size={14} />Hap fletëpagën <b>PDF</b></button> : <button className="outline" onClick={() => onNavigate('payroll')}><FileText size={14} />Shiko listëpagesat</button>}
          </div>
        </div>
      </article>
      <div className="proto-dashboard-footer"><ShieldCheck size={13} />Të dhënat e personelit ruhen në mënyrë të sigurt në hapësirën NexaHR.</div>
    </div>
  );
}
