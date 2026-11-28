import { useMemo, useState, type CSSProperties } from 'react';
import {
  BriefcaseBusiness,
  ChevronDown,
  ClipboardList,
  Download,
  FileCheck2,
  FileText,
  Filter,
  FolderOpen,
  Pencil,
  Plus,
  ShieldCheck,
  Upload,
  Users,
  UserRoundPlus,
  XCircle,
} from 'lucide-react';
import type {
  Department,
  Employee,
  EmployeeDocument,
  JobApplication,
  JobOpening,
  Profile,
  UserRole,
} from './types';

type DirectoryTab = 'employees' | 'documents' | 'cvs';

const roleLabels: Record<UserRole, string> = {
  admin: 'Administrator', hr: 'Burime njerëzore', manager: 'Menaxher', employee: 'Punonjës',
};
const statusLabels: Record<string, string> = { active: 'Aktiv', 'on-leave': 'Me leje', terminated: 'Joaktiv' };
const documentLabels: Record<string, string> = {
  contract: 'Kontratë', certificate: 'Certifikatë', identity: 'Dokument identifikimi', other: 'Tjetër', cv: 'CV', payslip: 'Fletëpagë',
};
const applicationLabels: Record<string, string> = {
  new: 'E re', review: 'Në shqyrtim', interview: 'Intervistë', hired: 'Punësuar', rejected: 'Refuzuar',
};

function nameOf(employee?: Employee) {
  return employee ? `${employee.first_name} ${employee.last_name}`.trim() : 'Punonjës';
}
function initials(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'NX';
}
function date(value?: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('sq-AL', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${value.slice(0, 10)}T12:00:00`));
}

export default function PrototypeDirectoryPage(props: {
  employees: Employee[];
  departments: Department[];
  profiles: Profile[];
  documents: EmployeeDocument[];
  applications: JobApplication[];
  jobOpenings: JobOpening[];
  isAdmin: boolean;
  searchValue: string;
  working: boolean;
  tab: DirectoryTab;
  onTabChange: (tab: DirectoryTab) => void;
  onAddEmployee: () => void;
  onEditEmployee: (employee: Employee) => void;
  onChangeRole: (userId: string, role: UserRole) => void;
  onAddDocument: () => void;
  onAddApplication: () => void;
  onViewFile: (path: string) => void;
  onDeleteDocument: (document: EmployeeDocument) => void;
  onChangeApplication: (application: JobApplication, status: JobApplication['status']) => void;
  onHireCandidate: (application: JobApplication) => void;
  onRecruitment: () => void;
}) {
  const {
    employees, departments, profiles, documents, applications, jobOpenings, isAdmin, searchValue,
    working, tab, onTabChange, onAddEmployee, onEditEmployee, onChangeRole, onAddDocument,
    onAddApplication, onViewFile, onDeleteDocument, onChangeApplication, onHireCandidate, onRecruitment,
  } = props;
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const activeCount = employees.filter((employee) => employee.status !== 'terminated').length;
  const ownProfile = (employee: Employee) => employee.user_id ? profiles.find((item) => item.id === employee.user_id) : undefined;
  const filteredEmployees = employees.filter((employee) => {
    const account = ownProfile(employee);
    const departmentName = departments.find((item) => item.id === employee.department_id)?.name ?? '';
    const text = `${nameOf(employee)} ${employee.employee_code ?? ''} ${employee.job_title} ${employee.work_email} ${departmentName} ${account?.role ?? ''}`.toLowerCase();
    return text.includes(searchValue.toLowerCase()) && (departmentFilter === 'all' || employee.department_id === departmentFilter);
  });
  const filteredDocuments = documents.filter((item) => {
    const employee = employees.find((person) => person.id === item.employee_id);
    return `${item.title} ${item.file_name} ${item.category} ${employee ? nameOf(employee) : ''}`.toLowerCase().includes(searchValue.toLowerCase());
  });
  const filteredApplications = applications.filter((item) => {
    const job = jobOpenings.find((opening) => opening.id === item.job_id);
    return `${item.candidate_name} ${item.candidate_email} ${job?.title ?? ''} ${item.status}`.toLowerCase().includes(searchValue.toLowerCase());
  });
  const pageTitle = tab === 'employees' ? 'Drejtoria e Punonjësve' : tab === 'documents' ? 'Dokumentet në arkiv' : 'CV-të e aplikuara';
  const tabs = useMemo(() => [
    { key: 'employees' as const, label: 'Regjistri', icon: Users, count: employees.length },
    { key: 'documents' as const, label: 'Dokumentet', icon: FolderOpen, count: documents.length },
    { key: 'cvs' as const, label: 'CV-të e aplikuara', icon: FileText, count: applications.length },
  ], [applications.length, documents.length, employees.length]);

  return (
    <div className="page-stack proto-directory-page">
      <div className="dir-eyebrow"><Users size={14} /> Hapësira e punës <span>›</span> <b>Personeli</b></div>
      <div className="page-heading proto-module-heading"><div><span className="eyebrow">MENAXHIMI I PERSONELIT</span><h1>{pageTitle}</h1><p>Menaxho skedat e stafit, dokumentet dhe aplikimet për punë.</p></div>
        <div className="heading-actions">{tab === 'employees' ? <button className="primary-button" onClick={onAddEmployee}><UserRoundPlus size={16} /> Shto punonjës</button> : tab === 'documents' ? <button className="primary-button" onClick={onAddDocument}><Upload size={16} /> Ngarko dokument</button> : <><button className="secondary-button" onClick={onRecruitment}><BriefcaseBusiness size={16} /> Rekrutimi</button><button className="primary-button" onClick={onAddApplication} disabled={!jobOpenings.some((job) => job.status === 'open')} title={jobOpenings.some((job) => job.status === 'open') ? 'Shto kandidat' : 'Hap një pozicion përpara se të shtosh kandidatë'}><Plus size={16} /> Shto aplikim</button></>}</div>
      </div>

      <div className="directory-stats proto-directory-stats">
        <button className={`card statbox ${tab === 'employees' ? 'statbox-active' : ''}`} onClick={() => onTabChange('employees')}><span className="tileico" style={{ '--tone': '#447fe0', '--tint': '#ebf3ff' } as CSSProperties}><Users size={17} /></span><span><strong>{employees.length}</strong><small>Punonjës në regjistër</small></span><span className="water"><Users size={36} /></span></button>
        <button className={`card statbox ${tab === 'documents' ? 'statbox-active' : ''}`} onClick={() => onTabChange('documents')}><span className="tileico" style={{ '--tone': '#9272ce', '--tint': '#f3edfb' } as CSSProperties}><FolderOpen size={17} /></span><span><strong>{documents.length}</strong><small>Dokumente në arkiv</small></span><span className="water"><FolderOpen size={36} /></span></button>
        <button className={`card statbox ${tab === 'cvs' ? 'statbox-active' : ''}`} onClick={() => onTabChange('cvs')}><span className="tileico" style={{ '--tone': '#2f9e87', '--tint': '#e8f7f1' } as CSSProperties}><FileText size={17} /></span><span><strong>{applications.length}</strong><small>CV të aplikuara</small></span><span className="water"><FileText size={36} /></span></button>
      </div>

      <section className="card directory-card proto-directory-card">
        <div className="recordtabs" role="tablist" aria-label="Të dhënat e personelit">{tabs.map(({ key, label, icon: Icon, count }) => <button key={key} role="tab" aria-selected={tab === key} className={`recordtab ${tab === key ? 'selected' : ''}`} onClick={() => onTabChange(key)}><Icon size={16} />{label}<span className="countbadge">{count}</span></button>)}</div>
        <div className="tabletoolbar"><label className="search"><Users size={15} /><input value={searchValue} readOnly aria-label="Kërko në tabelë" placeholder={tab === 'employees' ? 'Kërko me emër, ID ose pozicion...' : tab === 'documents' ? 'Kërko dokument ose punonjës...' : 'Kërko kandidat ose pozicion...'} /></label>
          {tab === 'employees' ? <label className="filter-select"><Filter size={15} /><select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)} aria-label="Filtro sipas departamentit"><option value="all">Të gjitha departamentet</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select><ChevronDown size={14} /></label> : tab === 'cvs' ? <button className="secondary-button" onClick={onRecruitment}><BriefcaseBusiness size={15} /> Hape rekrutimin</button> : <span className="table-toolbar-note"><ShieldCheck size={14} /> Arkiv privat · PDF deri në 5 MB</span>}
        </div>

        {tab === 'employees' && (filteredEmployees.length ? <div className="table-scroll"><table className="data-table proto-data-table"><thead><tr><th>PUNONJËSI</th><th>DEPARTAMENTI</th><th>POZICIONI</th><th>DATA E FILLIMIT</th><th>STATUSI</th>{isAdmin && <th>AKSESI</th>}<th /></tr></thead><tbody>{filteredEmployees.map((employee, index) => {
          const account = ownProfile(employee);
          const department = departments.find((item) => item.id === employee.department_id);
          return <tr key={employee.id}><td><div className="table-person"><div className={`avatar avatar-table avatar-tone-${index % 5}`}>{initials(nameOf(employee))}</div><div><strong>{nameOf(employee)}</strong><span>{employee.employee_code || employee.work_email}</span></div></div></td><td>{department ? <span className="department-tag"><i style={{ backgroundColor: department.color }} />{department.name}</span> : <span className="muted-dash">Pa departament</span>}</td><td><div className="table-main-text">{employee.job_title || '—'}</div><div className="table-sub-text">{employee.employment_type.replace('-', ' ')}</div></td><td>{date(employee.start_date)}</td><td><span className={`status-pill status-${employee.status}`}>{statusLabels[employee.status]}</span></td>{isAdmin && <td>{account ? <select className="role-select" value={account.role} disabled={working || (account.role === 'admin' && profiles.filter((item) => item.role === 'admin').length === 1)} onChange={(event) => onChangeRole(account.id, event.target.value as UserRole)} aria-label={`Roli për ${nameOf(employee)}`}>{Object.entries(roleLabels).map(([role, label]) => <option key={role} value={role}>{label}</option>)}</select> : <span className="muted-dash">Pa llogari</span>}</td>}<td className="row-actions-cell"><button className="icon-button row-action" aria-label={`Ndrysho ${nameOf(employee)}`} onClick={() => onEditEmployee(employee)}><Pencil size={15} /></button></td></tr>;
        })}</tbody></table></div> : <div className="proto-empty"><Users size={22} /><strong>{searchValue ? 'Nuk u gjet asnjë punonjës' : 'Regjistri është bosh'}</strong><span>Shto profilin e parë për të organizuar drejtorinë e stafit.</span></div>)}

        {tab === 'documents' && (filteredDocuments.length ? <div className="table-scroll"><table className="data-table proto-data-table"><thead><tr><th>DOKUMENTI</th><th>PUNONJËSI</th><th>KATEGORIA</th><th>DATA</th><th>SKADENCA</th><th /></tr></thead><tbody>{filteredDocuments.map((item) => {
          const employee = employees.find((person) => person.id === item.employee_id);
          return <tr key={item.id}><td><div className="file-cell"><span className="file-cell-icon"><FileCheck2 size={16} /></span><div><strong>{item.title}</strong><small>{item.file_name}</small></div></div></td><td><div className="table-main-text">{nameOf(employee)}</div><div className="table-sub-text">{employee?.employee_code || employee?.work_email || '—'}</div></td><td><span className="tag">{documentLabels[item.category] || 'Tjetër'}</span></td><td>{date(item.created_at.slice(0, 10))}</td><td>{date(item.expiry_date)}</td><td><div className="row-actions-inline"><button className="icon-button row-action" title="Shkarko PDF" aria-label={`Hap ${item.title}`} onClick={() => onViewFile(item.storage_path)}><Download size={15} /></button><button className="icon-button row-action danger-row-action" title="Fshi dokumentin" aria-label={`Fshi ${item.title}`} onClick={() => onDeleteDocument(item)}><XCircle size={15} /></button></div></td></tr>;
        })}</tbody></table></div> : <div className="proto-empty"><FolderOpen size={22} /><strong>Arkivi është bosh</strong><span>Ngarko kontrata, certifikata, CV dhe dokumente të personelit në ruajtje private.</span><button className="primary-button" onClick={onAddDocument}><Upload size={15} /> Ngarko dokumentin e parë</button></div>)}

        {tab === 'cvs' && (filteredApplications.length ? <div className="table-scroll"><table className="data-table proto-data-table"><thead><tr><th>KANDIDATI</th><th>POZICIONI</th><th>DATA E APLIKIMIT</th><th>FAZA</th><th>CV</th><th /></tr></thead><tbody>{filteredApplications.map((application, index) => {
          const job = jobOpenings.find((opening) => opening.id === application.job_id);
          return <tr key={application.id}><td><div className="table-person"><div className={`avatar avatar-table avatar-tone-${index % 5}`}>{initials(application.candidate_name)}</div><div><strong>{application.candidate_name}</strong><span>{application.candidate_email}</span></div></div></td><td><div className="table-main-text">{job?.title || 'Pozicion i arkivuar'}</div><div className="table-sub-text">{job?.location || '—'}</div></td><td>{date(application.applied_at.slice(0, 10))}</td><td><select className="application-status-select" value={application.status} disabled={working} onChange={(event) => onChangeApplication(application, event.target.value as JobApplication['status'])}>{Object.entries(applicationLabels).map(([status, label]) => <option key={status} value={status}>{label}</option>)}</select></td><td>{application.resume_path ? <button className="file-link-button" onClick={() => onViewFile(application.resume_path!)}><Download size={14} />{application.resume_name || 'Shiko CV'}</button> : <span className="muted-dash">Pa CV</span>}</td><td>{application.status !== 'hired' && <button className="outline-button" disabled={working} onClick={() => onHireCandidate(application)}><UserRoundPlus size={14} />Punëso</button>}</td></tr>;
        })}</tbody></table></div> : <div className="proto-empty"><ClipboardList size={22} /><strong>Nuk ka aplikime ende</strong><span>Krijo pozicionin e parë dhe shto CV-të e kandidatëve për ta nisur procesin.</span><div className="empty-actions"><button className="secondary-button" onClick={onRecruitment}><BriefcaseBusiness size={15} /> Hap rekrutimin</button><button className="primary-button" onClick={onAddApplication}><Plus size={15} /> Shto aplikim</button></div></div>)}

        <div className="table-footer"><span>{tab === 'employees' ? `${filteredEmployees.length} punonjës · ${activeCount} aktivë` : tab === 'documents' ? `${filteredDocuments.length} dokumente në pamje` : `${filteredApplications.length} aplikime në pamje`}</span><span className="table-footer-note"><ShieldCheck size={14} /> Dokumentet dhe CV-të ruhen privatisht</span></div>
      </section>
      {tab === 'employees' && <button className="directory-settings-link" onClick={onRecruitment}><BriefcaseBusiness size={14} /> {jobOpenings.filter((opening) => opening.status === 'open').length} pozicione të hapura në rekrutim</button>}
    </div>
  );
}
