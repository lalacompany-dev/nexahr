import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import PrototypeOverviewPage from './PrototypeOverview';
import PrototypeDirectoryPage from './PrototypeDirectoryPage';
import { PayrollPage, RecruitmentPage, ReportsPage } from './PrototypeModules';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Clock3,
  FileText,
  Filter,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Upload,
  Wallet,
  Users,
  UserRoundPlus,
  X,
  XCircle,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import type {
  Announcement,
  AttendanceEntry,
  Department,
  Employee,
  EmployeeDocument,
  EmployeeDocumentDraft,
  ApplicationDraft,
  JobApplication,
  JobDraft,
  JobOpening,
  LeaveCategory,
  LeaveRequest,
  Payslip,
  PayslipDraft,
  Profile,
  UserRole,
  WorkspaceSettings,
} from './types';

type PageKey = 'overview' | 'employees' | 'leave' | 'attendance' | 'recruitment' | 'payroll' | 'reports' | 'departments' | 'announcements' | 'settings';
type ToastData = { kind: 'success' | 'error' | 'info'; message: string } | null;
type ModalKey = 'employee' | 'leave' | 'department' | 'announcement' | 'document' | 'application' | 'job' | 'payslip' | null;
type DirectoryTab = 'employees' | 'documents' | 'cvs';

type WorkspaceData = {
  employees: Employee[];
  departments: Department[];
  leaveRequests: LeaveRequest[];
  attendance: AttendanceEntry[];
  announcements: Announcement[];
  documents: EmployeeDocument[];
  jobOpenings: JobOpening[];
  applications: JobApplication[];
  payslips: Payslip[];
  profiles: Profile[];
  settings: WorkspaceSettings | null;
};

const emptyWorkspace: WorkspaceData = {
  employees: [], departments: [], leaveRequests: [], attendance: [], announcements: [],
  documents: [], jobOpenings: [], applications: [], payslips: [], profiles: [], settings: null,
};

const roleLabels: Record<UserRole, string> = {
  admin: 'Administrator',
  hr: 'Burime njerëzore',
  manager: 'Menaxher',
  employee: 'Punonjës',
};

const categoryLabels: Record<LeaveCategory, string> = {
  vacation: 'Pushime vjetore',
  sick: 'Leje mjekësore',
  personal: 'Leje personale',
  parental: 'Leje prindërore',
  other: 'Tjetër',
};

const statusLabels: Record<string, string> = {
  active: 'Aktiv',
  'on-leave': 'Me leje',
  terminated: 'Joaktiv',
  pending: 'Në pritje',
  approved: 'Miratuar',
  rejected: 'Refuzuar',
};

const applicationStatusLabels: Record<string, string> = {
  new: 'E re', review: 'Në shqyrtim', interview: 'Intervistë', hired: 'Punësuar', rejected: 'Refuzuar',
};
const documentCategoryLabels: Record<string, string> = {
  contract: 'Kontratë', certificate: 'Certifikatë', identity: 'Dokument identifikimi', other: 'Tjetër', cv: 'CV', payslip: 'Fletëpagë',
};
const applicationStatusOrder: JobApplication['status'][] = ['new', 'review', 'interview', 'hired', 'rejected'];
const departmentPalette = ['#4a80d3', '#8a6fbd', '#4c9c88', '#d49b47', '#c17c85', '#527f9d'];

function initials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'NX';
}

function fullName(employee: Pick<Employee, 'first_name' | 'last_name'>) {
  return `${employee.first_name} ${employee.last_name}`.trim();
}

function dateLabel(value: string, options?: Intl.DateTimeFormatOptions) {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('sq-AL', options ?? { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function timeLabel(value: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('sq-AL', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

function localToday() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Tirane', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
}

function countWorkdays(startDate: string, endDate: string) {
  const start = new Date(`${startDate}T12:00:00`);
  const end = new Date(`${endDate}T12:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
  let count = 0;
  for (const day = new Date(start); day <= end; day.setDate(day.getDate() + 1)) {
    if (day.getDay() !== 0 && day.getDay() !== 6) count += 1;
  }
  return count;
}

function authRedirectUrl() {
  return new URL(import.meta.env.BASE_URL, window.location.origin).toString();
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
  const body = [headers, ...rows].map((row) => row.map(quote).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff', body], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}

function getEmployeeProfile(employee: Employee, profiles: Profile[]) {
  return employee.user_id ? profiles.find((profile) => profile.id === employee.user_id) : undefined;
}

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [page, setPage] = useState<PageKey>('overview');
  const [data, setData] = useState<WorkspaceData>(emptyWorkspace);
  const [dataLoading, setDataLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [toast, setToast] = useState<ToastData>(null);
  const [modal, setModal] = useState<ModalKey>(null);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [editingJob, setEditingJob] = useState<JobOpening | null>(null);
  const [directoryTab, setDirectoryTab] = useState<DirectoryTab>('employees');
  const [mobileNav, setMobileNav] = useState(false);
  const [working, setWorking] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);
  const loadRequest = useRef(0);

  const notify = useCallback((kind: 'success' | 'error' | 'info', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }
    let alive = true;
    const { data: authListener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!alive) return;
      setSession(nextSession);
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true);
    });
    supabase.auth.getSession().then(({ data: authData }) => {
      if (alive) {
        setSession(authData.session);
        setAuthReady(true);
      }
    }).catch(() => {
      if (alive) setAuthReady(true);
    });
    return () => {
      alive = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const loadWorkspace = useCallback(async (currentSession: Session) => {
    if (!supabase) return;
    const requestId = ++loadRequest.current;
    setDataLoading(true);
    const [profileResult, employeeResult, departmentResult, leaveResult, attendanceResult, announcementResult, settingsResult, documentResult, openingResult, applicationResult, payslipResult] = await Promise.all([
      supabase.from('profiles').select('id,email,full_name,role,created_at').order('full_name'),
      supabase.from('employees').select('*').order('created_at', { ascending: false }),
      supabase.from('departments').select('*').order('name'),
      supabase.from('leave_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('attendance_entries').select('*').order('work_date', { ascending: false }).limit(500),
      supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(20),
      supabase.from('workspace_settings').select('*').eq('id', true).maybeSingle(),
      supabase.from('employee_documents').select('*').order('created_at', { ascending: false }),
      supabase.from('job_openings').select('*').order('created_at', { ascending: false }),
      supabase.from('job_applications').select('*').order('applied_at', { ascending: false }),
      supabase.from('payslips').select('*').order('period_year', { ascending: false }).order('period_month', { ascending: false }),
    ]);
    if (requestId !== loadRequest.current) return;

    const loadedProfiles = (profileResult.data ?? []) as Profile[];
    const loadedProfile = loadedProfiles.find((item) => item.id === currentSession.user.id) ?? null;
    const fallbackProfile: Profile = {
      id: currentSession.user.id,
      email: currentSession.user.email ?? '',
      full_name: String(currentSession.user.user_metadata?.full_name ?? ''),
      role: 'employee',
    };
    setProfile(loadedProfile ?? fallbackProfile);
    setData({
      profiles: loadedProfiles,
      employees: (employeeResult.data ?? []) as Employee[],
      departments: (departmentResult.data ?? []) as Department[],
      leaveRequests: (leaveResult.data ?? []) as LeaveRequest[],
      attendance: (attendanceResult.data ?? []) as AttendanceEntry[],
      announcements: (announcementResult.data ?? []) as Announcement[],
      documents: (documentResult.data ?? []) as EmployeeDocument[],
      jobOpenings: (openingResult.data ?? []) as JobOpening[],
      applications: (applicationResult.data ?? []) as JobApplication[],
      payslips: (payslipResult.data ?? []) as Payslip[],
      settings: (settingsResult.data ?? null) as WorkspaceSettings | null,
    });

    const firstError = [profileResult.error, employeeResult.error, departmentResult.error, leaveResult.error, attendanceResult.error, announcementResult.error, settingsResult.error, documentResult.error, openingResult.error, applicationResult.error, payslipResult.error].find(Boolean);
    if (firstError) {
      console.error('NexaHR data load error:', firstError);
      notify('error', 'Disa të dhëna nuk u ngarkuan. Kontrollo migrimin dhe politikat në Supabase.');
    }
    setDataLoading(false);
  }, [notify]);

  useEffect(() => {
    if (session) {
      void loadWorkspace(session);
    } else {
      loadRequest.current += 1;
      setProfile(null);
      setData(emptyWorkspace);
      setDataLoading(false);
    }
    return () => { loadRequest.current += 1; };
  }, [session?.user.id, refreshKey, loadWorkspace]);

  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);
  const canManage = profile?.role === 'admin' || profile?.role === 'hr';
  const ownEmployee = useMemo(
    () => data.employees.find((employee) => employee.user_id === session?.user.id) ?? null,
    [data.employees, session?.user.id],
  );

  const runMutation = useCallback(async (operation: () => PromiseLike<{ error: { message: string } | null }>, successMessage: string) => {
    if (!supabase) return false;
    setWorking(true);
    try {
      const result = await operation();
      if (result.error) throw new Error(result.error.message);
      notify('success', successMessage);
      setModal(null);
      setEditingEmployee(null);
      setEditingDepartment(null);
      refresh();
      return true;
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Ndodhi një gabim. Provo përsëri.');
      return false;
    } finally {
      setWorking(false);
    }
  }, [notify, refresh]);

  async function saveEmployee(values: EmployeeDraft) {
    if (!supabase) return;
    const payload = {
      first_name: values.first_name.trim(),
      last_name: values.last_name.trim(),
      work_email: values.work_email.trim().toLowerCase(),
      job_title: values.job_title.trim(),
      department_id: values.department_id || null,
      employment_type: values.employment_type,
      status: values.status,
      location: values.location.trim(),
      phone: values.phone.trim(),
      start_date: values.start_date,
      annual_leave_days: Number(values.annual_leave_days),
    };
    await runMutation(
      () => editingEmployee
        ? supabase!.from('employees').update(payload).eq('id', editingEmployee.id)
        : supabase!.from('employees').insert(payload),
      editingEmployee ? 'Të dhënat e punonjësit u përditësuan.' : 'Punonjësi u shtua në ekip.',
    );
  }

  async function saveDepartment(values: DepartmentDraft) {
    if (!supabase) return;
    const payload = { name: values.name.trim(), description: values.description.trim(), color: values.color };
    await runMutation(
      () => editingDepartment
        ? supabase!.from('departments').update(payload).eq('id', editingDepartment.id)
        : supabase!.from('departments').insert(payload),
      editingDepartment ? 'Departamenti u përditësua.' : 'Departamenti u krijua.',
    );
  }

  async function saveJob(values: JobDraft) {
    if (!supabase || !session) return;
    const payload = {
      title: values.title.trim(),
      department_id: values.department_id || null,
      location: values.location.trim(),
      employment_type: values.employment_type,
      description: values.description.trim(),
      status: values.status,
    };
    const saved = await runMutation(
      () => editingJob
        ? supabase!.from('job_openings').update(payload).eq('id', editingJob.id)
        : supabase!.from('job_openings').insert({ ...payload, created_by: session.user.id }),
      editingJob ? 'Pozicioni u përditësua.' : 'Pozicioni i ri u publikua.',
    );
    if (saved) setEditingJob(null);
  }

  async function createLeave(values: LeaveDraft) {
    if (!supabase || !ownEmployee) {
      notify('error', 'Nuk u gjet profili yt i punës. Kontakto administratorin.');
      return;
    }
    const days = countWorkdays(values.start_date, values.end_date);
    if (days < 1) {
      notify('error', 'Data e përfundimit duhet të jetë pas datës së fillimit.');
      return;
    }
    await runMutation(
      () => supabase!.from('leave_requests').insert({
        employee_id: ownEmployee.id,
        category: values.category,
        start_date: values.start_date,
        end_date: values.end_date,
        days,
        reason: values.reason.trim(),
        status: 'pending',
      }),
      'Kërkesa për leje u dërgua.',
    );
  }

  async function reviewLeave(request: LeaveRequest, status: 'approved' | 'rejected') {
    if (!supabase || !session) return;
    if (status === 'approved' && request.category === 'vacation') {
      const employee = data.employees.find((item) => item.id === request.employee_id);
      if (employee) {
        const year = request.start_date.slice(0, 4);
        const alreadyApproved = data.leaveRequests
          .filter((item) => item.id !== request.id && item.employee_id === employee.id && item.category === 'vacation' && item.status === 'approved' && item.start_date.slice(0, 4) === year)
          .reduce((sum, item) => sum + Number(item.days), 0);
        const available = Math.max(0, Number(employee.annual_leave_days ?? 18) - alreadyApproved);
        if (Number(request.days) > available) {
          notify('error', `${fullName(employee)} ka vetëm ${available} ditë leje vjetore të mbetura.`);
          return;
        }
      }
    }
    await runMutation(
      () => supabase!.from('leave_requests').update({
        status,
        reviewed_by: session.user.id,
        reviewed_at: new Date().toISOString(),
      }).eq('id', request.id),
      status === 'approved' ? 'Leja u miratua.' : 'Kërkesa u refuzua.',
    );
  }

  async function createAnnouncement(values: AnnouncementDraft) {
    if (!supabase || !session) return;
    await runMutation(
      () => supabase!.from('announcements').insert({
        title: values.title.trim(), body: values.body.trim(), created_by: session.user.id,
      }),
      'Njoftimi u publikua.',
    );
  }

  async function createEmployeeDocument(values: EmployeeDocumentDraft) {
    if (!supabase || !session) return;
    const validPdf = (values.file.type === 'application/pdf' || values.file.name.toLowerCase().endsWith('.pdf'))
      && values.file.size <= 5 * 1024 * 1024
      && (await values.file.slice(0, 5).text()).startsWith('%PDF-');
    if (!validPdf) {
      notify('error', 'Ngarko një PDF të vlefshëm me madhësi deri në 5 MB.');
      return;
    }
    const safeName = values.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${values.employee_id}/${crypto.randomUUID()}-${safeName}`;
    await runMutation(async () => {
      const upload = await supabase!.storage.from('nexahr-hr-files').upload(storagePath, values.file, { contentType: 'application/pdf', upsert: false });
      if (upload.error) return { error: upload.error };
      const result = await supabase!.from('employee_documents').insert({
        employee_id: values.employee_id,
        title: values.title.trim(),
        category: values.category,
        file_name: values.file.name,
        storage_path: storagePath,
        expiry_date: values.expiry_date || null,
        uploaded_by: session.user.id,
      });
      if (result.error) await supabase!.storage.from('nexahr-hr-files').remove([storagePath]);
      return result;
    }, 'Dokumenti u ruajt në dosjen e punonjësit.');
  }

  async function createApplication(values: ApplicationDraft) {
    if (!supabase || !session) return;
    const validPdf = (values.file.type === 'application/pdf' || values.file.name.toLowerCase().endsWith('.pdf'))
      && values.file.size <= 5 * 1024 * 1024
      && (await values.file.slice(0, 5).text()).startsWith('%PDF-');
    if (!validPdf) {
      notify('error', 'Ngarko CV-në si PDF deri në 5 MB.');
      return;
    }
    const safeName = values.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const resumePath = `applications/${crypto.randomUUID()}/${safeName}`;
    await runMutation(async () => {
      const upload = await supabase!.storage.from('nexahr-hr-files').upload(resumePath, values.file, { contentType: 'application/pdf', upsert: false });
      if (upload.error) return { error: upload.error };
      const result = await supabase!.from('job_applications').insert({
        job_id: values.job_id,
        candidate_name: values.candidate_name.trim(),
        candidate_email: values.candidate_email.trim().toLowerCase(),
        candidate_phone: values.candidate_phone.trim(),
        notes: values.notes.trim(),
        status: 'new',
        resume_path: resumePath,
        resume_name: values.file.name,
      });
      if (result.error) await supabase!.storage.from('nexahr-hr-files').remove([resumePath]);
      return result;
    }, 'Aplikimi dhe CV-ja u ruajtën.');
  }

  async function changeApplicationStatus(application: JobApplication, status: JobApplication['status']) {
    if (!supabase) return;
    if (status === 'hired') {
      await hireCandidate(application);
      return;
    }
    await runMutation(
      () => supabase!.from('job_applications').update({ status }).eq('id', application.id),
      'Faza e aplikimit u përditësua.',
    );
  }

  async function hireCandidate(application: JobApplication) {
    if (!supabase || !session || application.status === 'hired') return;
    const opening = data.jobOpenings.find((item) => item.id === application.job_id);
    if (!opening) {
      notify('error', 'Pozicioni i aplikimit nuk ekziston më.');
      return;
    }
    if (!window.confirm(`Të punësohet ${application.candidate_name} dhe të krijohet dosja e punonjësit?`)) return;
    setWorking(true);
    let newEmployeeId: string | null = null;
    let createdDocumentId: string | null = null;
    try {
      const { data: existing, error: lookupError } = await supabase.from('employees')
        .select('id').eq('work_email', application.candidate_email.toLowerCase()).maybeSingle();
      if (lookupError) throw lookupError;
      let employeeId = existing?.id as string | undefined;
      if (!employeeId) {
        const nameParts = application.candidate_name.trim().split(/\s+/);
        const { data: created, error: insertError } = await supabase.from('employees').insert({
          first_name: nameParts.shift() || application.candidate_name,
          last_name: nameParts.join(' '),
          work_email: application.candidate_email.toLowerCase(),
          phone: application.candidate_phone,
          job_title: opening.title,
          department_id: opening.department_id,
          employment_type: opening.employment_type,
          location: opening.location,
          status: 'active',
          start_date: localToday(),
        }).select('id').single();
        if (insertError) throw insertError;
        employeeId = created.id;
        newEmployeeId = created.id;
      }
      if (application.resume_path) {
        const { data: document, error: documentError } = await supabase.from('employee_documents').insert({
          employee_id: employeeId,
          title: `CV — ${application.candidate_name}`,
          category: 'cv',
          file_name: application.resume_name || 'CV.pdf',
          storage_path: application.resume_path,
          uploaded_by: session.user.id,
        }).select('id').single();
        if (documentError) throw documentError;
        createdDocumentId = document.id;
      }
      const { error: applicationError } = await supabase.from('job_applications').update({
        status: 'hired', hired_employee_id: employeeId,
      }).eq('id', application.id);
      if (applicationError) throw applicationError;
      notify('success', 'Kandidati u punësua dhe CV-ja u transferua në dosjen e tij.');
      setPage('employees');
      setDirectoryTab('employees');
      refresh();
    } catch (error) {
      if (createdDocumentId) await supabase.from('employee_documents').delete().eq('id', createdDocumentId);
      if (newEmployeeId) await supabase.from('employees').delete().eq('id', newEmployeeId);
      notify('error', error instanceof Error ? error.message : 'Punësimi nuk u përfundua. Provo përsëri.');
    } finally {
      setWorking(false);
    }
  }

  async function downloadPrivateFile(path: string) {
    if (!supabase) return;
    const { data: signed, error } = await supabase.storage.from('nexahr-hr-files').createSignedUrl(path, 60);
    if (error || !signed?.signedUrl) {
      notify('error', error?.message || 'Skedari nuk mund të hapet.');
      return;
    }
    const link = document.createElement('a');
    link.href = signed.signedUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
  }

  async function deleteEmployeeDocument(item: EmployeeDocument) {
    if (!supabase || !window.confirm(`Të fshihet dokumenti “${item.title}”?`)) return;
    await runMutation(async () => {
      const result = await supabase!.from('employee_documents').delete().eq('id', item.id);
      if (!result.error) await supabase!.storage.from('nexahr-hr-files').remove([item.storage_path]);
      return result;
    }, 'Dokumenti u fshi.');
  }

  async function createPayslip(values: PayslipDraft) {
    if (!supabase || !session) return;
    const gross = Number(values.gross_amount);
    const deductions = Number(values.deductions_amount);
    if (!Number.isFinite(gross) || !Number.isFinite(deductions) || gross < 0 || deductions < 0 || deductions > gross) {
      notify('error', 'Kontrollo pagën bruto dhe zbritjet.');
      return;
    }
    await runMutation(
      () => supabase!.from('payslips').upsert({
        employee_id: values.employee_id,
        period_month: Number(values.period_month),
        period_year: Number(values.period_year),
        gross_amount: gross,
        deductions_amount: deductions,
        currency: 'ALL',
        created_by: session.user.id,
      }, { onConflict: 'employee_id,period_year,period_month' }),
      'Fletëpaga u ruajt në Supabase.',
    );
  }

  async function updateJobStatus(job: JobOpening, status: JobOpening['status']) {
    if (!supabase) return;
    await runMutation(
      () => supabase!.from('job_openings').update({ status }).eq('id', job.id),
      status === 'open' ? 'Pozicioni u rihap.' : status === 'filled' ? 'Pozicioni u shënua si plotësuar.' : 'Pozicioni u arkivua.',
    );
  }

  async function deleteDepartment(department: Department) {
    if (!supabase || !window.confirm(`Të fshihet departamenti “${department.name}”?`)) return;
    await runMutation(
      () => supabase!.from('departments').delete().eq('id', department.id),
      'Departamenti u fshi.',
    );
  }

  async function changeRole(userId: string, role: UserRole) {
    if (!supabase) return;
    setWorking(true);
    const { error } = await supabase.rpc('change_user_role', { target_user_id: userId, target_role: role });
    setWorking(false);
    if (error) notify('error', error.message);
    else {
      notify('success', 'Roli i përdoruesit u ndryshua.');
      refresh();
    }
  }

  async function updateOwnProfile(fullNameValue: string) {
    if (!supabase || !profile) return;
    await runMutation(
      () => supabase!.from('profiles').update({ full_name: fullNameValue.trim() }).eq('id', profile.id),
      'Profili u përditësua.',
    );
  }

  async function updateWorkspaceName(companyName: string) {
    if (!supabase) return;
    await runMutation(
      () => supabase!.from('workspace_settings').update({ company_name: companyName.trim() }).eq('id', true),
      'Emri i hapësirës u përditësua.',
    );
  }

  function showPayslip(payslip: Payslip) {
    const employee = data.employees.find((item) => item.id === payslip.employee_id);
    if (!employee) {
      notify('error', 'Nuk u gjet profili i punonjësit për këtë fletëpagesë.');
      return;
    }
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      notify('error', 'Lejo hapjen e dritares së re për të printuar fletëpagën.');
      return;
    }
    const month = new Intl.DateTimeFormat('sq-AL', { month: 'long', year: 'numeric' }).format(new Date(payslip.period_year, payslip.period_month - 1, 1));
    printWindow.opener = null;
    printWindow.document.write(`<!doctype html><html lang="sq"><head><meta charset="utf-8"><title>Fletëpaga · ${escapeHtml(employee.first_name)} ${escapeHtml(employee.last_name)}</title><style>body{font:14px Arial,sans-serif;color:#172943;max-width:720px;margin:48px auto;padding:0 28px}header{border-bottom:3px solid #397fe7;padding-bottom:20px;margin-bottom:30px}header strong{font-size:24px}header span{display:block;color:#63738a;margin-top:8px}h1{font-size:23px;margin:0 0 5px}.muted{color:#65748a}table{width:100%;border-collapse:collapse;margin:26px 0}td{padding:15px 0;border-bottom:1px solid #e2e8f0}td:last-child{text-align:right;font-weight:600}.net{font-size:20px;color:#244c96;font-weight:700}.note{font-size:12px;color:#7b8797;margin-top:35px}@media print{body{margin:0 auto;padding:20px}.print-button{display:none}}</style></head><body><header><strong>${escapeHtml(data.settings?.company_name || 'NexaHR')}</strong><span>Fletëpaga · ${escapeHtml(month)}</span></header><h1>${escapeHtml(fullName(employee))}</h1><p class="muted">${escapeHtml(employee.work_email)} · ${escapeHtml(employee.job_title || 'Punonjës')}</p><table><tbody><tr><td>Paga bruto</td><td>${money(payslip.gross_amount, payslip.currency)}</td></tr><tr><td>Zbritje</td><td>${money(payslip.deductions_amount, payslip.currency)}</td></tr><tr><td>Neto për pagesë</td><td class="net">${money(payslip.net_amount, payslip.currency)}</td></tr></tbody></table><p class="note">Dokument konfidencial i krijuar nga NexaHR. Për regjistrim dhe përdorim të brendshëm.</p><button class="print-button" onclick="window.print()">Printo / Ruaj si PDF</button></body></html>`);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => printWindow.print(), 250);
  }

  async function clockAction(action: 'clock_in' | 'clock_out') {
    if (!supabase) return;
    setWorking(true);
    const { error } = await supabase.rpc(action);
    setWorking(false);
    if (error) notify('error', error.message);
    else {
      notify('success', action === 'clock_in' ? 'Fillimi i punës u regjistrua.' : 'Dalja nga puna u regjistrua.');
      refresh();
    }
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setPage('overview');
    notify('info', 'U çregjistrove nga NexaHR.');
  }

  function openEmployee(employee: Employee | null = null) {
    setEditingEmployee(employee);
    setModal('employee');
  }

  function openDepartment(department: Department | null = null) {
    setEditingDepartment(department);
    setModal('department');
  }

  function openJob(job: JobOpening | null = null) {
    setEditingJob(job);
    setModal('job');
  }

  if (!isSupabaseConfigured || !supabase) return <ConfigurationNotice />;
  if (!authReady) return <LoadingScreen label="Po lidhemi me NexaHR…" />;
  if (!session || recoveryMode) {
    return <AuthScreen recoveryMode={recoveryMode} onRecoveryComplete={() => setRecoveryMode(false)} />;
  }
  if (dataLoading || !profile) return <LoadingScreen label="Po përgatitet hapësira jote…" />;

  const today = localToday();
  const todayEntry = data.attendance.find((entry) => entry.employee_id === ownEmployee?.id && entry.work_date === today);
  const navItems: { key: PageKey; label: string; icon: typeof LayoutDashboard; manageOnly?: boolean }[] = [
    { key: 'overview', label: 'Paneli Kryesor', icon: LayoutDashboard },
    { key: 'employees', label: 'Drejtoria e Punonjësve', icon: Users, manageOnly: true },
    { key: 'leave', label: 'Kalendari i Lejeve', icon: CalendarDays },
    { key: 'recruitment', label: 'Rekrutimi', icon: BriefcaseBusiness, manageOnly: true },
    { key: 'payroll', label: 'Pagat (Payroll)', icon: Wallet },
    { key: 'reports', label: 'Raportet', icon: BarChart3, manageOnly: true },
  ];
  const visibleNav = navItems.filter((item) => !item.manageOnly || canManage);
  const activePage = navItems.find((item) => item.key === page)?.label
    ?? ({ attendance: 'Prezenca', departments: 'Departamentet', announcements: 'Njoftimet', settings: 'Cilësimet' } as Record<string, string>)[page]
    ?? 'Paneli Kryesor';
  const displayName = profile.full_name || profile.email.split('@')[0] || 'Përdorues';

  return (
    <div className="app-shell">
      {mobileNav && <button className="mobile-scrim" aria-label="Mbyll menynë" onClick={() => setMobileNav(false)} />}
      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        <div className="brand-lockup">
          <div className="brand-mark"><Sparkles size={20} strokeWidth={2.4} /></div>
          <div><span className="brand-name">Nexa<span>HR</span></span><span className="brand-caption">PEOPLE OPERATIONS</span></div>
          <button className="sidebar-close" aria-label="Mbyll menynë" onClick={() => setMobileNav(false)}><X size={19} /></button>
        </div>

        <div className="sidebar-label">HAPËSIRA E PUNËS</div>
        <nav className="primary-nav" aria-label="Hapësira e punës">
          {visibleNav.map(({ key, label, icon: Icon }) => (
            <button key={key} className={`nav-item ${page === key ? 'nav-item-active' : ''}`} aria-current={page === key ? 'page' : undefined} onClick={() => { setPage(key); setMobileNav(false); }}>
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {key === 'leave' && data.leaveRequests.some((request) => request.status === 'pending') && canManage && <span className="nav-badge">{data.leaveRequests.filter((request) => request.status === 'pending').length}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button className={`nav-item nav-settings ${page === 'settings' ? 'nav-item-active' : ''}`} aria-current={page === 'settings' ? 'page' : undefined} onClick={() => { setPage('settings'); setMobileNav(false); }}><Settings size={18} strokeWidth={1.8} /><span>Cilësimet</span></button>
          <div className="sidebar-system"><span className="system-indicator" /> <span>Sistemi aktiv</span><small>v1.0</small></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu icon-button" aria-label="Hap menynë" onClick={() => setMobileNav(true)}><Menu size={20} /></button>
            <div className="breadcrumb"><span>Hapësira e punës</span><ChevronRight size={14} /><strong>{activePage}</strong></div>
          </div>
          <div className="topbar-actions">
            <div className="global-search"><Search size={16} /><input aria-label="Kërko në NexaHR" placeholder="Kërko..." value={searchValue} onChange={(event) => setSearchValue(event.target.value)} /><kbd>⌘ K</kbd></div>
            <button className="icon-button notification-button" aria-label="Njoftimet" title="Njoftimet" onClick={() => setPage('announcements')}><Bell size={18} /><span /></button>
            <div className="topbar-divider" />
            <button className="topbar-account" onClick={() => setPage('settings')}>
              <div className="avatar avatar-small avatar-lavender">{initials(displayName)}</div>
              <div className="topbar-account-copy"><strong>{displayName.split(' ')[0]}</strong><span>{roleLabels[profile.role]}</span></div>
              <ChevronDown size={15} />
            </button>
          </div>
        </header>

        <div className="page-content">
          {page === 'overview' && (
            <PrototypeOverviewPage
              profile={profile}
              canManage={canManage}
              employees={data.employees}
              leaveRequests={data.leaveRequests}
              attendance={data.attendance}
              announcements={data.announcements}
              jobOpenings={data.jobOpenings}
              payslips={data.payslips}
              ownEmployee={ownEmployee}
              todayEntry={todayEntry ?? null}
              onNavigate={setPage}
              onAddLeave={() => setModal('leave')}
              onClock={() => clockAction(todayEntry && !todayEntry.check_out ? 'clock_out' : 'clock_in')}
              onOpenPayslip={showPayslip}
              working={working}
            />
          )}
          {page === 'employees' && (
            <PrototypeDirectoryPage
              employees={data.employees}
              departments={data.departments}
              profiles={data.profiles}
              documents={data.documents}
              applications={data.applications}
              jobOpenings={data.jobOpenings}
              isAdmin={profile.role === 'admin'}
              searchValue={searchValue}
              working={working}
              tab={directoryTab}
              onTabChange={setDirectoryTab}
              onAddEmployee={() => openEmployee()}
              onEditEmployee={openEmployee}
              onChangeRole={changeRole}
              onAddDocument={() => setModal('document')}
              onAddApplication={() => setModal('application')}
              onViewFile={downloadPrivateFile}
              onDeleteDocument={deleteEmployeeDocument}
              onChangeApplication={changeApplicationStatus}
              onHireCandidate={hireCandidate}
              onRecruitment={() => setPage('recruitment')}
            />
          )}
          {page === 'leave' && (
            <LeavePage
              requests={data.leaveRequests}
              employees={data.employees}
              profiles={data.profiles}
              canManage={canManage}
              onAdd={() => setModal('leave')}
              onReview={reviewLeave}
            />
          )}
          {page === 'recruitment' && canManage && (
            <RecruitmentPage
              jobs={data.jobOpenings}
              applications={data.applications}
              departments={data.departments}
              working={working}
              searchValue={searchValue}
              onAddJob={() => openJob()}
              onEditJob={openJob}
              onAddApplication={() => setModal('application')}
              onUpdateJob={updateJobStatus}
              onChangeApplication={changeApplicationStatus}
              onHire={hireCandidate}
              onViewResume={downloadPrivateFile}
            />
          )}
          {page === 'payroll' && (
            <PayrollPage
              employees={data.employees}
              payslips={data.payslips}
              canManage={canManage}
              searchValue={searchValue}
              onAdd={() => setModal('payslip')}
              onOpen={showPayslip}
            />
          )}
          {page === 'reports' && canManage && (
            <ReportsPage
              employees={data.employees}
              departments={data.departments}
              leaveRequests={data.leaveRequests}
              attendance={data.attendance}
              documents={data.documents}
              applications={data.applications}
              jobOpenings={data.jobOpenings}
              payslips={data.payslips}
              searchValue={searchValue}
            />
          )}
          {page === 'attendance' && (
            <AttendancePage
              attendance={data.attendance}
              employees={data.employees}
              canManage={canManage}
              ownEmployee={ownEmployee}
              todayEntry={todayEntry ?? null}
              onClock={clockAction}
              working={working}
            />
          )}
          {page === 'departments' && (
            <DepartmentsPage
              departments={data.departments}
              employees={data.employees}
              onAdd={() => openDepartment()}
              onEdit={openDepartment}
              onDelete={deleteDepartment}
            />
          )}
          {page === 'announcements' && (
            <AnnouncementsPage announcements={data.announcements} canManage={canManage} onAdd={() => setModal('announcement')} />
          )}
          {page === 'settings' && (
            <SettingsPage
              profile={profile}
              settings={data.settings}
              onSaveProfile={updateOwnProfile}
              onSaveWorkspace={updateWorkspaceName}
              canManage={canManage}
              isAdmin={profile.role === 'admin'}
              onSignOut={signOut}
              onNavigate={setPage}
            />
          )}
        </div>
        <footer className="prototype-footer">NexaHR <span>·</span> Sistemi i Menaxhimit të Burimeve Njerëzore</footer>
      </main>

      {modal === 'employee' && canManage && <EmployeeModal employee={editingEmployee} departments={data.departments} onClose={() => { setModal(null); setEditingEmployee(null); }} onSave={saveEmployee} saving={working} />}
      {modal === 'department' && canManage && <DepartmentModal department={editingDepartment} onClose={() => { setModal(null); setEditingDepartment(null); }} onSave={saveDepartment} saving={working} />}
      {modal === 'leave' && <LeaveModal onClose={() => setModal(null)} onSave={createLeave} saving={working} />}
      {modal === 'announcement' && canManage && <AnnouncementModal onClose={() => setModal(null)} onSave={createAnnouncement} saving={working} />}
      {modal === 'document' && canManage && <EmployeeDocumentModal employees={data.employees} onClose={() => setModal(null)} onSave={createEmployeeDocument} saving={working} />}
      {modal === 'application' && canManage && <ApplicationModal jobs={data.jobOpenings.filter((job) => job.status === 'open')} onClose={() => setModal(null)} onSave={createApplication} saving={working} />}
      {modal === 'job' && canManage && <JobModal job={editingJob} departments={data.departments} onClose={() => { setModal(null); setEditingJob(null); }} onSave={saveJob} saving={working} />}
      {modal === 'payslip' && canManage && <PayslipModal employees={data.employees} onClose={() => setModal(null)} onSave={createPayslip} saving={working} />}
      {toast && <Toast toast={toast} onClose={() => setToast(null)} />}
    </div>
  );
}

function LoadingScreen({ label }: { label: string }) {
  return <div className="loading-screen"><div className="loading-brand"><div className="brand-mark"><Sparkles size={21} /></div><span>nexa<span>hr</span></span></div><LoaderCircle className="spin" size={24} /><p>{label}</p></div>;
}

function ConfigurationNotice() {
  return (
    <div className="config-screen">
      <div className="config-card">
        <div className="brand-mark"><Sparkles size={21} /></div>
        <span className="eyebrow">NEXAHR · KONFIGURIMI</span>
        <h1>Lidh Supabase për të nisur.</h1>
        <p>Kopjo <code>.env.example</code> në <code>.env.local</code> dhe vendos URL-në e projektit plus publishable key. Mos vendos service-role key në frontend.</p>
      </div>
    </div>
  );
}

function AuthScreen({ recoveryMode, onRecoveryComplete }: { recoveryMode: boolean; onRecoveryComplete: () => void }) {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [fullNameValue, setFullNameValue] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (recoveryMode) {
        const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
        if (updateError) throw updateError;
        setNotice('Fjalëkalimi u ndryshua. Mund të vazhdosh në NexaHR.');
        window.setTimeout(onRecoveryComplete, 700);
      } else if (mode === 'signup') {
        const { data: signupData, error: signupError } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: { full_name: fullNameValue.trim() },
            emailRedirectTo: authRedirectUrl(),
          },
        });
        if (signupError) throw signupError;
        if (signupData.session) setNotice('Llogaria u krijua. Po hapim hapësirën tënde…');
        else setNotice('Llogaria u krijua. Kontrollo emailin për të konfirmuar adresën dhe pastaj hyr në llogari.');
      } else if (mode === 'forgot') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: authRedirectUrl() });
        if (resetError) throw resetError;
        setNotice('Nëse adresa ekziston, do të marrësh një email me udhëzimet e rivendosjes.');
      } else {
        const { error: loginError } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (loginError) throw loginError;
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Nuk u krye veprimi. Provo përsëri.');
    } finally {
      setBusy(false);
    }
  }

  const isSignup = mode === 'signup' && !recoveryMode;
  const heading = recoveryMode ? 'Vendos fjalëkalim të ri.' : mode === 'forgot' ? 'Rivendos hyrjen.' : isSignup ? 'Krijo hapësirën tënde.' : 'Mirë se u ktheve.';

  return (
    <div className="auth-screen">
      <section className="auth-story">
        <div className="auth-story-top"><div className="brand-lockup auth-brand"><div className="brand-mark"><Sparkles size={20} /></div><div><span className="brand-name">nexa<span>hr</span></span><span className="brand-caption">PEOPLE, IN SYNC</span></div></div><span className="auth-language">SQ <ChevronDown size={13} /></span></div>
        <div className="auth-story-content">
          <span className="auth-pill"><span className="status-dot" /> Hapësira jote, një hap më afër</span>
          <h1>Një vend më i mirë<br />për të <em>punuar bashkë.</em></h1>
          <p>Mbaje ekipin në një ritëm — nga njerëzit dhe lejet, te dita e punës.</p>
          <div className="story-visual" aria-hidden="true">
            <div className="story-orbit orbit-one" /><div className="story-orbit orbit-two" /><div className="story-sun"><Sparkles size={28} /></div>
            <div className="story-float-card story-card-one"><div className="mini-avatars"><span>A</span><span>L</span><span>+</span></div><div><b>Ekipi, në sinkron</b><small>Gjithçka po ecën mirë</small></div><CheckCircle2 size={18} className="float-check" /></div>
            <div className="story-float-card story-card-two"><span className="mini-calendar"><CalendarDays size={17} /></span><div><b>Një ditë më e lehtë</b><small>Lejet dhe oraret, qartë</small></div><ArrowUpRight size={16} className="float-arrow" /></div>
            <div className="story-spark story-spark-one">✦</div><div className="story-spark story-spark-two">✧</div>
          </div>
        </div>
        <div className="auth-story-footer"><span>© 2026 NexaHR</span><span>Ndërtuar për njerëzit.</span></div>
      </section>
      <section className="auth-form-side">
        <div className="auth-mobile-brand"><div className="brand-mark"><Sparkles size={20} /></div><span className="brand-name">nexa<span>hr</span></span></div>
        <div className="auth-form-wrap">
          <div className="auth-form-heading"><span className="eyebrow">{recoveryMode ? 'SIGURIA E LLOGARISË' : mode === 'signup' ? 'MIRË SE VJEN NË NEXAHR' : mode === 'forgot' ? 'NDIHMA E LLOGARISË' : 'HAPËSIRA JOTE E PUNËS'}</span><h2>{heading}</h2><p>{recoveryMode ? 'Zgjidh një fjalëkalim të ri dhe të sigurt.' : mode === 'forgot' ? 'Shkruaj emailin dhe do të dërgojmë udhëzimet.' : isSignup ? 'Krijo llogarinë për të hyrë në NexaHR.' : 'Hyr për të vazhduar me ekipin tënd.'}</p></div>
          <form className="auth-form" onSubmit={submit}>
            {isSignup && <label className="field-label">Emri i plotë<input required autoComplete="name" value={fullNameValue} onChange={(event) => setFullNameValue(event.target.value)} placeholder="p.sh. Arta Hoxha" /></label>}
            {!recoveryMode && <label className="field-label">Email<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="emri@kompania.com" /></label>}
            {(mode !== 'forgot' && !recoveryMode) && <label className="field-label">Fjalëkalimi<div className="password-wrap"><input required minLength={8} type={showPassword ? 'text' : 'password'} autoComplete={isSignup ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Të paktën 8 karaktere" /><button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Fshih fjalëkalimin' : 'Shfaq fjalëkalimin'}>{showPassword ? <X size={16} /> : <span>•••</span>}</button></div></label>}
            {recoveryMode && <label className="field-label">Fjalëkalimi i ri<input required minLength={8} type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Të paktën 8 karaktere" /></label>}
            {!isSignup && mode === 'login' && !recoveryMode && <div className="auth-helper-row"><label className="checkbox-label"><input type="checkbox" /> <span>Më mbaj mend</span></label><button type="button" className="text-button" onClick={() => { setMode('forgot'); setError(''); setNotice(''); }}>Harrove fjalëkalimin?</button></div>}
            {error && <div className="form-alert form-alert-error"><CircleAlert size={16} />{error}</div>}
            {notice && <div className="form-alert form-alert-success"><CheckCircle2 size={16} />{notice}</div>}
            <button className="primary-button auth-submit" type="submit" disabled={busy}>
              {busy ? <LoaderCircle size={17} className="spin" /> : recoveryMode ? 'Ruaj fjalëkalimin' : mode === 'forgot' ? 'Dërgo udhëzimet' : isSignup ? 'Krijo llogari' : 'Hyr në hapësirë'}
              {!busy && <ArrowRight size={16} />}
            </button>
          </form>
          {isSignup && <div className="bootstrap-note"><ShieldCheck size={16} /><span>Llogaria e parë bëhet administratore. Regjistrohu ti para se të ndash linkun.</span></div>}
          {!recoveryMode && <div className="auth-switch">{mode === 'forgot' ? <>E kujtove? <button onClick={() => { setMode('login'); setNotice(''); setError(''); }}>Kthehu te hyrja</button></> : isSignup ? <>Ke tashmë llogari? <button onClick={() => { setMode('login'); setNotice(''); setError(''); }}>Hyr këtu</button></> : <>Nuk ke ende llogari? <button onClick={() => { setMode('signup'); setNotice(''); setError(''); }}>Krijo një llogari</button></>}</div>}
          <div className="auth-secure"><ShieldCheck size={15} /><span>Hyrje e sigurt · Të dhënat ruhen në Supabase</span></div>
        </div>
        <div className="auth-bottom-links"><span>Ndihmë</span><span>Privatësia</span><span>Kushtet</span></div>
      </section>
    </div>
  );
}

function OverviewPage(props: {
  profile: Profile;
  canManage: boolean;
  employees: Employee[];
  departments: Department[];
  leaveRequests: LeaveRequest[];
  attendance: AttendanceEntry[];
  announcements: Announcement[];
  profiles: Profile[];
  ownEmployee: Employee | null;
  todayEntry: AttendanceEntry | null;
  onNavigate: (page: PageKey) => void;
  onAddEmployee: () => void;
  onAddLeave: () => void;
  onClock: () => void;
  working: boolean;
}) {
  const { profile, canManage, employees, departments, leaveRequests, attendance, announcements, profiles, ownEmployee, todayEntry, onNavigate, onAddEmployee, onAddLeave, onClock, working } = props;
  const name = profile.full_name.split(' ')[0] || profile.email.split('@')[0] || 'aty';
  const activeEmployees = employees.filter((employee) => employee.status !== 'terminated');
  const pendingRequests = leaveRequests.filter((request) => request.status === 'pending');
  const openClock = todayEntry && !todayEntry.check_out;
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const dateKey = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Tirane', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
    return {
      key: dateKey,
      label: new Intl.DateTimeFormat('sq-AL', { weekday: 'short', timeZone: 'Europe/Tirane' }).format(date).replace('.', ''),
      count: attendance.filter((entry) => entry.work_date === dateKey).length,
    };
  });
  const maxWeek = Math.max(1, ...week.map((day) => day.count));
  const recentRequests = [...leaveRequests].slice(0, 4);
  const greeting = new Intl.DateTimeFormat('sq-AL', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const greetingRole = profile.role === 'admin' ? 'Administratore' : profile.role === 'hr' ? 'Ekipi i njerëzve' : 'Hapësira jote';

  return (
    <div className="page-stack">
      <div className="page-heading overview-heading">
        <div><span className="eyebrow">{greetingRole} · {greeting}</span><h1>Mirë se erdhe, {name}<span className="greeting-dot">.</span></h1><p>Një pamje e qartë e ekipit dhe ditës së punës.</p></div>
        <div className="heading-actions">
          {canManage ? <button className="secondary-button" onClick={() => onNavigate('employees')}><Users size={16} /> Shiko ekipin</button> : null}
          {canManage ? <button className="primary-button" onClick={onAddEmployee}><Plus size={17} /> Shto punonjës</button> : <button className="primary-button" onClick={onAddLeave}><Plus size={17} /> Kërko leje</button>}
        </div>
      </div>

      {profile.role === 'admin' && <div className="admin-first-banner"><div className="banner-icon"><Sparkles size={18} /></div><div><strong>Hapësira jote është gati.</strong><span>Shto ekipin dhe departamentet për të nisur. Përdoruesit e rinj që regjistrohen lidhen automatikisht me profilin e punës.</span></div><button onClick={() => onNavigate('departments')}>Konfiguro hapësirën <ArrowRight size={15} /></button></div>}

      <div className="stats-grid">
        <StatCard label={canManage ? 'Punonjës aktivë' : 'Profili yt'} value={canManage ? activeEmployees.length.toString() : (ownEmployee ? 'Aktiv' : '—')} meta={canManage ? `${employees.length} gjithsej në ekip` : ownEmployee?.job_title || 'Plotëso profilin e punës'} icon={Users} tone="lime" trend={canManage ? 'Kërko ekipin' : undefined} onClick={() => canManage && onNavigate('employees')} />
        <StatCard label={canManage ? 'Në punë sot' : 'Prania jote sot'} value={canManage ? attendance.filter((entry) => entry.work_date === localToday() && !entry.check_out).length.toString() : todayEntry ? (todayEntry.check_out ? 'Përfunduar' : 'Në punë') : 'Pa regjistrim'} meta={todayEntry ? `Hyrja ${timeLabel(todayEntry.check_in)}` : 'Nis regjistrimin e ditës'} icon={Clock3} tone="lavender" onClick={() => onNavigate('attendance')} />
        <StatCard label={canManage ? 'Leje në pritje' : 'Kërkesat e tua'} value={canManage ? pendingRequests.length.toString() : leaveRequests.length.toString()} meta={canManage ? 'Presin miratim' : `${leaveRequests.filter((item) => item.status === 'approved').length} të miratuara`} icon={CalendarDays} tone="peach" onClick={() => onNavigate('leave')} />
        <StatCard label={canManage ? 'Departamente' : 'Njoftime të reja'} value={canManage ? departments.length.toString() : announcements.length.toString()} meta={canManage ? 'Struktura e ekipit' : 'Për hapësirën tënde'} icon={Building2} tone="aqua" onClick={() => onNavigate(canManage ? 'departments' : 'announcements')} />
      </div>

      <div className="dashboard-grid">
        <section className="panel attendance-panel">
          <div className="panel-heading"><div><span className="panel-kicker">RITMI I EKIPIT</span><h2>Prania gjatë javës</h2></div><button className="quiet-button" onClick={() => onNavigate('attendance')}>Shiko raportin <ArrowUpRight size={15} /></button></div>
          {attendance.length ? (
            <>
              <div className="chart-total"><strong>{attendance.length}</strong><span>regjistrime të disponueshme</span></div>
              <div className="bar-chart" role="img" aria-label="Regjistrimet e pranisë gjatë javës">
                {week.map((day, index) => <div className="bar-column" key={day.key}><span className="bar-count">{day.count || ''}</span><div className={`bar-track ${day.key === localToday() ? 'bar-track-today' : ''}`}><div className="bar-fill" style={{ height: `${Math.max(8, (day.count / maxWeek) * 100)}%`, opacity: day.count ? 1 : 0.25 }} /></div><span className={`bar-label ${day.key === localToday() ? 'bar-label-current' : ''}`}>{day.label}</span></div>)}
              </div>
            </>
          ) : <EmptyInline icon={Activity} title="Ende pa regjistrime" text="Regjistrimet e pranisë do të shfaqen këtu." />}
          {!canManage && <div className="clock-action-strip"><div><span className={`live-indicator ${openClock ? 'live-indicator-on' : ''}`} />{openClock ? 'Je në punë' : 'Nuk ke nisur ende sot'}</div><button className={openClock ? 'secondary-button' : 'primary-button'} onClick={onClock} disabled={working || Boolean(todayEntry && !openClock)}>{working ? <LoaderCircle size={15} className="spin" /> : <Clock3 size={15} />}{todayEntry?.check_out ? 'Dita u mbyll' : openClock ? 'Përfundo ditën' : 'Fillo ditën'}</button></div>}
        </section>

        <section className="panel quick-panel">
          <div className="panel-heading"><div><span className="panel-kicker">HAPAT E SHPEJTË</span><h2>Çfarë dëshiron të bësh?</h2></div></div>
          <div className="quick-actions">
            {canManage ? <button className="quick-action" onClick={onAddEmployee}><span className="quick-icon quick-icon-lime"><UserRoundPlus size={18} /></span><span><strong>Shto punonjës</strong><small>Plotëso profilin e ri</small></span><ChevronRight size={16} /></button> : <button className="quick-action" onClick={onAddLeave}><span className="quick-icon quick-icon-lime"><CalendarDays size={18} /></span><span><strong>Kërko pushim</strong><small>Dërgo një kërkesë për leje</small></span><ChevronRight size={16} /></button>}
            <button className="quick-action" onClick={() => onNavigate('leave')}><span className="quick-icon quick-icon-purple"><FileText size={18} /></span><span><strong>{canManage ? 'Shqyrto kërkesat' : 'Shiko kërkesat'}</strong><small>{canManage ? `${pendingRequests.length} kërkesa në pritje` : 'Statusi i lejeve të tua'}</small></span><ChevronRight size={16} /></button>
            <button className="quick-action" onClick={() => onNavigate(canManage ? 'departments' : 'attendance')}><span className="quick-icon quick-icon-peach">{canManage ? <Building2 size={18} /> : <Clock3 size={18} />}</span><span><strong>{canManage ? 'Menaxho departamentet' : 'Regjistro praninë'}</strong><small>{canManage ? `${departments.length} departamente` : 'Oraret dhe ditët e punës'}</small></span><ChevronRight size={16} /></button>
          </div>
          <div className="quick-footer"><ShieldCheck size={15} /><span>Të dhënat e ekipit janë të mbrojtura me leje sipas rolit.</span></div>
        </section>
      </div>

      <div className="dashboard-grid lower-dashboard-grid">
        <section className="panel table-panel">
          <div className="panel-heading"><div><span className="panel-kicker">{canManage ? 'PËRDITËSIMET E FUNDIT' : 'HISTORIKU YT'}</span><h2>{canManage ? 'Kërkesat e fundit për leje' : 'Kërkesat e tua'}</h2></div><button className="quiet-button" onClick={() => onNavigate('leave')}>Shiko të gjitha <ArrowUpRight size={15} /></button></div>
          {recentRequests.length ? <div className="request-list">{recentRequests.map((request) => {
            const employee = employees.find((item) => item.id === request.employee_id);
            const associatedProfile = employee ? getEmployeeProfile(employee, profiles) : undefined;
            return <div className="request-row" key={request.id}><div className="avatar avatar-tiny avatar-lavender">{initials(employee ? fullName(employee) : associatedProfile?.full_name || 'NX')}</div><div className="request-person"><strong>{employee ? fullName(employee) : 'Punonjës'}</strong><span>{categoryLabels[request.category]} · {dateLabel(request.start_date, { day: 'numeric', month: 'short' })} – {dateLabel(request.end_date, { day: 'numeric', month: 'short' })}</span></div><span className={`status-pill status-${request.status}`}>{statusLabels[request.status]}</span></div>;
          })}</div> : <EmptyInline icon={CalendarDays} title="S'ka kërkesa ende" text={canManage ? 'Kërkesat e ekipit do të shfaqen këtu.' : 'Kur të dërgosh kërkesë për leje, do ta gjesh këtu.'} />}
        </section>

        <section className="panel announcement-preview">
          <div className="panel-heading"><div><span className="panel-kicker">NË NJË VEND</span><h2>Njoftimet</h2></div><button className="quiet-button" onClick={() => onNavigate('announcements')}>Hap <ArrowUpRight size={15} /></button></div>
          {announcements.length ? announcements.slice(0, 2).map((item) => <article className="announcement-mini" key={item.id}><div className="announcement-mini-icon"><Megaphone size={17} /></div><div><strong>{item.title}</strong><p>{item.body || 'Njoftim për ekipin.'}</p><time>{dateLabel(item.created_at.slice(0, 10))}</time></div></article>) : <EmptyInline icon={Megaphone} title="Qetësi për momentin" text={canManage ? 'Publiko njoftimin e parë për ekipin.' : 'Njoftimet e ekipit shfaqen këtu.'} />}
        </section>
      </div>
    </div>
  );
}

function StatCard({ label, value, meta, icon: Icon, tone, trend, onClick }: {
  label: string; value: string; meta: string; icon: typeof Users; tone: string; trend?: string; onClick?: () => void;
}) {
  const content = <><div className="stat-top"><span>{label}</span><span className="stat-icon"><Icon size={18} /></span></div><div className="stat-value-row"><strong>{value}</strong>{trend && <span className="stat-trend"><ArrowUpRight size={13} /> {trend}</span>}</div><span className="stat-meta">{meta}</span></>;
  return onClick
    ? <button type="button" className={`stat-card stat-card-${tone}`} onClick={onClick}>{content}</button>
    : <div className={`stat-card stat-card-${tone}`}>{content}</div>;
}

function EmployeesPage(props: {
  employees: Employee[]; departments: Department[]; profiles: Profile[]; canManage: boolean; isAdmin: boolean;
  searchValue: string; working: boolean; onAdd: () => void; onEdit: (employee: Employee) => void; onChangeRole: (userId: string, role: UserRole) => void;
}) {
  const { employees, departments, profiles, canManage, isAdmin, searchValue, working, onAdd, onEdit, onChangeRole } = props;
  const [statusFilter, setStatusFilter] = useState('all');
  const filtered = employees.filter((employee) => {
    const profile = getEmployeeProfile(employee, profiles);
    const text = `${fullName(employee)} ${employee.work_email} ${employee.job_title} ${profile?.role ?? ''}`.toLowerCase();
    const matchesSearch = text.includes(searchValue.toLowerCase());
    return matchesSearch && (statusFilter === 'all' || employee.status === statusFilter);
  });
  return (
    <div className="page-stack">
      <div className="page-heading"><div><span className="eyebrow">NJERËZIT TANË</span><h1>Ekipi<span className="greeting-dot">.</span></h1><p>Një pamje e qartë e njerëzve dhe roleve në hapësirën tënde.</p></div>{canManage && <button className="primary-button" onClick={onAdd}><Plus size={17} /> Shto punonjës</button>}</div>
      <div className="directory-summary"><div><span className="directory-summary-icon"><Users size={18} /></span><div><strong>{employees.length}</strong><span>{employees.length === 1 ? 'punonjës në listë' : 'punonjës në listë'}</span></div></div><div className="summary-divider" /><div><span className="directory-summary-icon directory-summary-purple"><Building2 size={18} /></span><div><strong>{departments.length}</strong><span>departamente</span></div></div><div className="directory-hint"><Sparkles size={16} /><span>Punonjësit mund të regjistrohen me emailin e punës dhe lidhen automatikisht me profilin.</span></div></div>
      <section className="panel directory-panel">
        <div className="directory-toolbar"><div><h2>Drejtoria e ekipit</h2><span>{filtered.length} rezultate</span></div><div className="directory-tools"><label className="filter-select"><Filter size={15} /><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filtro sipas statusit"><option value="all">Të gjithë statuset</option><option value="active">Aktivë</option><option value="on-leave">Me leje</option><option value="terminated">Joaktivë</option></select><ChevronDown size={14} /></label></div></div>
        {filtered.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>PUNONJËSI</th><th>ROLI / POZICIONI</th><th>DEPARTAMENTI</th><th>STATUSI</th><th>DATA E FILLIMIT</th>{isAdmin && <th>AKSESI</th>}{canManage && <th />}</tr></thead><tbody>{filtered.map((employee, index) => {
          const account = getEmployeeProfile(employee, profiles);
          const department = departments.find((item) => item.id === employee.department_id);
          return <tr key={employee.id}><td><div className="table-person"><div className={`avatar avatar-table avatar-tone-${index % 5}`}>{initials(fullName(employee))}</div><div><strong>{fullName(employee)}</strong><span>{employee.work_email}</span></div></div></td><td><div className="table-main-text">{employee.job_title || '—'}</div><div className="table-sub-text">{employee.employment_type.replace('-', ' ')}</div></td><td>{department ? <span className="department-tag"><i style={{ backgroundColor: department.color }} />{department.name}</span> : <span className="muted-dash">Pa departament</span>}</td><td><span className={`status-pill status-${employee.status}`}>{statusLabels[employee.status]}</span></td><td>{dateLabel(employee.start_date)}</td>{isAdmin && <td>{account ? <select className="role-select" value={account.role} disabled={working || account.id === profiles.find((item) => item.role === 'admin')?.id && profiles.filter((item) => item.role === 'admin').length === 1} onChange={(event) => onChangeRole(account.id, event.target.value as UserRole)} aria-label={`Roli për ${fullName(employee)}`}><option value="employee">Punonjës</option><option value="manager">Menaxher</option><option value="hr">HR</option><option value="admin">Administrator</option></select> : <span className="muted-dash">Pa llogari</span>}</td>}{canManage && <td className="row-actions-cell"><button className="icon-button row-action" aria-label={`Ndrysho ${fullName(employee)}`} onClick={() => onEdit(employee)}><Pencil size={15} /></button></td>}</tr>;
        })}</tbody></table></div> : <EmptyState icon={Users} title={searchValue ? 'Nuk u gjet asnjë rezultat' : 'Ekipi yt fillon këtu'} text={searchValue ? 'Provo një emër, email ose rol tjetër.' : canManage ? 'Shto punonjësin e parë dhe krijo një pamje të qartë të ekipit.' : 'Profili yt do të shfaqet këtu pasi të lidhet me llogarinë.'} action={canManage && !searchValue ? <button className="primary-button" onClick={onAdd}><Plus size={16} /> Shto punonjës</button> : undefined} />}
        <div className="table-footer"><span>Shfaqen <strong>{filtered.length}</strong> nga <strong>{employees.length}</strong> punonjës</span><span className="table-footer-note"><ShieldCheck size={14} /> Të dhënat mbrohen sipas rolit</span></div>
      </section>
    </div>
  );
}

function LeavePage(props: {
  requests: LeaveRequest[]; employees: Employee[]; profiles: Profile[]; canManage: boolean; onAdd: () => void; onReview: (request: LeaveRequest, status: 'approved' | 'rejected') => void;
}) {
  const { requests, employees, profiles, canManage, onAdd, onReview } = props;
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const filtered = requests.filter((request) => filter === 'all' || request.status === filter);
  const pending = requests.filter((request) => request.status === 'pending').length;
  return (
    <div className="page-stack">
      <div className="page-heading"><div><span className="eyebrow">KOHË PËR T'U RIKARIKUAR</span><h1>Lejet<span className="greeting-dot">.</span></h1><p>{canManage ? 'Shqyrto kërkesat dhe mbaj procesin e lejeve të qartë.' : 'Dërgo kërkesë dhe ndiq statusin e lejes sate.'}</p></div><button className="primary-button" onClick={onAdd}><Plus size={17} /> Kërko leje</button></div>
      <div className="leave-summary-grid"><div className="leave-summary-card leave-summary-violet"><span className="leave-summary-icon"><CalendarDays size={19} /></span><strong>{requests.length}</strong><span>Kërkesa gjithsej</span></div><div className="leave-summary-card leave-summary-amber"><span className="leave-summary-icon"><Clock3 size={19} /></span><strong>{pending}</strong><span>Në pritje</span></div><div className="leave-summary-card leave-summary-green"><span className="leave-summary-icon"><CheckCircle2 size={19} /></span><strong>{requests.filter((item) => item.status === 'approved').length}</strong><span>Të miratuara</span></div><div className="leave-summary-card leave-summary-pink"><span className="leave-summary-icon"><XCircle size={19} /></span><strong>{requests.filter((item) => item.status === 'rejected').length}</strong><span>Të refuzuara</span></div></div>
      <section className="panel leave-panel"><div className="leave-toolbar"><div><h2>{canManage ? 'Kërkesat e ekipit' : 'Historiku i lejeve'}</h2><span>Organizo kohën, pa humbur asgjë.</span></div><div className="segmented-filter">{(['all', 'pending', 'approved', 'rejected'] as const).map((status) => <button key={status} className={filter === status ? 'segment-active' : ''} onClick={() => setFilter(status)}>{status === 'all' ? 'Të gjitha' : statusLabels[status]}</button>)}</div></div>
        {filtered.length ? <div className="table-scroll"><table className="data-table leave-table"><thead><tr>{canManage && <th>PUNONJËSI</th>}<th>LLOJI I LEJES</th><th>PERIUDHA</th><th>DITË</th><th>ARSYEJA</th><th>STATUSI</th>{canManage && <th>VEPRIMI</th>}</tr></thead><tbody>{filtered.map((request, index) => {
          const employee = employees.find((item) => item.id === request.employee_id);
          const account = employee ? getEmployeeProfile(employee, profiles) : undefined;
          return <tr key={request.id}>{canManage && <td><div className="table-person"><div className={`avatar avatar-table avatar-tone-${index % 5}`}>{initials(employee ? fullName(employee) : account?.full_name || 'NX')}</div><div><strong>{employee ? fullName(employee) : account?.full_name || 'Punonjës'}</strong><span>{employee?.work_email || account?.email || '—'}</span></div></div></td>}<td><span className="leave-type-icon"><CalendarDays size={15} /></span><strong className="table-main-text">{categoryLabels[request.category]}</strong></td><td><div className="table-main-text">{dateLabel(request.start_date, { day: 'numeric', month: 'short' })} – {dateLabel(request.end_date, { day: 'numeric', month: 'short', year: 'numeric' })}</div></td><td><span className="days-count">{request.days} <small>{request.days === 1 ? 'ditë' : 'ditë'}</small></span></td><td className="reason-cell">{request.reason || '—'}</td><td><span className={`status-pill status-${request.status}`}>{statusLabels[request.status]}</span></td>{canManage && <td>{request.status === 'pending' ? <div className="approval-actions"><button className="approve-button" title="Mirato" aria-label="Mirato lejen" onClick={() => onReview(request, 'approved')}><Check size={15} /></button><button className="reject-button" title="Refuzo" aria-label="Refuzo lejen" onClick={() => onReview(request, 'rejected')}><X size={15} /></button></div> : <span className="muted-dash">{request.reviewed_at ? dateLabel(request.reviewed_at.slice(0, 10)) : '—'}</span>}</td>}</tr>;
        })}</tbody></table></div> : <EmptyState icon={CalendarDays} title="Nuk ka kërkesa në këtë pamje" text={filter === 'all' ? 'Kërkesat e reja do të shfaqen këtu.' : 'Ndrysho filtrin ose krijo një kërkesë të re.'} action={!canManage ? <button className="primary-button" onClick={onAdd}><Plus size={16} /> Kërko leje</button> : undefined} />}
        <div className="table-footer"><span>{filtered.length} kërkesa</span><span className="table-footer-note"><ShieldCheck size={14} /> Vetëm rolet e autorizuara mund të miratojnë</span></div>
      </section>
    </div>
  );
}

function AttendancePage(props: {
  attendance: AttendanceEntry[]; employees: Employee[]; canManage: boolean; ownEmployee: Employee | null; todayEntry: AttendanceEntry | null; onClock: (action: 'clock_in' | 'clock_out') => void; working: boolean;
}) {
  const { attendance, employees, canManage, ownEmployee, todayEntry, onClock, working } = props;
  const openEntry = todayEntry && !todayEntry.check_out;
  const todayCount = attendance.filter((entry) => entry.work_date === localToday() && !entry.check_out).length;
  const recent = attendance.slice(0, 30);
  return (
    <div className="page-stack">
      <div className="page-heading"><div><span className="eyebrow">KOHA JOTE, NË RREGULL</span><h1>Pjesëmarrja<span className="greeting-dot">.</span></h1><p>Mbaj shënim ditët e punës dhe hyrjet e daljeve.</p></div>{!canManage && <button className={openEntry ? 'secondary-button' : 'primary-button'} onClick={() => onClock(openEntry ? 'clock_out' : 'clock_in')} disabled={working || Boolean(todayEntry && !openEntry)}>{working ? <LoaderCircle size={16} className="spin" /> : <Clock3 size={16} />}{todayEntry?.check_out ? 'Dita u mbyll' : openEntry ? 'Përfundo ditën' : 'Fillo ditën'}</button>}</div>
      <div className="attendance-hero"><div className="attendance-hero-copy"><span className="attendance-date">{new Intl.DateTimeFormat('sq-AL', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</span><h2>{openEntry ? 'Dita jote ka nisur.' : todayEntry?.check_out ? 'Dita jote u mbyll.' : 'Gati për një ditë të mirë?'}</h2><p>{todayEntry ? `Hyrja e sotme u regjistrua në ${timeLabel(todayEntry.check_in)}${todayEntry.check_out ? ` dhe dalja në ${timeLabel(todayEntry.check_out)}` : ''}.` : 'Regjistro hyrjen për të mbajtur orarin tënd të përditësuar.'}</p><div className="attendance-hero-actions">{!canManage && <button className={openEntry ? 'attendance-light-button' : 'attendance-dark-button'} disabled={working || Boolean(todayEntry && !openEntry)} onClick={() => onClock(openEntry ? 'clock_out' : 'clock_in')}>{working ? <LoaderCircle size={16} className="spin" /> : <Clock3 size={16} />}{todayEntry?.check_out ? 'Regjistruar për sot' : openEntry ? 'Regjistro daljen' : 'Regjistro hyrjen'}<ArrowRight size={15} /></button>}<span><span className={`live-indicator ${openEntry ? 'live-indicator-on' : ''}`} />{openEntry ? 'Në punë tani' : 'Gati kur të jesh'}</span></div></div><div className="attendance-hero-art"><div className="attendance-clock-face"><div className="clock-hand clock-hand-hour" /><div className="clock-hand clock-hand-minute" /><div className="clock-center" /><span className="clock-mark clock-mark-top" /><span className="clock-mark clock-mark-right" /><span className="clock-mark clock-mark-bottom" /><span className="clock-mark clock-mark-left" /></div><div className="clock-art-chip"><Activity size={15} /> Ritëm i qëndrueshëm</div></div></div>
      <div className="stats-grid attendance-stats-grid"><StatCard label={canManage ? 'Në punë sot' : 'Hyrja e sotme'} value={canManage ? todayCount.toString() : todayEntry ? timeLabel(todayEntry.check_in) : '—'} meta={canManage ? 'Punonjës me hyrje aktive' : todayEntry?.check_out ? `Dalja ${timeLabel(todayEntry.check_out)}` : 'Regjistro hyrjen për sot'} icon={Clock3} tone="lime" /><StatCard label="Regjistrime" value={attendance.length.toString()} meta="Në historikun e disponueshëm" icon={CalendarDays} tone="lavender" /><StatCard label="Ditë aktive" value={new Set(attendance.map((entry) => entry.work_date)).size.toString()} meta="Ditë me regjistrime" icon={CheckCircle2} tone="aqua" /><StatCard label="Hapësira e punës" value="Tirana" meta="Ora lokale e përdorur në sistem" icon={MapPin} tone="peach" /></div>
      <section className="panel attendance-history"><div className="panel-heading"><div><span className="panel-kicker">HISTORIKU</span><h2>{canManage ? 'Regjistrimet e ekipit' : 'Regjistrimet e tua'}</h2></div><span className="history-period">30 hyrjet e fundit</span></div>{recent.length ? <div className="table-scroll"><table className="data-table"><thead><tr>{canManage && <th>PUNONJËSI</th>}<th>DATA</th><th>HYRJA</th><th>DALJA</th><th>KOHËZGJATJA</th><th>STATUSI</th></tr></thead><tbody>{recent.map((entry, index) => {
        const employee = employees.find((item) => item.id === entry.employee_id);
        const hours = entry.check_out ? Math.max(0, (new Date(entry.check_out).getTime() - new Date(entry.check_in).getTime()) / 3600000) : null;
        return <tr key={entry.id}>{canManage && <td><div className="table-person"><div className={`avatar avatar-table avatar-tone-${index % 5}`}>{initials(employee ? fullName(employee) : 'NX')}</div><div><strong>{employee ? fullName(employee) : 'Punonjës'}</strong><span>{employee?.work_email || '—'}</span></div></div></td>}<td><span className="table-main-text">{dateLabel(entry.work_date)}</span></td><td><span className="time-cell"><span className="time-dot time-dot-in" />{timeLabel(entry.check_in)}</span></td><td><span className="time-cell"><span className={`time-dot ${entry.check_out ? 'time-dot-out' : 'time-dot-open'}`} />{timeLabel(entry.check_out)}</span></td><td>{hours === null ? '—' : `${hours.toFixed(1)} orë`}</td><td><span className={`status-pill ${entry.check_out ? 'status-approved' : 'status-pending'}`}>{entry.check_out ? 'Përfunduar' : 'Aktive'}</span></td></tr>;
      })}</tbody></table></div> : <EmptyState icon={Clock3} title="Ende s'ka regjistrime" text="Regjistro fillimin e ditës për të krijuar historikun e parë të pranisë." />}</section>
    </div>
  );
}

function DepartmentsPage(props: { departments: Department[]; employees: Employee[]; onAdd: () => void; onEdit: (department: Department) => void; onDelete: (department: Department) => void }) {
  const { departments, employees, onAdd, onEdit, onDelete } = props;
  return (
    <div className="page-stack"><div className="page-heading"><div><span className="eyebrow">STRUKTURA E EKIPIT</span><h1>Departamentet<span className="greeting-dot">.</span></h1><p>Grupe të qarta që e bëjnë punën së bashku.</p></div><button className="primary-button" onClick={onAdd}><Plus size={17} /> Departament i ri</button></div>
      <div className="department-intro"><div><span className="department-intro-icon"><Building2 size={20} /></span><div><strong>Një strukturë më e thjeshtë.</strong><span>Organizo ekipin sipas fushës së punës dhe gjej njerëzit më lehtë.</span></div></div><span className="department-count"><strong>{departments.length}</strong> departamente</span></div>
      {departments.length ? <div className="department-grid">{departments.map((department, index) => {
        const members = employees.filter((employee) => employee.department_id === department.id);
        return <article className="department-card" key={department.id}><div className="department-card-top"><div className="department-mark" style={{ background: department.color }}><Building2 size={19} /></div><button className="icon-button row-action" aria-label="Veprimet për departamentin" onClick={() => onEdit(department)}><MoreHorizontal size={18} /></button></div><h2>{department.name}</h2><p>{department.description || 'Pa përshkrim të shtuar ende.'}</p><div className="department-card-footer"><div className="department-people"><span className="avatar-stack">{members.slice(0, 3).map((employee, idx) => <i key={employee.id} className={`avatar avatar-stack-item avatar-tone-${idx % 5}`}>{initials(fullName(employee))}</i>)}{members.length > 3 && <i className="avatar avatar-stack-item avatar-overflow">+{members.length - 3}</i>}</span><span>{members.length} {members.length === 1 ? 'anëtar' : 'anëtarë'}</span></div><div className="department-actions"><button className="text-button" onClick={() => onEdit(department)}>Ndrysho</button><button className="delete-text-button" onClick={() => onDelete(department)}>Fshi</button></div></div><div className="department-card-accent" style={{ background: department.color }} /></article>;
      })}</div> : <EmptyState icon={Building2} title="Krijo strukturën e ekipit" text="Shto departamentet që e përfaqësojnë më mirë organizatën tënde." action={<button className="primary-button" onClick={onAdd}><Plus size={16} /> Krijo departamentin e parë</button>} />}
    </div>
  );
}

function AnnouncementsPage(props: { announcements: Announcement[]; canManage: boolean; onAdd: () => void }) {
  const { announcements, canManage, onAdd } = props;
  return <div className="page-stack"><div className="page-heading"><div><span className="eyebrow">LAJME NGA EKIPI</span><h1>Njoftimet<span className="greeting-dot">.</span></h1><p>Një vend për lajme, kujtesa dhe momente të rëndësishme.</p></div>{canManage && <button className="primary-button" onClick={onAdd}><Plus size={17} /> Publiko njoftim</button>}</div>
    <div className="announcement-intro"><div className="announcement-intro-art"><Megaphone size={28} /></div><div><span className="eyebrow">NEXAHR · PËR TË GJITHË</span><h2>Mbaje ekipin në të njëjtën faqe.</h2><p>Njoftimet shfaqen për çdo përdorues të autentikuar në hapësirën tënde.</p></div></div>
    {announcements.length ? <div className="announcement-list">{announcements.map((item, index) => <article className="announcement-card" key={item.id}><div className={`announcement-card-icon announcement-color-${index % 4}`}><Megaphone size={19} /></div><div className="announcement-card-body"><div className="announcement-card-meta"><span>LAJM I EKIPIT</span><time>{dateLabel(item.created_at.slice(0, 10))}</time></div><h2>{item.title}</h2><p>{item.body || 'Nuk ka përshkrim të shtuar.'}</p></div><ArrowUpRight size={18} className="announcement-link-icon" /></article>)}</div> : <EmptyState icon={Megaphone} title="Njoftimi i parë është ende për t'u shkruar" text={canManage ? 'Ndaj një lajm, një përditësim ose një kujtesë me ekipin.' : 'Kur administratori të ndajë një lajm, do ta gjesh këtu.'} action={canManage ? <button className="primary-button" onClick={onAdd}><Plus size={16} /> Shkruaj njoftimin e parë</button> : undefined} />}
  </div>;
}

function SettingsPage(props: { profile: Profile; settings: WorkspaceSettings | null; onSaveProfile: (name: string) => void; onSaveWorkspace: (name: string) => void; canManage: boolean; isAdmin: boolean; onSignOut: () => void; onNavigate: (page: PageKey) => void }) {
  const { profile, settings, onSaveProfile, onSaveWorkspace, canManage, isAdmin, onSignOut, onNavigate } = props;
  const [fullNameValue, setFullNameValue] = useState(profile.full_name);
  const [companyName, setCompanyName] = useState(settings?.company_name ?? 'NexaHR');
  useEffect(() => { setFullNameValue(profile.full_name); }, [profile.full_name]);
  useEffect(() => { setCompanyName(settings?.company_name ?? 'NexaHR'); }, [settings?.company_name]);
  const [profileSaved, setProfileSaved] = useState(false);
  const [workspaceSaved, setWorkspaceSaved] = useState(false);
  return <div className="page-stack"><div className="page-heading"><div><span className="eyebrow">HAPËSIRA JOTE</span><h1>Cilësimet<span className="greeting-dot">.</span></h1><p>Menaxho profilin, rolin dhe preferencat e hapësirës.</p></div></div>
    <div className="settings-layout"><div className="settings-main">
      <section className="panel settings-panel"><div className="settings-panel-heading"><div className="settings-icon settings-icon-lime"><Users size={18} /></div><div><h2>Profili im</h2><p>Informacioni që shfaqet për llogarinë tënde.</p></div></div><form onSubmit={(event) => { event.preventDefault(); onSaveProfile(fullNameValue); setProfileSaved(true); window.setTimeout(() => setProfileSaved(false), 2500); }} className="settings-form"><label className="field-label">Emri i plotë<input value={fullNameValue} onChange={(event) => setFullNameValue(event.target.value)} required /></label><label className="field-label">Emaili i llogarisë<div className="readonly-field"><Mail size={15} /><span>{profile.email}</span><span className="verified-label"><CheckCircle2 size={13} /> Supabase Auth</span></div></label><div className="settings-bottom-row"><span className="role-pill"><ShieldCheck size={14} /> {roleLabels[profile.role]}</span><button className="primary-button" type="submit">{profileSaved ? <Check size={16} /> : null}{profileSaved ? 'U ruajt' : 'Ruaj profilin'}</button></div></form></section>
      {isAdmin && <section className="panel settings-panel"><div className="settings-panel-heading"><div className="settings-icon settings-icon-purple"><Building2 size={18} /></div><div><h2>Hapësira e punës</h2><p>Emri dhe zona orare e organizatës.</p></div></div><form onSubmit={(event) => { event.preventDefault(); onSaveWorkspace(companyName); setWorkspaceSaved(true); window.setTimeout(() => setWorkspaceSaved(false), 2500); }} className="settings-form"><label className="field-label">Emri i organizatës<input value={companyName} onChange={(event) => setCompanyName(event.target.value)} required /></label><div className="readonly-field"><MapPin size={15} /><span>Europe / Tirana</span><span className="verified-label">Zona orare</span></div><div className="settings-bottom-row"><span className="settings-note"><ShieldCheck size={14} /> Ndryshimet ruhen në Supabase</span><button className="primary-button" type="submit">{workspaceSaved ? <Check size={16} /> : null}{workspaceSaved ? 'U ruajt' : 'Ruaj hapësirën'}</button></div></form></section>}
      {canManage && <section className="panel settings-panel"><div className="settings-panel-heading"><div className="settings-icon settings-icon-purple"><BriefcaseBusiness size={18} /></div><div><h2>Mjete të hapësirës</h2><p>Shkurtore për menaxhimin e departamenteve dhe komunikimeve.</p></div></div><div className="settings-module-links"><button className="secondary-button" onClick={() => onNavigate('departments')}><Building2 size={15} /> Departamentet</button><button className="secondary-button" onClick={() => onNavigate('announcements')}><Megaphone size={15} /> Njoftimet</button><button className="secondary-button" onClick={() => onNavigate('attendance')}><Clock3 size={15} /> Prezenca</button></div></section>}
      <section className="panel settings-panel settings-danger"><div className="settings-panel-heading"><div className="settings-icon settings-icon-pink"><LogOut size={18} /></div><div><h2>Sesioni</h2><p>Dil nga llogaria në këtë pajisje.</p></div></div><div className="settings-bottom-row"><span className="settings-note">Hyrjen mund ta rifillosh me email dhe fjalëkalim.</span><button className="secondary-button" onClick={onSignOut}><LogOut size={15} /> Dil nga llogaria</button></div></section>
    </div><aside className="settings-aside"><div className="settings-aside-card"><div className="settings-aside-orb"><Sparkles size={23} /></div><span className="eyebrow">SIGURIA E TË DHËNAVE</span><h3>Privatësi sipas rolit.</h3><p>Profili yt dhe të dhënat e ekipit mbrohen nga politikat RLS në nivel databaze.</p><div className="security-feature"><CheckCircle2 size={16} /><span>Autentikim me email</span></div><div className="security-feature"><CheckCircle2 size={16} /><span>Kontroll aksesi sipas rolit</span></div><div className="security-feature"><CheckCircle2 size={16} /><span>Fjalëkalimi nuk ruhet në NexaHR</span></div></div><div className="version-card"><span>VERSIONI</span><strong>NexaHR · 0.1.0</strong><small>Ndërtuar për ekipet që punojnë bashkë.</small></div></aside></div>
  </div>;
}

function EmptyInline({ icon: Icon, title, text }: { icon: typeof Activity; title: string; text: string }) {
  return <div className="empty-inline"><div className="empty-inline-icon"><Icon size={18} /></div><div><strong>{title}</strong><span>{text}</span></div></div>;
}

function EmptyState({ icon: Icon, title, text, action }: { icon: typeof Users; title: string; text: string; action?: ReactNode }) {
  return <div className="empty-state"><div className="empty-state-art"><span className="empty-orbit empty-orbit-a" /><span className="empty-orbit empty-orbit-b" /><span className="empty-state-icon"><Icon size={24} /></span><span className="empty-star">✦</span></div><h3>{title}</h3><p>{text}</p>{action}</div>;
}

function Toast({ toast, onClose }: { toast: NonNullable<ToastData>; onClose: () => void }) {
  const Icon = toast.kind === 'success' ? CheckCircle2 : toast.kind === 'error' ? CircleAlert : Sparkles;
  return <div className={`toast toast-${toast.kind}`} role="status"><Icon size={17} /><span>{toast.message}</span><button aria-label="Mbyll" onClick={onClose}><X size={15} /></button></div>;
}

function ModalFrame({ title, subtitle, onClose, children }: { title: string; subtitle: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-header"><div><span className="eyebrow">NEXAHR · HAPËSIRA JOTE</span><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div><button className="icon-button modal-close" aria-label="Mbyll" onClick={onClose}><X size={19} /></button></div>{children}</div></div>;
}

interface EmployeeDraft {
  first_name: string; last_name: string; work_email: string; job_title: string; department_id: string;
  employment_type: Employee['employment_type']; status: Employee['status']; location: string; phone: string; start_date: string; annual_leave_days: string;
}

function EmployeeModal({ employee, departments, onClose, onSave, saving }: { employee: Employee | null; departments: Department[]; onClose: () => void; onSave: (values: EmployeeDraft) => void; saving: boolean }) {
  const [values, setValues] = useState<EmployeeDraft>(() => employee ? {
    first_name: employee.first_name, last_name: employee.last_name, work_email: employee.work_email, job_title: employee.job_title,
    department_id: employee.department_id ?? '', employment_type: employee.employment_type, status: employee.status, location: employee.location,
    phone: employee.phone, start_date: employee.start_date, annual_leave_days: String(employee.annual_leave_days ?? 18),
  } : {
    first_name: '', last_name: '', work_email: '', job_title: '', department_id: '', employment_type: 'full-time', status: 'active', location: '', phone: '', start_date: localToday(), annual_leave_days: '18',
  });
  const set = (key: keyof EmployeeDraft, value: string) => setValues((current) => ({ ...current, [key]: value }));
  return <ModalFrame title={employee ? 'Përditëso profilin' : 'Shto një punonjës'} subtitle={employee ? 'Ndrysho informacionin e profilit të punës.' : 'Plotëso detajet bazë për ta shtuar në ekip.'} onClose={onClose}>
    <form className="modal-form" onSubmit={(event) => { event.preventDefault(); onSave(values); }}><div className="form-grid-two"><label className="field-label">Emri<input required value={values.first_name} onChange={(event) => set('first_name', event.target.value)} placeholder="Arta" /></label><label className="field-label">Mbiemri<input required value={values.last_name} onChange={(event) => set('last_name', event.target.value)} placeholder="Hoxha" /></label></div><label className="field-label">Emaili i punës<input required type="email" value={values.work_email} onChange={(event) => set('work_email', event.target.value)} placeholder="arta@kompania.com" /></label><label className="field-label">Pozicioni<input value={values.job_title} onChange={(event) => set('job_title', event.target.value)} placeholder="p.sh. Product designer" /></label><div className="form-grid-two"><label className="field-label">Departamenti<select value={values.department_id} onChange={(event) => set('department_id', event.target.value)}><option value="">Pa departament</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label><label className="field-label">Lloji i punës<select value={values.employment_type} onChange={(event) => set('employment_type', event.target.value)}><option value="full-time">Me kohë të plotë</option><option value="part-time">Me kohë të pjesshme</option><option value="contract">Kontratë</option><option value="intern">Praktikant</option></select></label></div><div className="form-grid-two"><label className="field-label">Data e fillimit<input type="date" required value={values.start_date} onChange={(event) => set('start_date', event.target.value)} /></label><label className="field-label">Vendndodhja<input value={values.location} onChange={(event) => set('location', event.target.value)} placeholder="Tiranë / Remote" /></label></div><label className="field-label">Ditë leje vjetore<input type="number" min="0" max="365" step="0.5" required value={values.annual_leave_days} onChange={(event) => set('annual_leave_days', event.target.value)} /><span className="field-help">Kuota vjetore që shfaqet në vetëshërbimin e punonjësit.</span></label>{employee && <label className="field-label">Statusi<select value={values.status} onChange={(event) => set('status', event.target.value)}><option value="active">Aktiv</option><option value="on-leave">Me leje</option><option value="terminated">Joaktiv</option></select></label>}<label className="field-label">Telefoni <span className="optional-label">Opsionale</span><input type="tel" value={values.phone} onChange={(event) => set('phone', event.target.value)} placeholder="+355 ..." /></label><div className="modal-footer"><button type="button" className="secondary-button" onClick={onClose}>Anulo</button><button className="primary-button" type="submit" disabled={saving}>{saving ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}{employee ? 'Ruaj ndryshimet' : 'Shto në ekip'}</button></div></form>
  </ModalFrame>;
}

interface DepartmentDraft { name: string; description: string; color: string }
function DepartmentModal({ department, onClose, onSave, saving }: { department: Department | null; onClose: () => void; onSave: (values: DepartmentDraft) => void; saving: boolean }) {
  const [values, setValues] = useState<DepartmentDraft>({ name: department?.name ?? '', description: department?.description ?? '', color: department?.color ?? '#c7f36b' });
  return <ModalFrame title={department ? 'Përditëso departamentin' : 'Krijo departament'} subtitle="Përcakto një grup të ri për ekipin tënd." onClose={onClose}><form className="modal-form" onSubmit={(event) => { event.preventDefault(); onSave(values); }}><label className="field-label">Emri<input required value={values.name} onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))} placeholder="p.sh. Dizajni" /></label><label className="field-label">Përshkrimi <span className="optional-label">Opsionale</span><textarea rows={3} value={values.description} onChange={(event) => setValues((current) => ({ ...current, description: event.target.value }))} placeholder="Me çfarë merret ky ekip?" /></label><label className="field-label">Ngjyra e departamentit<div className="color-picker-line"><input type="color" value={values.color} onChange={(event) => setValues((current) => ({ ...current, color: event.target.value }))} /><span>{values.color.toUpperCase()}</span></div></label><div className="modal-footer"><button type="button" className="secondary-button" onClick={onClose}>Anulo</button><button className="primary-button" type="submit" disabled={saving}>{saving ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}{department ? 'Ruaj ndryshimet' : 'Krijo departamentin'}</button></div></form></ModalFrame>;
}

interface LeaveDraft { category: LeaveCategory; start_date: string; end_date: string; reason: string }
function LeaveModal({ onClose, onSave, saving }: { onClose: () => void; onSave: (values: LeaveDraft) => void; saving: boolean }) {
  const [values, setValues] = useState<LeaveDraft>({ category: 'vacation', start_date: localToday(), end_date: localToday(), reason: '' });
  const update = (key: keyof LeaveDraft, value: string) => setValues((current) => ({ ...current, [key]: value }));
  return <ModalFrame title="Kërko leje" subtitle="Dërgo kërkesën tënde për shqyrtim." onClose={onClose}><form className="modal-form" onSubmit={(event) => { event.preventDefault(); onSave(values); }}><label className="field-label">Lloji i lejes<select value={values.category} onChange={(event) => update('category', event.target.value)}><option value="vacation">Pushime vjetore</option><option value="sick">Leje mjekësore</option><option value="personal">Leje personale</option><option value="parental">Leje prindërore</option><option value="other">Tjetër</option></select></label><div className="form-grid-two"><label className="field-label">Nga<input type="date" required value={values.start_date} onChange={(event) => update('start_date', event.target.value)} /></label><label className="field-label">Deri më<input type="date" required min={values.start_date} value={values.end_date} onChange={(event) => update('end_date', event.target.value)} /></label></div><label className="field-label">Arsyeja <span className="optional-label">Opsionale</span><textarea rows={4} value={values.reason} onChange={(event) => update('reason', event.target.value)} placeholder="Shto një shënim për menaxherin…" /></label><div className="form-hint"><ShieldCheck size={15} /> Kërkesa dërgohet te administratori për shqyrtim.</div><div className="modal-footer"><button type="button" className="secondary-button" onClick={onClose}>Anulo</button><button className="primary-button" type="submit" disabled={saving}>{saving ? <LoaderCircle size={16} className="spin" /> : <ArrowRight size={16} />}Dërgo kërkesën</button></div></form></ModalFrame>;
}

interface AnnouncementDraft { title: string; body: string }
function AnnouncementModal({ onClose, onSave, saving }: { onClose: () => void; onSave: (values: AnnouncementDraft) => void; saving: boolean }) {
  const [values, setValues] = useState<AnnouncementDraft>({ title: '', body: '' });
  return <ModalFrame title="Publiko njoftim" subtitle="Ndaj një lajm me të gjithë përdoruesit e hapësirës." onClose={onClose}><form className="modal-form" onSubmit={(event) => { event.preventDefault(); onSave(values); }}><label className="field-label">Titulli<input required maxLength={100} value={values.title} onChange={(event) => setValues((current) => ({ ...current, title: event.target.value }))} placeholder="p.sh. Mirë se erdhe në ekip" /></label><label className="field-label">Përmbajtja<textarea rows={5} value={values.body} onChange={(event) => setValues((current) => ({ ...current, body: event.target.value }))} placeholder="Shkruaj njoftimin këtu…" /></label><div className="form-hint"><Megaphone size={15} /> Njoftimi do të jetë i dukshëm për përdoruesit e autentikuar.</div><div className="modal-footer"><button type="button" className="secondary-button" onClick={onClose}>Anulo</button><button className="primary-button" type="submit" disabled={saving}>{saving ? <LoaderCircle size={16} className="spin" /> : <Megaphone size={16} />}Publiko njoftimin</button></div></form></ModalFrame>;
}

interface JobDraftForm extends JobDraft {}

function JobModal({ job, departments, onClose, onSave, saving }: { job: JobOpening | null; departments: Department[]; onClose: () => void; onSave: (values: JobDraftForm) => void; saving: boolean }) {
  const [values, setValues] = useState<JobDraftForm>(() => job ? {
    title: job.title, department_id: job.department_id ?? '', location: job.location,
    employment_type: job.employment_type, description: job.description, status: job.status,
  } : { title: '', department_id: '', location: 'Tiranë', employment_type: 'full-time', description: '', status: 'open' });
  const update = (key: keyof JobDraftForm, value: string) => setValues((current) => ({ ...current, [key]: value }));
  return <ModalFrame title={job ? 'Përditëso pozicionin' : 'Shto pozicion të ri'} subtitle="Përcakto rolin dhe detajet që do të përdoren gjatë rekrutimit." onClose={onClose}>
    <form className="modal-form" onSubmit={(event) => { event.preventDefault(); onSave(values); }}>
      <label className="field-label">Titulli i pozicionit<input required maxLength={120} value={values.title} onChange={(event) => update('title', event.target.value)} placeholder="p.sh. Inxhinier softueri" /></label>
      <div className="form-grid-two"><label className="field-label">Departamenti<select value={values.department_id} onChange={(event) => update('department_id', event.target.value)}><option value="">Pa departament</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label><label className="field-label">Lloji i punës<select value={values.employment_type} onChange={(event) => update('employment_type', event.target.value as JobDraftForm['employment_type'])}><option value="full-time">Me kohë të plotë</option><option value="part-time">Me kohë të pjesshme</option><option value="contract">Kontratë</option><option value="intern">Praktikë</option></select></label></div>
      <div className="form-grid-two"><label className="field-label">Vendndodhja<input maxLength={100} value={values.location} onChange={(event) => update('location', event.target.value)} placeholder="Tiranë / Remote" /></label><label className="field-label">Statusi<select value={values.status} onChange={(event) => update('status', event.target.value as JobDraftForm['status'])}><option value="open">E hapur</option><option value="closed">E mbyllur</option><option value="filled">Plotësuar</option></select></label></div>
      <label className="field-label">Përshkrimi <span className="optional-label">Opsionale</span><textarea rows={4} value={values.description} onChange={(event) => update('description', event.target.value)} placeholder="Përgjegjësitë, përvoja dhe kërkesat kryesore…" /></label>
      <div className="form-hint"><ShieldCheck size={15} /> Pozicioni dhe aplikimet shfaqen vetëm për përdoruesit e autorizuar.</div>
      <div className="modal-footer"><button type="button" className="secondary-button" onClick={onClose}>Anulo</button><button className="primary-button" type="submit" disabled={saving}>{saving ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}{job ? 'Ruaj ndryshimet' : 'Publiko pozicionin'}</button></div>
    </form>
  </ModalFrame>;
}

function EmployeeDocumentModal({ employees, onClose, onSave, saving }: { employees: Employee[]; onClose: () => void; onSave: (values: EmployeeDocumentDraft) => void; saving: boolean }) {
  const [employeeId, setEmployeeId] = useState(employees[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<EmployeeDocumentDraft['category']>('contract');
  const [expiryDate, setExpiryDate] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  return <ModalFrame title="Ngarko dokument" subtitle="Ruaj një kopje PDF në dosjen private të punonjësit." onClose={onClose}>
    <form className="modal-form" onSubmit={(event) => { event.preventDefault(); if (!file || !employeeId) { setError('Zgjidh punonjësin dhe dokumentin PDF.'); return; } setError(''); onSave({ employee_id: employeeId, title: title.trim() || file.name.replace(/\.pdf$/i, ''), category, expiry_date: expiryDate, file }); }}>
      <label className="field-label">Punonjësi<select required value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}>{employees.map((employee) => <option key={employee.id} value={employee.id}>{fullName(employee)} · {employee.employee_code || employee.work_email}</option>)}</select></label>
      <label className="field-label">Titulli<input maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="p.sh. Kontrata e punës" /></label>
      <div className="form-grid-two"><label className="field-label">Kategoria<select value={category} onChange={(event) => setCategory(event.target.value as EmployeeDocumentDraft['category'])}><option value="contract">Kontratë</option><option value="certificate">Certifikatë</option><option value="identity">Dokument identifikimi</option><option value="cv">CV</option><option value="other">Tjetër</option></select></label><label className="field-label">Data e skadencës <span className="optional-label">Opsionale</span><input type="date" value={expiryDate} onChange={(event) => setExpiryDate(event.target.value)} /></label></div>
      <label className="field-label">Skedari PDF<input type="file" accept="application/pdf,.pdf" required onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><span className="field-help">PDF deri në 5 MB. Skedari ruhet privatisht në Supabase Storage.</span></label>
      {error && <div className="form-alert form-alert-error"><CircleAlert size={15} />{error}</div>}
      <div className="modal-footer"><button type="button" className="secondary-button" onClick={onClose}>Anulo</button><button className="primary-button" type="submit" disabled={saving || !employees.length}>{saving ? <LoaderCircle size={16} className="spin" /> : <Upload size={16} />}Ruaj dokumentin</button></div>
    </form>
  </ModalFrame>;
}

function ApplicationModal({ jobs, onClose, onSave, saving }: { jobs: JobOpening[]; onClose: () => void; onSave: (values: ApplicationDraft) => void; saving: boolean }) {
  const [values, setValues] = useState<Omit<ApplicationDraft, 'file'>>({ job_id: jobs[0]?.id ?? '', candidate_name: '', candidate_email: '', candidate_phone: '', notes: '' });
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const update = (key: keyof typeof values, value: string) => setValues((current) => ({ ...current, [key]: value }));
  return <ModalFrame title="Shto aplikim" subtitle="Regjistro kandidatin, pozicionin dhe CV-në në procesin e rekrutimit." onClose={onClose}>
    <form className="modal-form" onSubmit={(event) => { event.preventDefault(); if (!file || !values.job_id) { setError('Zgjidh një pozicion të hapur dhe ngarko CV-në.'); return; } setError(''); onSave({ ...values, file }); }}>
      <label className="field-label">Pozicioni<select required value={values.job_id} onChange={(event) => update('job_id', event.target.value)}>{jobs.map((job) => <option key={job.id} value={job.id}>{job.title}</option>)}</select></label>
      <div className="form-grid-two"><label className="field-label">Emri i kandidatit<input required maxLength={140} value={values.candidate_name} onChange={(event) => update('candidate_name', event.target.value)} placeholder="Emri dhe mbiemri" /></label><label className="field-label">Emaili<input required type="email" maxLength={254} value={values.candidate_email} onChange={(event) => update('candidate_email', event.target.value)} placeholder="kandidati@email.com" /></label></div>
      <label className="field-label">Telefoni <span className="optional-label">Opsionale</span><input type="tel" maxLength={40} value={values.candidate_phone} onChange={(event) => update('candidate_phone', event.target.value)} placeholder="+355 …" /></label>
      <label className="field-label">Shënime <span className="optional-label">Opsionale</span><textarea rows={3} value={values.notes} onChange={(event) => update('notes', event.target.value)} placeholder="Përvoja, referenca ose shënime të intervistës…" /></label>
      <label className="field-label">CV e kandidatit (PDF)<input type="file" accept="application/pdf,.pdf" required onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><span className="field-help">PDF deri në 5 MB. CV-ja është e dukshme vetëm për HR.</span></label>
      {error && <div className="form-alert form-alert-error"><CircleAlert size={15} />{error}</div>}
      <div className="modal-footer"><button type="button" className="secondary-button" onClick={onClose}>Anulo</button><button className="primary-button" type="submit" disabled={saving || !jobs.length}>{saving ? <LoaderCircle size={16} className="spin" /> : <FileText size={16} />}Ruaj aplikimin</button></div>
    </form>
  </ModalFrame>;
}

function PayslipModal({ employees, onClose, onSave, saving }: { employees: Employee[]; onClose: () => void; onSave: (values: PayslipDraft) => void; saving: boolean }) {
  const today = localToday();
  const [values, setValues] = useState<PayslipDraft>({ employee_id: employees[0]?.id ?? '', period_month: String(Number(today.slice(5, 7))), period_year: today.slice(0, 4), gross_amount: '', deductions_amount: '' });
  const update = (key: keyof PayslipDraft, value: string) => setValues((current) => ({ ...current, [key]: value }));
  const net = Math.max(0, Number(values.gross_amount || 0) - Number(values.deductions_amount || 0));
  return <ModalFrame title="Krijo fletëpagë" subtitle="Regjistro shumat e miratuara për punonjësin dhe periudhën." onClose={onClose}>
    <form className="modal-form" onSubmit={(event) => { event.preventDefault(); onSave(values); }}>
      <label className="field-label">Punonjësi<select required value={values.employee_id} onChange={(event) => update('employee_id', event.target.value)}>{employees.filter((employee) => employee.status !== 'terminated').map((employee) => <option key={employee.id} value={employee.id}>{fullName(employee)} · {employee.work_email}</option>)}</select></label>
      <div className="form-grid-two"><label className="field-label">Muaji<select value={values.period_month} onChange={(event) => update('period_month', event.target.value)}>{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{new Intl.DateTimeFormat('sq-AL', { month: 'long' }).format(new Date(2026, index, 1))}</option>)}</select></label><label className="field-label">Viti<input type="number" min="2000" max="2200" required value={values.period_year} onChange={(event) => update('period_year', event.target.value)} /></label></div>
      <div className="form-grid-two"><label className="field-label">Paga bruto · ALL<input type="number" min="0" step="1" required value={values.gross_amount} onChange={(event) => update('gross_amount', event.target.value)} placeholder="140000" /></label><label className="field-label">Zbritjet · ALL<input type="number" min="0" step="1" required value={values.deductions_amount} onChange={(event) => update('deductions_amount', event.target.value)} placeholder="28000" /></label></div>
      <div className="payslip-preview"><span>Neto për pagesë</span><strong>{money(net)}</strong><small>Bruto − zbritjet</small></div>
      <div className="form-hint"><ShieldCheck size={15} /> Nëse ekziston një fletëpaga për të njëjtin punonjës dhe muaj, ajo përditësohet.</div>
      <div className="modal-footer"><button type="button" className="secondary-button" onClick={onClose}>Anulo</button><button className="primary-button" type="submit" disabled={saving || !employees.length}>{saving ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}Ruaj fletëpagën</button></div>
    </form>
  </ModalFrame>;
}

export default App;
