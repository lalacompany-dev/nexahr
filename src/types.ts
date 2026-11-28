export type UserRole = 'admin' | 'hr' | 'manager' | 'employee';
export type EmployeeStatus = 'active' | 'on-leave' | 'terminated';
export type LeaveCategory = 'vacation' | 'sick' | 'personal' | 'parental' | 'other';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';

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
