export type UserRole = 'admin' | 'hr' | 'manager' | 'employee';
export type EmployeeStatus = 'active' | 'on-leave' | 'terminated';
export type LeaveCategory = 'vacation' | 'sick' | 'personal' | 'parental' | 'other';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';
export type JobStatus = 'open' | 'closed' | 'filled';
export type ApplicationStatus = 'new' | 'review' | 'interview' | 'hired' | 'rejected';
export type DocumentCategory = 'contract' | 'certificate' | 'identity' | 'other' | 'cv' | 'payslip';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  created_at?: string;
}

export interface Department {
  id: string;
  name: string;
  description: string;
  color: string;
  created_at: string;
}

export interface Employee {
  id: string;
  user_id: string | null;
  employee_code: string | null;
  first_name: string;
  last_name: string;
  work_email: string;
  job_title: string;
  department_id: string | null;
  manager_id: string | null;
  employment_type: 'full-time' | 'part-time' | 'contract' | 'intern';
  status: EmployeeStatus;
  location: string;
  phone: string;
  start_date: string;
  annual_leave_days?: number;
  created_at: string;
}

export interface LeaveRequest {
  id: string;
  employee_id: string;
  category: LeaveCategory;
  start_date: string;
  end_date: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface AttendanceEntry {
  id: string;
  employee_id: string;
  work_date: string;
  check_in: string;
  check_out: string | null;
  note: string;
  created_at: string;
}

export interface EmployeeDocument {
  id: string;
  employee_id: string;
  title: string;
  category: DocumentCategory;
  file_name: string;
  storage_path: string;
  expiry_date: string | null;
  uploaded_by: string | null;
  created_at: string;
}

export interface JobOpening {
  id: string;
  title: string;
  department_id: string | null;
  location: string;
  employment_type: Employee['employment_type'];
  description: string;
  status: JobStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface JobApplication {
  id: string;
  job_id: string;
  candidate_name: string;
  candidate_email: string;
  candidate_phone: string;
  notes: string;
  status: ApplicationStatus;
  applied_at: string;
  created_at: string;
  updated_at: string;
  resume_path: string | null;
  resume_name: string | null;
  hired_employee_id: string | null;
}

export interface Payslip {
  id: string;
  employee_id: string;
  period_month: number;
  period_year: number;
  gross_amount: number;
  deductions_amount: number;
  net_amount: number;
  currency: string;
  created_by: string | null;
  created_at: string;
}

export interface JobDraft {
  title: string;
  department_id: string;
  location: string;
  employment_type: JobOpening['employment_type'];
  description: string;
  status: JobStatus;
}

export interface EmployeeDocumentDraft {
  employee_id: string;
  title: string;
  category: DocumentCategory;
  expiry_date: string;
  file: File;
}

export interface ApplicationDraft {
  job_id: string;
  candidate_name: string;
  candidate_email: string;
  candidate_phone: string;
  notes: string;
  file: File;
}

export interface PayslipDraft {
  employee_id: string;
  period_month: string;
  period_year: string;
  gross_amount: string;
  deductions_amount: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  created_by: string | null;
  created_at: string;
}

export interface WorkspaceSettings {
  id: boolean;
  company_name: string;
  timezone: string;
}
