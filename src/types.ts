export type Role = 'super_admin' | 'sales_executive'

export interface User {
  id: number
  employee_id: string
  company_id?: number | null // a super admin with a company manages only that company
  name: string
  mobile: string
  email: string | null
  role: Role
  branch: string
  designation: string | null
  permissions?: string[]
  status: 'active' | 'inactive'
  is_temp_password: boolean
  temp_password?: string | null
  created_at: string
  updated_at: string
}

export const STATUSES = ['new', 'contacted', 'follow-up', 'interested', 'purchased', 'closed'] as const
/** Display label for a status value: "follow-up" -> "Follow-up". The purchased status is shown as "Confirmed" (a confirmed sale). */
export const statusLabel = (s: string) => (s === 'purchased' ? 'Confirmed' : s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

export type CustomerStatus = (typeof STATUSES)[number]

export interface CustomerTimeline {
  id: number
  customer_id: number
  action: string
  remarks: string | null
  created_by: number
  created_at: string
  creator?: User
}

export type FollowupState = 'upcoming' | 'due_today' | 'overdue' | 'done' | 'rescheduled' | 'cancelled'

export interface Followup {
  id: number
  customer_id: number
  scheduled_for: string
  status: 'pending' | 'done' | 'rescheduled' | 'cancelled'
  state: FollowupState
  days_overdue: number
  days_late: number
  remarks: string | null
  outcome: string | null
  resolved_at: string | null
  resolver?: User
  created_at: string
  customer?: {
    id: number
    name: string
    mobile: string
    interested_product: string | null
    status: string
    executive_id: number
    executive: { id: number; name: string; branch: string } | null
  }
}

export interface Customer {
  id: number
  executive_id: number
  name: string
  mobile: string
  email: string | null
  city: string | null
  company: string | null
  lead_source: string | null
  interested_product: string | null
  device_brand: string | null
  device_model: string | null
  customer_query: string | null
  status: CustomerStatus
  /** record created by a direct sale: a customer, but never a lead */
  is_direct?: boolean
  /** order figures, sent with customer lists */
  orders_count?: number
  orders_total?: number
  direct_orders_count?: number
  direct_orders_total?: number
  first_order_type?: 'lead' | 'direct' | null
  followup_date: string | null
  notes: string | null
  created_at: string
  updated_at: string
  executive?: User
  timelines?: CustomerTimeline[]
  followups?: Followup[]
}

/** How the customer first came: a direct sale (even if they enquired later), or a lead. */
export const cameFromDirect = (c: Customer) => !!c.is_direct || c.first_order_type === 'direct'

export interface DashboardStats {
  total_customers: number
  total_executives?: number
  added_today: number
  added_this_month: number
  pending_followups?: number
  recent_customers: Customer[]
  upcoming_followups?: Customer[]
}

export type OptionType = 'lead_source' | 'designation' | 'card_provider' | 'upi_provider' | 'finance_provider' | 'order_offer'

export interface LeadOption {
  id: number
  type: OptionType
  label: string
  is_active: boolean
  sort_order: number
}

export interface PermissionDef {
  key: string
  label: string
}

export interface BulkAddResult {
  created: number
  duplicates: { row: number; mobile: string }[]
  failed: { row: number; mobile: string | null; error: string }[]
}
