/* -------------------------------------------------------------------------- */
/*                     Shapes returned by the API to the UI                     */
/* -------------------------------------------------------------------------- */

export type StaffResult = {
  type: "staff";
  id: number;
  name: string;
  code: string;
  department: string | null;
  checked_in: boolean;
  guest_count: number;
  child_count: number;
  guest_limit: number;
};

export type PersonKind = "guest" | "child";

export type GuestResult = {
  type: "guest";
  kind: PersonKind;
  age: number | null;
  id: number;
  name: string;
  code: string;
  checked_in: boolean;
  staff_id: number;
  host_name: string;
  host_code: string;
  host_department: string | null;
};

export type SearchResult = StaffResult | GuestResult;

export type Guest = {
  id: number;
  kind: PersonKind;
  age: number | null;
  code: string;
  name: string;
  phone: string | null;
  status: "active" | "removed";
  checked_in: boolean;
  checked_in_at: string | null;
  checked_in_by: string | null;
  created_by: string | null;
  created_at: string;
  /** Only included for the staff member's own portal and admins. */
  access_token?: string;
};

export type StaffDetail = {
  staff: {
    id: number;
    name: string;
    code: string;
    department: string | null;
    guest_limit: number;
    guest_counter: number;
    checked_in: boolean;
    checked_in_at: string | null;
    checked_in_by: string | null;
  };
  guests: Guest[];
  locked: boolean;
};

export type Stats = {
  staff_total: number;
  staff_in: number;
  guests_total: number;
  guests_in: number;
  children_total: number;
  children_in: number;
};

export type AuditEntry = {
  id: number;
  action: string;
  target_code: string | null;
  operator: string;
  note: string | null;
  created_at: string;
};

export type AdminStaffRow = {
  id: number;
  name: string;
  code: string;
  department: string | null;
  guest_limit: number;
  guest_count: number;
  child_count: number;
  checked_in: boolean;
  access_token: string;
};

export type Settings = { default_guest_limit: number; guest_changes_locked: boolean };
