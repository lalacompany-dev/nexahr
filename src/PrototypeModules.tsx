import { useMemo, useState, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Banknote,
  BriefcaseBusiness,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  Clock3,
  Download,
  FileClock,
  FileSpreadsheet,
  FileText,
  Filter,
  Plus,
  Search,
  ShieldCheck,
  Users,
  UserRoundCheck,
  UserRoundPlus,
  Wallet,
} from 'lucide-react';
import type {
  Department,
  Employee,
  JobApplication,
  JobOpening,
  LeaveRequest,
  Payslip,
} from './types';

const leaveLabels: Record<string, string> = {
  vacation: 'Leje vjetore', sick: 'Leje mjekësore', personal: 'Leje personale', parental: 'Leje prindërore', other: 'Leje tjetër',
};
const applicationLabels: Record<string, string> = {
  new: 'E re', review: 'Në shqyrtim', interview: 'Intervistë', hired: 'Punësuar', rejected: 'Refuzuar',
};
const jobTypeLabels: Record<string, string> = {
  'full-time': 'Me kohë të plotë', 'part-time': 'Me kohë të pjesshme', contract: 'Kontratë', intern: 'Praktikë',
};
function employeeName(employee?: Employee) {
  return employee ? `${employee.first_name} ${employee.last_name}`.trim() : 'Punonjës';
}
function formatDate(value?: string | null, options?: Intl.DateTimeFormatOptions) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('sq-AL', options ?? { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${value.slice(0, 10)}T12:00:00`));
}
function formatPeriod(year: number, month: number) {
  return new Intl.DateTimeFormat('sq-AL', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));
}
function formatTime(value?: string | null) {
  return value ? new Intl.DateTimeFormat('sq-AL', { hour: '2-digit', minute: '2-digit' }).format(new Date(value)) : '';
}
function money(value: number, currency = 'ALL') {
  return `${new Intl.NumberFormat('sq-AL', { maximumFractionDigits: 0 }).format(Number(value) || 0)} ${currency}`;
}
function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const quote = (value: string | number) => {
    const text = String(value ?? '');
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv = [headers, ...rows].map((row) => row.map(quote).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
function monthOptions() {
  const now = new Date();
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
    return { key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`, year: date.getFullYear(), month: date.getMonth() + 1 };
  });
}

function ModuleHeader({ kicker = 'HAPËSIRA E PUNËS', title, description, children }: { kicker?: string; title: string; description: string; children?: ReactNode }) {
  return <><div className="dir-eyebrow"><BriefcaseBusiness size={14} /> Hapësira e punës <span>›</span> <b>Menaxhimi HR</b></div><div className="page-heading proto-module-heading"><div><span className="eyebrow">{kicker}</span><h1>{title}</h1><p>{description}</p></div>{children && <div className="heading-actions">{children}</div>}</div></>;
}

function ModuleStat({ icon: Icon, value, label, tone = 'blue' }: { icon: LucideIcon; value: string | number; label: string; tone?: string }) {
  return <article className={`module-stat module-stat-${tone}`}><span className="module-stat-icon"><Icon size={17} /></span><strong>{value}</strong><small>{label}</small></article>;
}

function PersonCell({ employee, fallback, hint }: { employee?: Employee; fallback: string; hint?: string }) {
  const name = employee ? employeeName(employee) : fallback;
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'NX';
  return <div className="table-person"><div className="avatar avatar-table avatar-tone-1">{initials}</div><div><strong>{name}</strong><span>{hint || employee?.work_email || '—'}</span></div></div>;
}

export function RecruitmentPage(props: {
  jobs: JobOpening[];
  applications: JobApplication[];
  departments: Department[];
  working: boolean;
  searchValue: string;
  onAddJob: () => void;
  onEditJob: (job: JobOpening) => void;
  onAddApplication: () => void;
  onUpdateJob: (job: JobOpening, status: JobOpening['status']) => void;
  onChangeApplication: (application: JobApplication, status: JobApplication['status']) => void;
  onHire: (application: JobApplication) => void;
  onViewResume: (path: string) => void;
}) {
  const { jobs, applications, departments, working, searchValue, onAddJob, onEditJob, onAddApplication, onUpdateJob, onChangeApplication, onHire, onViewResume } = props;
  const openJobs = jobs.filter((job) => job.status === 'open');
  const activeApplications = applications.filter((application) => !['hired', 'rejected'].includes(application.status));
  const visibleApplications = activeApplications.filter((application) => {
    const job = jobs.find((item) => item.id === application.job_id);
    return `${application.candidate_name} ${application.candidate_email} ${job?.title ?? ''}`.toLowerCase().includes(searchValue.toLowerCase());
  });
  const lanes: Array<{ status: JobApplication['status']; title: string }> = [
    { status: 'new', title: 'E re' }, { status: 'review', title: 'Në shqyrtim' }, { status: 'interview', title: 'Intervistë' },
  ];
  return <div className="page-stack prototype-module-page">
    <ModuleHeader kicker="TALENT ACQUISITION" title="Rekrutimi" description="Ndiq aplikimet nga CV-ja e parë deri te hapja e dosjes së punonjësit.">
      <button className="secondary-button" onClick={onAddJob}><Plus size={16} /> Shto pozicion</button>
      <button className="primary-button" onClick={onAddApplication} disabled={!openJobs.length}><UserRoundPlus size={16} /> Shto aplikim</button>
    </ModuleHeader>
    <div className="module-stats-grid"><ModuleStat icon={BriefcaseBusiness} value={openJobs.length} label="Pozicione të hapura" /><ModuleStat icon={FileText} value={applications.length} label="Aplikime gjithsej" tone="purple" /><ModuleStat icon={CalendarDays} value={applications.filter((item) => item.status === 'interview').length} label="Në intervistë" tone="gold" /><ModuleStat icon={UserRoundCheck} value={applications.filter((item) => item.status === 'hired').length} label="Kandidatë të punësuar" tone="green" /></div>

    <section className="card module-panel job-openings-panel"><div className="module-panel-heading"><div><span className="panel-kicker">KËRKESAT PËR PUNËSIM</span><h2>Pozicionet e hapura</h2><p>Menaxho rolet që shfaqen në procesin e rekrutimit.</p></div><span className="live"><i /> {openJobs.length} aktive</span></div>
      {jobs.length ? <div className="job-openings-list">{jobs.map((job) => <article className="job-opening-row" key={job.id}><div className="job-opening-icon"><BriefcaseBusiness size={17} /></div><div className="job-opening-main"><strong>{job.title}</strong><span>{departments.find((department) => department.id === job.department_id)?.name || 'Pa departament'} · {job.location || 'Vendndodhje fleksibël'} · {jobTypeLabels[job.employment_type]}</span></div><span className={`status-pill status-${job.status === 'open' ? 'approved' : job.status === 'filled' ? 'active' : 'terminated'}`}>{job.status === 'open' ? 'E hapur' : job.status === 'filled' ? 'Plotësuar' : 'Mbyllur'}</span><span className="job-app-count">{applications.filter((application) => application.job_id === job.id).length} aplikime</span><button className="icon-button row-action" aria-label={`Redakto ${job.title}`} onClick={() => onEditJob(job)}><Filter size={15} /></button>{job.status === 'open' && <button className="text-button job-close-button" disabled={working} onClick={() => onUpdateJob(job, 'closed')}>Arkivo</button>}</article>)}</div> : <div className="proto-empty compact-empty"><BriefcaseBusiness size={21} /><strong>Nuk ka pozicione të hapura</strong><span>Publiko një rol për të organizuar aplikimet e reja.</span><button className="primary-button" onClick={onAddJob}><Plus size={15} /> Shto pozicionin e parë</button></div>}
    </section>

    <section className="module-board-section"><div className="module-panel-heading board-heading"><div><span className="panel-kicker">PIPELINE I KANDIDATËVE</span><h2>Aplikimet aktive</h2><p>Zhvendos kandidatët në fazën e duhur dhe konfirmo punësimin nga dosja e aplikimit.</p></div><label className="table-search"><Search size={15} /><input value={searchValue} readOnly placeholder="Kërko kandidat..." aria-label="Kërko kandidat" /></label></div>
      <div className="recruitment-board">{lanes.map((lane, index) => {
        const laneItems = visibleApplications.filter((application) => application.status === lane.status);
        return <section className="recruitment-lane" key={lane.status}><h3><i className={`lane-dot lane-dot-${index}`} />{lane.title}<small>{laneItems.length}</small></h3>
          {laneItems.length ? laneItems.map((application) => {
            const job = jobs.find((opening) => opening.id === application.job_id);
            return <article className="applicant-card" key={application.id}><div className="applicant-card-top"><PersonCell fallback={application.candidate_name} hint={application.candidate_email} /><button className="application-menu" title="Ndrysho fazën" aria-label="Ndrysho fazën"><ChevronDown size={15} /></button></div><strong className="applicant-job-title">{job?.title || 'Pozicion i arkivuar'}</strong><span className="applicant-meta">Aplikuar më {formatDate(application.applied_at.slice(0, 10))}</span>{application.notes && <p className="applicant-notes">{application.notes}</p>}<div className="applicant-card-actions">{application.resume_path && <button className="file-link-button" onClick={() => onViewResume(application.resume_path!)}><Download size={14} />Hap CV-në</button>}<select aria-label={`Faza e aplikimit për ${application.candidate_name}`} value={application.status} disabled={working} onChange={(event) => onChangeApplication(application, event.target.value as JobApplication['status'])}><option value="new">E re</option><option value="review">Në shqyrtim</option><option value="interview">Intervistë</option></select>{application.status === 'interview' && <button className="hire-button" disabled={working} onClick={() => onHire(application)}><UserRoundPlus size={13} />Punëso</button>}</div></article>;
          }) : <div className="lane-empty">Nuk ka aplikime në këtë fazë.</div>}
        </section>;
      })}</div>
    </section>

    {(applications.some((application) => ['hired', 'rejected'].includes(application.status)) || jobs.some((job) => job.status !== 'open')) && <section className="card module-panel archive-panel"><div className="module-panel-heading"><div><span className="panel-kicker">ARKIVI</span><h2>Aplikime të përfunduara</h2></div><span className="archive-count">{applications.filter((application) => ['hired', 'rejected'].includes(application.status)).length} aplikime</span></div><div className="table-scroll"><table className="data-table proto-data-table"><thead><tr><th>KANDIDATI</th><th>POZICIONI</th><th>FAZA</th><th>DATA</th><th /></tr></thead><tbody>{applications.filter((application) => ['hired', 'rejected'].includes(application.status)).map((application) => <tr key={application.id}><td><PersonCell fallback={application.candidate_name} hint={application.candidate_email} /></td><td>{jobs.find((job) => job.id === application.job_id)?.title || '—'}</td><td><span className={`status-pill status-${application.status === 'hired' ? 'approved' : 'rejected'}`}>{applicationLabels[application.status]}</span></td><td>{formatDate(application.applied_at.slice(0, 10))}</td><td>{application.resume_path && <button className="file-link-button" onClick={() => onViewResume(application.resume_path!)}><Download size={14} />CV</button>}</td></tr>)}</tbody></table></div></section>}
    <div className="module-note"><ShieldCheck size={14} /> Aplikimet dhe CV-të ruhen në mënyrë private. Kandidati i punësuar lidhet me dosjen e personelit.</div>
  </div>;
}

export function PayrollPage(props: {
  employees: Employee[];
  payslips: Payslip[];
  canManage: boolean;
  searchValue: string;
  onAdd: () => void;
  onOpen: (payslip: Payslip) => void;
}) {
  const { employees, payslips, canManage, searchValue, onAdd, onOpen } = props;
  const periods = monthOptions();
  const [period, setPeriod] = useState(periods[0].key);
  const current = periods.find((item) => item.key === period) ?? periods[0];
  const filtered = payslips.filter((item) => {
    const employee = employees.find((entry) => entry.id === item.employee_id);
    const text = `${employeeName(employee)} ${employee?.work_email ?? ''}`.toLowerCase();
    return item.period_month === current.month && item.period_year === current.year && text.includes(searchValue.toLowerCase());
  }).sort((a, b) => employeeName(employees.find((item) => item.id === a.employee_id)).localeCompare(employeeName(employees.find((item) => item.id === b.employee_id)), 'sq'));
  const grossTotal = filtered.reduce((sum, item) => sum + Number(item.gross_amount), 0);
  const deductionsTotal = filtered.reduce((sum, item) => sum + Number(item.deductions_amount), 0);
  const netTotal = filtered.reduce((sum, item) => sum + Number(item.net_amount), 0);
  const exportPayroll = () => downloadCsv(`listëpagesa-${period}.csv`, ['Punonjësi', 'Email', 'Periudha', 'Bruto', 'Zbritje', 'Neto', 'Monedha'], filtered.map((item) => {
    const employee = employees.find((entry) => entry.id === item.employee_id);
    return [employeeName(employee), employee?.work_email || '', formatPeriod(item.period_year, item.period_month), item.gross_amount, item.deductions_amount, item.net_amount, item.currency];
  }));
  return <div className="page-stack prototype-module-page">
    <ModuleHeader kicker="ADMINISTRIMI FINANCIAR" title="Pagat (Payroll)" description={canManage ? 'Regjistro dhe shpërndaj fletëpagesat e ekipit për periudhën e zgjedhur.' : 'Shiko fletëpagesat e tua të publikuara në mënyrë të sigurt.'}>
      {canManage && <button className="primary-button" onClick={onAdd}><Plus size={16} /> Krijo fletëpagë</button>}
    </ModuleHeader>
    <div className="payroll-toolbar card"><div><span className="panel-kicker">PERIUDHA</span><strong>{formatPeriod(current.year, current.month)}</strong></div><label className="filter-select"><CalendarDays size={15} /><select value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Periudha e listëpagesës">{periods.map((item) => <option key={item.key} value={item.key}>{formatPeriod(item.year, item.month)}</option>)}</select><ChevronDown size={14} /></label><button className="secondary-button" onClick={exportPayroll} disabled={!filtered.length}><Download size={15} /> Eksporto CSV</button></div>
    <div className="module-stats-grid"><ModuleStat icon={Wallet} value={money(grossTotal)} label="Paga bruto" /><ModuleStat icon={FileSpreadsheet} value={money(deductionsTotal)} label="Zbritje gjithsej" tone="gold" /><ModuleStat icon={Banknote} value={money(netTotal)} label="Neto për pagesë" tone="green" /><ModuleStat icon={Users} value={filtered.length} label="Fletëpagesa të publikuara" tone="purple" /></div>
    <section className="card module-panel payroll-table-panel"><div className="module-panel-heading"><div><span className="panel-kicker">ARKIVI I PAGAVE</span><h2>{canManage ? 'Listëpagesa e ekipit' : 'Fletëpagesat e mia'}</h2><p>Shumat ruhen për secilin punonjës dhe periudhë në NexaHR.</p></div><span className="live"><i /> {filtered.length} fletëpagesa</span></div>
      {filtered.length ? <div className="table-scroll"><table className="data-table proto-data-table"><thead><tr>{canManage && <th>PUNONJËSI</th>}<th>PERIUDHA</th><th>BRUTO</th><th>ZBRITJE</th><th>NETO</th><th>DATA E PUBLIKIMIT</th><th /></tr></thead><tbody>{filtered.map((item, index) => {
        const employee = employees.find((entry) => entry.id === item.employee_id);
        return <tr key={item.id}>{canManage && <td><PersonCell employee={employee} fallback="Punonjës" hint={employee?.employee_code || employee?.work_email} /></td>}<td><strong className="table-main-text">{formatPeriod(item.period_year, item.period_month)}</strong></td><td>{money(item.gross_amount, item.currency)}</td><td>{money(item.deductions_amount, item.currency)}</td><td><strong className="payroll-net">{money(item.net_amount, item.currency)}</strong></td><td>{formatDate(item.created_at.slice(0, 10))}</td><td><button className="outline-button" onClick={() => onOpen(item)}><FileText size={14} /> Hap fletëpagën</button></td></tr>;
      })}</tbody></table></div> : <div className="proto-empty"><Banknote size={22} /><strong>Nuk ka fletëpagesa për këtë periudhë</strong><span>{canManage ? 'Krijo fletëpagesën e parë. Punonjësi do ta shohë vetëm në llogarinë e vet.' : 'Kur administratori të publikojë fletëpagesën, do të jetë e disponueshme këtu.'}</span>{canManage && <button className="primary-button" onClick={onAdd}><Plus size={15} /> Krijo fletëpagën e parë</button>}</div>}
      <div className="table-footer"><span>{filtered.length} fletëpagesa · {formatPeriod(current.year, current.month)}</span><span className="table-footer-note"><ShieldCheck size={14} /> Punonjësi sheh vetëm fletëpagesën e vet</span></div>
    </section>
    <div className="module-note"><ShieldCheck size={14} /> NexaHR ruan shumat e futura nga administratori; llogaritjet tatimore nuk kryhen automatikisht.</div>
  </div>;
}

export function ReportsPage(props: {
  employees: Employee[];
  departments: Department[];
  leaveRequests: LeaveRequest[];
  attendance: import('./types').AttendanceEntry[];
  documents: import('./types').EmployeeDocument[];
  applications: JobApplication[];
  jobOpenings: JobOpening[];
  payslips: Payslip[];
  searchValue: string;
}) {
  const { employees, departments, leaveRequests, attendance, documents, applications, jobOpenings, payslips, searchValue } = props;
  const periods = monthOptions();
  const [period, setPeriod] = useState(periods[0].key);
  const current = periods.find((item) => item.key === period) ?? periods[0];
  const monthAttendance = attendance.filter((entry) => entry.work_date.startsWith(period));
  const monthLeaves = leaveRequests.filter((item) => item.start_date.slice(0, 7) <= period && item.end_date.slice(0, 7) >= period);
  const monthPayslips = payslips.filter((item) => item.period_month === current.month && item.period_year === current.year);
  const upcomingDate = new Date();
  upcomingDate.setDate(upcomingDate.getDate() + 30);
  const upcomingKey = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Tirane', year: 'numeric', month: '2-digit', day: '2-digit' }).format(upcomingDate);
  const expiringDocs = documents.filter((item) => item.expiry_date && item.expiry_date <= upcomingKey);
  const catalog: Array<{ key: string; icon: LucideIcon; title: string; description: string; count: number; rows: Array<Array<string | number>>; headers: string[] }> = [
    { key: 'stafi', icon: Users, title: 'Regjistri i punonjësve', description: 'Lista e stafit, departamentet dhe datat e punësimit.', count: employees.length, headers: ['ID', 'Emri', 'Email', 'Departamenti', 'Pozicioni', 'Fillimi', 'Statusi'], rows: employees.map((item) => [item.employee_code || item.id, employeeName(item), item.work_email, departments.find((department) => department.id === item.department_id)?.name || '', item.job_title, item.start_date, item.status]) },
    { key: 'prezenca', icon: Clock3, title: 'Kartela mujore', description: 'Orët e hyrjes dhe daljes së punonjësve për periudhën.', count: monthAttendance.length, headers: ['Punonjësi', 'Data', 'Hyrja', 'Dalja', 'Kohëzgjatja (orë)'], rows: monthAttendance.map((item) => [employeeName(employees.find((person) => person.id === item.employee_id)), item.work_date, formatTime(item.check_in), formatTime(item.check_out), item.check_out ? ((new Date(item.check_out).getTime() - new Date(item.check_in).getTime()) / 3_600_000).toFixed(1) : '']) },
    { key: 'lejet', icon: CalendarDays, title: 'Regjistri i lejeve', description: 'Kërkesat që prekin periudhën e zgjedhur dhe statusi i tyre.', count: monthLeaves.length, headers: ['Punonjësi', 'Lloji', 'Nga', 'Deri më', 'Ditë', 'Statusi'], rows: monthLeaves.map((item) => [employeeName(employees.find((person) => person.id === item.employee_id)), leaveLabels[item.category] || item.category, item.start_date, item.end_date, item.days, item.status]) },
    { key: 'pagat', icon: Wallet, title: 'Listëpagesa', description: 'Bruto, zbritje dhe neto për periudhën e zgjedhur.', count: monthPayslips.length, headers: ['Punonjësi', 'Bruto ALL', 'Zbritje ALL', 'Neto ALL'], rows: monthPayslips.map((item) => [employeeName(employees.find((person) => person.id === item.employee_id)), item.gross_amount, item.deductions_amount, item.net_amount]) },
    { key: 'skadenca', icon: FileClock, title: 'Kontrolli i skadencave', description: 'Dokumentet e skaduara ose që skadojnë brenda 30 ditësh.', count: expiringDocs.length, headers: ['Punonjësi', 'Dokumenti', 'Skadenca', 'Kategoria'], rows: expiringDocs.map((item) => [employeeName(employees.find((person) => person.id === item.employee_id)), item.title, item.expiry_date || '', item.category]) },
    { key: 'aplikime', icon: BriefcaseBusiness, title: 'Rekrutimi dhe aplikimet', description: 'Pozicionet e kërkuara dhe faza e çdo kandidati.', count: applications.length, headers: ['Kandidati', 'Email', 'Pozicioni', 'Faza', 'Aplikuar më'], rows: applications.map((item) => [item.candidate_name, item.candidate_email, jobOpenings.find((job) => job.id === item.job_id)?.title || '', applicationLabels[item.status] || item.status, formatDate(item.applied_at.slice(0, 10))]) },
  ];
  const filteredCatalog = catalog.filter((item) => `${item.title} ${item.description}`.toLowerCase().includes(searchValue.toLowerCase()));
  return <div className="page-stack prototype-module-page">
    <ModuleHeader kicker="ANALITIKA DHE EKSPORTE" title="Raporte dhe statistika" description="Konsulto regjistrat dhe eksporto të dhënat reale të hapësirës.">
      <label className="filter-select"><CalendarDays size={15} /><select value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Muaji i raporteve">{periods.map((item) => <option key={item.key} value={item.key}>{formatPeriod(item.year, item.month)}</option>)}</select><ChevronDown size={14} /></label>
    </ModuleHeader>
    <div className="module-stats-grid"><ModuleStat icon={Users} value={employees.length} label="Punonjës në regjistër" /><ModuleStat icon={CalendarClock} value={monthLeaves.length} label="Kërkesa leje · periudha" tone="gold" /><ModuleStat icon={Banknote} value={money(monthPayslips.reduce((sum, item) => sum + Number(item.net_amount), 0))} label="Neto · listëpagesa" tone="green" /><ModuleStat icon={FileText} value={expiringDocs.length} label="Dokumente në skadencë" tone="purple" /></div>
    <div className="reportgrid proto-report-grid">{filteredCatalog.map((item) => {
      const Icon = item.icon;
      return <article className="card reportcard" key={item.key}><span className="tileico report-card-icon"><Icon size={18} /></span><span className="report-count">{item.count} rreshta</span><h3>{item.title}</h3><p>{item.description}</p><button className="outline-button" onClick={() => downloadCsv(`${item.key}-${period}.csv`, item.headers, item.rows)}><Download size={14} /> Shkarko CSV</button></article>;
    })}</div>
    {!filteredCatalog.length && <div className="proto-empty"><Search size={20} /><strong>Nuk u gjet raporti</strong><span>Provo një term tjetër kërkimi.</span></div>}
    <div className="module-note"><ShieldCheck size={14} /> Eksportet përmbajnë vetëm të dhënat që llogaria jote lejohet të shohë.</div>
  </div>;
}
