/**
 * Multi-Tenant SaaS Data Models for HousingPilot
 * Designed for Supabase PostgreSQL + Row-Level Security (RLS) migration.
 * Every society-owned entity includes societyId, createdAt, and updatedAt.
 */

export type UserRole =
  | 'Platform Super Admin'
  | 'Society Admin'
  | 'Committee Member'
  | 'Facility Manager'
  | 'Security Supervisor'
  | 'Security Guard'
  | 'Accountant'
  | 'Resident / Flat Owner'
  | 'Tenant'
  | 'Vendor';

export type NavSectionId =
  | 'dashboard'
  | 'society'
  | 'plans-pricing'
  | 'blocks-flats'
  | 'residents'
  | 'daily-help'
  | 'deliveries-passes'
  | 'vehicles-parking'
  | 'community-hub'
  | 'complaints'
  | 'vendors'
  | 'assets'
  | 'amc'
  | 'preventive-maintenance'
  | 'security'
  | 'visitors'
  | 'billing'
  | 'financials'
  | 'facilities'
  | 'announcements'
  | 'meetings'
  | 'ai-assistant'
  | 'reports'
  | 'users'
  | 'platform-integrations'
  | 'mobile-app'
  | 'settings';

export type MembershipStatus = 'Active' | 'Invited' | 'Suspended';

export interface TenantScopedRecord {
  id: string;
  societyId: string;
  createdAt: string;
  updatedAt: string;
}

export type SaasBillingCycle = 'Monthly' | 'Yearly';

export interface Society {
  id: string;
  name: string;
  registrationNumber: string;
  address: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  numberOfBlocks: number;
  totalFlats: number;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  emergencyHelpline: string;
  billingCycleDay: number;
  defaultLateFeePercent: number;
  planTier: 'Basic' | 'Professional' | 'Enterprise' | 'Enterprise Plus' | 'Growth' | 'Standard' | 'Smart Gate' | 'Complete ERP';
  billingCycle?: SaasBillingCycle;
  sizeTierLabel?: string;
  ratePerFlatMonthlyInr?: number;
  myGateBenchmarkPerFlatInr?: number;
  monthlySubscriptionInr?: number;
  yearlySubscriptionInr?: number;
  subscriptionStatus?: 'Active' | 'Trial' | 'Past Due' | 'Suspended';
  nextRenewalDate?: string;
  primaryAdminEmail?: string;
  primaryAdminName?: string;
  primaryAdminPhone?: string;
  primaryAdminUsername?: string;
  lastJoinedInviteId?: string;
  status: 'Active' | 'Onboarding' | 'Suspended';
  memberUids?: string[];
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PendingInvite {
  id: string;
  societyId: string;
  societyName: string;
  name?: string;
  username?: string;
  email: string;
  phone?: string;
  role: UserRole;
  flatNumber?: string;
  designation?: string;
  inviteUrl?: string;
  invitedByUid: string;
  status: 'Pending' | 'Accepted' | 'Revoked';
  acceptedByUid?: string;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InviteDispatchResult {
  ok: boolean;
  inviteUrl: string;
  emailStatus: 'sent' | 'not_configured' | 'failed';
  emailMessage: string;
  smsStatus: 'sent' | 'not_configured' | 'failed';
  smsMessage: string;
  recipientEmail: string;
  recipientPhone: string;
  societyName: string;
  role: UserRole;
  username?: string;
}

export interface DemoUser {
  id: string;
  societyId: string; // 'ALL' for Platform Super Admin
  name: string;
  username?: string;
  email: string;
  phone: string;
  role: UserRole;
  membershipStatus: MembershipStatus;
  flatNumber?: string;
  vendorId?: string;
  designation: string;
  lastActive: string;
  createdAt: string;
  updatedAt: string;
}

export interface OccupancyHistoryEntry {
  id: string;
  occupantName: string;
  occupantType: 'Owner' | 'Tenant';
  startDate: string;
  endDate?: string;
  notes?: string;
}

export type FlatOccupancyStatus = 'Owner Occupied' | 'Tenant Occupied' | 'Vacant';

export interface Block extends TenantScopedRecord {
  name: string; // e.g., "Block A - Gulmohar"
  code: string; // e.g., "A"
  floors: number;
  flatsPerFloor: number;
  liftCount: number;
  supervisorName: string;
}

export interface Flat extends TenantScopedRecord {
  blockId: string;
  blockCode: string;
  floor: number;
  flatNumber: string; // e.g., "A-101"
  configuration: '2 BHK' | '3 BHK' | '4 BHK' | 'Penthouse';
  areaSqFt: number;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  occupancyStatus: FlatOccupancyStatus;
  currentTenantName?: string;
  parkingSlot: string;
  intercomExt: string;
  occupancyHistory: OccupancyHistoryEntry[];
}

export interface VehicleInfo {
  type: '4-Wheeler' | '2-Wheeler' | 'EV';
  registrationNumber: string;
  model: string;
  parkingSlot: string;
}

export interface Resident extends TenantScopedRecord {
  flatId: string;
  flatNumber: string;
  blockCode: string;
  name: string;
  status: 'Owner' | 'Tenant';
  phone: string;
  email: string;
  familyMembers: number;
  familyNames: string[];
  emergencyContactName: string;
  emergencyContactPhone: string;
  vehicles: VehicleInfo[];
  occupancyStartDate: string;
  moveOutDate?: string;
  isActive: boolean;
}

export type ComplaintCategory =
  | 'Electrical'
  | 'Plumbing'
  | 'Lift'
  | 'CCTV'
  | 'Security'
  | 'Housekeeping'
  | 'Pest Control'
  | 'Civil Maintenance'
  | 'Parking'
  | 'Other';

export type ComplaintPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type ComplaintStatus =
  | 'New'
  | 'Assigned'
  | 'In Progress'
  | 'On Hold'
  | 'Resolved'
  | 'Closed';

export interface ComplaintComment {
  id: string;
  authorName: string;
  authorRole: UserRole;
  message: string;
  timestamp: string;
}

export interface ComplaintHistoryItem {
  id: string;
  action: string;
  performedBy: string;
  timestamp: string;
}

export interface Complaint extends TenantScopedRecord {
  complaintCode: string; // e.g., "CMP-2026-001"
  flatNumber: string;
  residentName: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  title: string;
  description: string;
  attachmentName?: string;
  assignedStaff: string;
  assignedVendorId?: string;
  assignedVendorName?: string;
  dueDate: string;
  status: ComplaintStatus;
  resolutionRemarks?: string;
  comments: ComplaintComment[];
  history: ComplaintHistoryItem[];
}

export type VendorCategory =
  | 'Lift Maintenance'
  | 'CCTV AMC'
  | 'Security Agency'
  | 'Pest Control'
  | 'Housekeeping'
  | 'Electrical'
  | 'Plumbing'
  | 'Fire Safety'
  | 'Civil Maintenance';

export interface Vendor extends TenantScopedRecord {
  vendorCode: string;
  name: string;
  category: VendorCategory;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  gstNumber: string;
  contractStartDate: string;
  contractEndDate: string;
  contractValue: number;
  status: 'Active' | 'Expiring Soon' | 'Inactive';
  slaRating: number; // out of 5
  tasksCompleted: number;
  tasksTotal: number;
}

export interface WorkOrder extends TenantScopedRecord {
  workOrderCode: string;
  vendorId: string;
  vendorName: string;
  title: string;
  category: VendorCategory;
  location: string;
  priority: ComplaintPriority;
  scheduledDate: string;
  estimatedCost: number;
  status: 'Pending' | 'In Progress' | 'Completed' | 'Verified';
  linkedComplaintCode?: string;
}

export type AssetCategory =
  | 'Lift'
  | 'CCTV Camera'
  | 'NVR'
  | 'Generator'
  | 'Water Pump'
  | 'Fire Extinguisher'
  | 'Fire Alarm'
  | 'Electrical Panel'
  | 'STP'
  | 'Water Treatment Plant';

export type AssetStatus =
  | 'Operational'
  | 'Under Maintenance'
  | 'Needs Inspection'
  | 'Out of Service';

export interface AssetMaintenanceLog {
  id: string;
  date: string;
  type: 'Preventive' | 'Breakdown' | 'Inspection';
  performedBy: string;
  summary: string;
  cost: number;
}

export interface Asset extends TenantScopedRecord {
  assetCode: string;
  name: string;
  category: AssetCategory;
  blockCode: string;
  location: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  installationDate: string;
  warrantyExpiry: string;
  amcVendorId?: string;
  amcVendorName?: string;
  amcExpiry?: string;
  status: AssetStatus;
  documents: string[];
  maintenanceHistory: AssetMaintenanceLog[];
}

export interface AmcContract extends TenantScopedRecord {
  contractCode: string;
  vendorId: string;
  vendorName: string;
  serviceCategory: VendorCategory;
  coveredAssetsCount: number;
  coverageScope: string;
  startDate: string;
  endDate: string;
  annualValue: number;
  paymentFrequency: 'Monthly' | 'Quarterly' | 'Semi-Annual' | 'Annual';
  slaResponseHours: number;
  status: 'Active' | 'Expiring Soon' | 'Expired' | 'Renewed';
}

export type MaintenanceFrequency = 'Weekly' | 'Monthly' | 'Quarterly' | 'Annual';

export interface ChecklistItem {
  id: string;
  task: string;
  completed: boolean;
  remarks?: string;
}

export interface PreventiveMaintenance extends TenantScopedRecord {
  scheduleCode: string;
  title: string;
  assetCategory: string;
  assetName: string;
  blockScope: string;
  frequency: MaintenanceFrequency;
  vendorId: string;
  vendorName: string;
  nextDueDate: string;
  lastCompletedDate?: string;
  status: 'Scheduled' | 'In Progress' | 'Completed' | 'Overdue';
  checklist: ChecklistItem[];
  evidenceNote?: string;
  visitsLogged: number;
}

export interface SecurityGuard extends TenantScopedRecord {
  employeeCode: string;
  name: string;
  agencyName: string;
  phone: string;
  shift: 'Morning (06:00–14:00)' | 'Evening (14:00–22:00)' | 'Night (22:00–06:00)';
  assignedPost: string;
  attendanceStatus: 'On Duty' | 'Off Duty' | 'Leave';
  checkedInAt?: string;
  supervisorName: string;
}

export interface SecurityIncident extends TenantScopedRecord {
  incidentCode: string;
  reportedAt: string;
  location: string;
  severity: 'Low' | 'Medium' | 'High';
  summary: string;
  reportedBy: string;
  actionTaken: string;
  status: 'Open' | 'Investigating' | 'Resolved';
}

export interface ShiftHandover extends TenantScopedRecord {
  date: string;
  fromShift: string;
  toShift: string;
  handedOverBy: string;
  receivedBy: string;
  keysVerified: boolean;
  walkieTalkiesCount: number;
  notes: string;
}

export interface PatrolCheckpoint extends TenantScopedRecord {
  checkpointName: string;
  zone: string;
  scheduledTime: string;
  checked: boolean;
  checkedBy?: string;
  checkedAt?: string;
}

export type VisitorCategory =
  | 'Guest'
  | 'Delivery'
  | 'Service Provider'
  | 'Cab'
  | 'Contractor';

export interface VisitorRecord extends TenantScopedRecord {
  passCode: string;
  visitorName: string;
  phone: string;
  visitingFlat: string;
  category: VisitorCategory;
  vehicleNumber?: string;
  entryTime?: string;
  exitTime?: string;
  residentApproval: 'Approved' | 'Pending' | 'Pre-Approved' | 'Denied';
  guardName: string;
  gateName: string;
  purpose: string;
  status: 'Expected' | 'Inside' | 'Exited';
}

export interface ChargeHead {
  label: string;
  amount: number;
}

export interface MaintenanceInvoice extends TenantScopedRecord {
  invoiceNumber: string;
  flatNumber: string;
  residentName: string;
  billingMonth: string; // e.g., "November 2026"
  chargeHeads: ChargeHead[];
  additionalCharges: number;
  lateFee: number;
  totalAmount: number;
  amountPaid: number;
  dueDate: string;
  paidDate?: string;
  paymentMode?:
    | 'Razorpay Online'
    | 'NEFT / IMPS'
    | 'UPI'
    | 'Cheque'
    | 'Cash'
    | 'NEFT / IMPS (Demo)'
    | 'UPI (Demo)'
    | 'Cheque (Demo)'
    | 'Cash (Demo)';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  receiptNumber?: string;
  status: 'Paid' | 'Pending' | 'Overdue' | 'Partial';
}

export interface FinancialTransaction extends TenantScopedRecord {
  voucherNumber: string;
  date: string;
  type: 'Income' | 'Expense';
  category: string;
  description: string;
  partyName: string;
  accountName: 'HDFC Operating A/C' | 'SBI Sinking Fund FD' | 'Society Petty Cash';
  amount: number;
  financialYear: 'FY 2025-26' | 'FY 2026-27';
  referenceNote: string;
  approvedBy: string;
}

export interface BudgetLine extends TenantScopedRecord {
  financialYear: 'FY 2025-26' | 'FY 2026-27';
  head: string;
  allocatedAnnual: number;
  spentToDate: number;
}

export type FacilityType =
  | 'Community Hall'
  | 'Clubhouse Lounge'
  | 'Swimming Pool'
  | 'Badminton & Tennis Court'
  | 'Terrace Garden Lawn';

export interface FacilityBooking extends TenantScopedRecord {
  bookingCode: string;
  facility: FacilityType;
  flatNumber: string;
  residentName: string;
  date: string; // YYYY-MM-DD
  timeSlot: string; // e.g., "10:00 AM - 02:00 PM"
  guestsCount: number;
  purpose: string;
  charges: number;
  status: 'Approved' | 'Pending' | 'Rejected' | 'Cancelled';
}

export interface Announcement extends TenantScopedRecord {
  title: string;
  category: 'General' | 'Maintenance' | 'Financial' | 'Security' | 'Event';
  priority: 'Normal' | 'Important' | 'Urgent';
  audience: 'All Residents' | 'Owners Only' | 'Tenants Only' | 'Committee & Staff';
  content: string;
  publishedBy: string;
  publishedDate: string;
  pinned: boolean;
}

export interface MeetingActionItem {
  id: string;
  task: string;
  owner: string;
  dueDate: string;
  completed: boolean;
}

export interface SocietyMeeting extends TenantScopedRecord {
  meetingCode: string;
  title: string;
  meetingType: 'AGM' | 'Managing Committee' | 'Special General Body' | 'Facility Review';
  date: string;
  time: string;
  venue: string;
  chairperson: string;
  attendees: string[];
  agenda: string[];
  minutesSummary: string;
  resolutions: string[];
  actionItems: MeetingActionItem[];
  status: 'Scheduled' | 'Completed';
}

export interface ActivityLogEntry extends TenantScopedRecord {
  module: string;
  summary: string;
  actor: string;
  timestamp: string;
}

export interface HousingPilotState {
  societies: Society[];
  activeSocietyId: string;
  activeUserId: string;
  users: DemoUser[];
  blocks: Block[];
  flats: Flat[];
  residents: Resident[];
  complaints: Complaint[];
  vendors: Vendor[];
  workOrders: WorkOrder[];
  assets: Asset[];
  amcs: AmcContract[];
  preventiveMaintenances: PreventiveMaintenance[];
  guards: SecurityGuard[];
  incidents: SecurityIncident[];
  handovers: ShiftHandover[];
  patrolCheckpoints: PatrolCheckpoint[];
  visitors: VisitorRecord[];
  invoices: MaintenanceInvoice[];
  transactions: FinancialTransaction[];
  budgets: BudgetLine[];
  bookings: FacilityBooking[];
  announcements: Announcement[];
  meetings: SocietyMeeting[];
  activities: ActivityLogEntry[];
  documents?: SocietyDocumentRecord[];
  dailyHelp?: DailyHelpStaff[];
  parcelsAndPasses?: ParcelOrGatePass[];
  vehicles?: SocietyVehicle[];
  communityPosts?: CommunityPost[];
  sosAlerts?: SosAlert[];
}

export type DailyHelpCategory =
  | 'Maid'
  | 'Cook'
  | 'Driver'
  | 'Nanny / Babysitter'
  | 'Car Cleaner'
  | 'Milkman'
  | 'Newspaper'
  | 'Gardener'
  | 'Ironing / Laundry'
  | 'Tuition Teacher';

export interface DailyHelpStaff extends TenantScopedRecord {
  passCode: string;
  name: string;
  category: DailyHelpCategory;
  phone: string;
  assignedFlats: string[];
  idProofType: 'Aadhaar' | 'Voter ID' | 'Driving License' | 'Police Clearance';
  policeVerified: boolean;
  rating: number;
  ratingCount: number;
  insideStatus: 'Inside' | 'Outside';
  lastEntryTime?: string;
  lastExitTime?: string;
  attendanceDaysThisMonth: number;
  monthlySalaryNote?: string;
  status: 'Active' | 'Blocked';
}

export type GatePassKind =
  | 'Leave at Gate'
  | 'Parcel Desk'
  | 'Material Gate Pass'
  | 'Child Exit Approval';

export interface ParcelOrGatePass extends TenantScopedRecord {
  passType: GatePassKind;
  passCode: string;
  flatNumber: string;
  residentName: string;
  partnerOrPerson: string;
  itemSummary: string;
  gateName: string;
  rackSlot?: string;
  validDate: string;
  status:
    | 'Pre-Approved'
    | 'At Gate'
    | 'Pending Parent Approval'
    | 'Approved'
    | 'Collected'
    | 'Completed'
    | 'Rejected';
  handledBy?: string;
}

export interface SocietyVehicle extends TenantScopedRecord {
  registrationNumber: string;
  vehicleType: '4-Wheeler' | '2-Wheeler' | 'EV 4-Wheeler' | 'EV 2-Wheeler';
  makeModel: string;
  color: string;
  flatNumber: string;
  ownerName: string;
  parkingSlot: string;
  rfidTagCode: string;
  evChargingEnabled: boolean;
  stickerStatus: 'Issued' | 'Pending' | 'Revoked';
  wrongParkingAlertsCount: number;
  lastAlertNote?: string;
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface CommunityReply {
  id: string;
  authorName: string;
  flatNumber?: string;
  message: string;
  timestamp: string;
}

export interface CommunityPost extends TenantScopedRecord {
  postType: 'Poll' | 'Discussion' | 'Classified';
  title: string;
  body: string;
  category: string;
  authorUid: string;
  authorName: string;
  flatNumber?: string;
  priceInr?: number;
  classifiedKind?: 'For Sale' | 'For Rent' | 'Carpool' | 'Lost & Found';
  pollOptions?: PollOption[];
  votedUids?: string[];
  replies?: CommunityReply[];
  likesCount: number;
  status: 'Open' | 'Closed' | 'Sold';
  closesAt?: string;
}

export interface SosAlert extends TenantScopedRecord {
  alertType: 'Medical Emergency' | 'Fire Alert' | 'Lift Stuck' | 'Security Threat';
  flatNumber: string;
  triggeredByUid: string;
  triggeredByName: string;
  locationNote: string;
  status: 'Active' | 'Acknowledged' | 'Resolved';
  acknowledgedBy?: string;
  resolvedAt?: string;
}

export interface SocietyDocumentRecord extends TenantScopedRecord {
  category:
    | 'society-docs'
    | 'resident-docs'
    | 'tenant-agreements'
    | 'vendor-docs'
    | 'amc-contracts'
    | 'asset-images'
    | 'complaint-attachments'
    | 'visitor-images'
    | 'invoices'
    | 'payment-receipts'
    | 'notices';
  entityId: string;
  fileName: string;
  originalName: string;
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
  uploadedByUid: string;
  uploadedByName: string;
}

export interface SocietyInvitation extends TenantScopedRecord {
  name?: string;
  username?: string;
  email: string;
  phone?: string;
  role: UserRole;
  flatNumber?: string;
  designation?: string;
  inviteUrl?: string;
  invitedByUid: string;
  status: 'Pending' | 'Accepted' | 'Revoked' | 'Expired';
  expiresAt?: string;
}
