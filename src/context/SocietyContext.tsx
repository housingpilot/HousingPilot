import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signOut,
  testFirestoreConnection,
} from '../lib/firebase';
import { apiRequest, uploadPrivateSocietyDocument } from '../lib/apiClient';
import { isOwnerSuperAdminEmail } from '../lib/authGateFlow';
import { generateId } from '../lib/formatters';
import { getDefaultSectionForRole, getRoleCapabilities, getVisibleNavItems, RoleCapabilities } from '../lib/rbac';
import {
  ActivityLogEntry,
  AmcContract,
  Announcement,
  Asset,
  Block,
  CommunityPost,
  Complaint,
  ComplaintStatus,
  DailyHelpStaff,
  DemoUser,
  FacilityBooking,
  FinancialTransaction,
  Flat,
  InviteDispatchResult,
  MaintenanceInvoice,
  NavSectionId,
  ParcelOrGatePass,
  PendingInvite,
  PreventiveMaintenance,
  Resident,
  SecurityGuard,
  SecurityIncident,
  ShiftHandover,
  Society,
  SocietyDocumentRecord,
  SocietyInvitation,
  SocietyMeeting,
  HousingPilotState,
  SocietyVehicle,
  SosAlert,
  UserRole,
  Vendor,
  VisitorRecord,
  WorkOrder,
} from '../types/models';

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) cleaned[k] = v;
  }
  return cleaned as T;
}

const CANONICAL_APP_ORIGIN = 'https://housingpilot.ai.studio';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message?: string;
}

export interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

const EMPTY_SOCIETY_PLACEHOLDER: Society = {
  id: '',
  name: 'No Society Configured',
  registrationNumber: '',
  address: '',
  city: '',
  state: '',
  country: 'India',
  postalCode: '',
  numberOfBlocks: 0,
  totalFlats: 0,
  contactPerson: '',
  contactEmail: '',
  contactPhone: '',
  emergencyHelpline: '',
  billingCycleDay: 1,
  defaultLateFeePercent: 1.5,
  planTier: 'Basic',
  status: 'Onboarding',
  memberUids: [],
  createdAt: '',
  updatedAt: '',
};

function createBlankState(): HousingPilotState {
  return {
    societies: [],
    activeSocietyId: '',
    activeUserId: '',
    users: [],
    blocks: [],
    flats: [],
    residents: [],
    complaints: [],
    vendors: [],
    workOrders: [],
    assets: [],
    amcs: [],
    preventiveMaintenances: [],
    guards: [],
    incidents: [],
    handovers: [],
    patrolCheckpoints: [],
    visitors: [],
    invoices: [],
    transactions: [],
    budgets: [],
    bookings: [],
    announcements: [],
    meetings: [],
    activities: [],
    documents: [],
    dailyHelp: [],
    parcelsAndPasses: [],
    vehicles: [],
    communityPosts: [],
    sosAlerts: [],
  };
}

export type PortalMode = 'super-admin' | 'society-admin';

export interface InviteLinkContext {
  societyId?: string;
  inviteId?: string;
  email?: string;
  username?: string;
}

function normalizePathname(rawPath: string): string {
  const collapsed = (rawPath || '/').replace(/\/+/g, '/');
  return collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
}

function isSuperAdminPathname(rawPath: string): boolean {
  const normalized = normalizePathname(rawPath).toLowerCase();
  return (
    normalized === '/superadmin' ||
    normalized.startsWith('/superadmin/') ||
    normalized === '/super-admin' ||
    normalized.startsWith('/super-admin/')
  );
}

function parsePortalFromLocation(): { mode: PortalMode; inviteCtx: InviteLinkContext | null } {
  if (typeof window === 'undefined') return { mode: 'society-admin', inviteCtx: null };
  const pathname = window.location.pathname || '/';
  const params = new URLSearchParams(window.location.search || '');
  const societyId = params.get('society') || undefined;
  const inviteId = params.get('invite') || undefined;
  const email = params.get('email') || undefined;
  const username = params.get('username') || undefined;
  const hasInviteParams = Boolean(inviteId) || Boolean(societyId);
  const superAdminPath = isSuperAdminPathname(pathname) && !hasInviteParams;
  // Normalize double slashes like //superadmin -> /superadmin cleanly in browser address bar
  if (superAdminPath && pathname !== '/superadmin') {
    window.history.replaceState(null, '', `/superadmin${window.location.search}`);
  }
  const inviteCtx =
    societyId || inviteId || email || username
      ? { societyId, inviteId, email, username }
      : null;
  return {
    mode: superAdminPath ? 'super-admin' : 'society-admin',
    inviteCtx,
  };
}

interface SocietyContextValue {
  // Real Firebase Auth & Cloud state
  firebaseUser: User | null;
  authLoading: boolean;
  bootstrapCompleted: boolean;
  bootstrapChecking: boolean;
  requiresBootstrapSecret: boolean;
  isSuperAdmin: boolean;
  portalMode: PortalMode;
  inviteLinkContext: InviteLinkContext | null;
  otpVerified: boolean;
  otpSessionToken: string | null;
  registeredUserPhone: string;
  completeOtpVerification: (token: string) => void;
  lastInviteDispatch: InviteDispatchResult | null;
  clearLastInviteDispatch: () => void;
  firestoreConnected: boolean;
  hasSocieties: boolean;
  claimBootstrap: (secret?: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;

  state: HousingPilotState;
  activeSociety: Society;
  activeUser: DemoUser;
  capabilities: RoleCapabilities;
  activeSection: NavSectionId;
  setActiveSection: (section: NavSectionId) => void;
  isSwitchingContext: boolean;

  // Scoped tenant slices for the currently selected society
  scopedBlocks: Block[];
  scopedFlats: Flat[];
  scopedResidents: Resident[];
  scopedComplaints: Complaint[];
  scopedVendors: Vendor[];
  scopedWorkOrders: WorkOrder[];
  scopedAssets: Asset[];
  scopedAmcs: AmcContract[];
  scopedPMs: PreventiveMaintenance[];
  scopedGuards: SecurityGuard[];
  scopedIncidents: SecurityIncident[];
  scopedHandovers: ShiftHandover[];
  scopedPatrols: HousingPilotState['patrolCheckpoints'];
  scopedVisitors: VisitorRecord[];
  scopedInvoices: MaintenanceInvoice[];
  scopedTransactions: FinancialTransaction[];
  scopedBudgets: HousingPilotState['budgets'];
  scopedBookings: FacilityBooking[];
  scopedAnnouncements: Announcement[];
  scopedMeetings: SocietyMeeting[];
  scopedActivities: ActivityLogEntry[];
  scopedDocuments: SocietyDocumentRecord[];
  scopedInvitations: SocietyInvitation[];
  myPendingInvites: PendingInvite[];
  scopedDailyHelp: DailyHelpStaff[];
  scopedParcelsAndPasses: ParcelOrGatePass[];
  scopedVehicles: SocietyVehicle[];
  scopedCommunityPosts: CommunityPost[];
  scopedSosAlerts: SosAlert[];

  // Context switchers & per-society Super Admin dashboard routing
  superAdminDashboardView: 'owner' | 'society';
  openPlatformOwnerDashboard: () => void;
  openSocietyDashboard: (societyId: string) => void;
  switchSociety: (societyId: string) => void;
  switchUser: (userId: string) => void;
  resetDemoData: () => void;

  // Notifications & Confirmations
  toasts: ToastItem[];
  notify: (type: ToastItem['type'], title: string, message?: string) => void;
  dismissToast: (id: string) => void;
  confirmDialog: ConfirmOptions | null;
  requestConfirm: (options: ConfirmOptions) => void;
  closeConfirm: () => void;

  // Entity mutations (persisted to Cloud Firestore, scoped by societyId)
  saveSociety: (society: Omit<Society, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => void;
  updateSocietyStatus: (societyId: string, status: Society['status']) => void;
  deleteSociety: (societyId: string) => void;
  saveFlat: (flat: Omit<Flat, 'societyId' | 'createdAt' | 'updatedAt'>) => void;
  addBlock: (block: Omit<Block, 'id' | 'societyId' | 'createdAt' | 'updatedAt'>) => void;
  saveResident: (resident: Omit<Resident, 'id' | 'societyId' | 'createdAt' | 'updatedAt'> & { id?: string }) => void;
  deleteResident: (id: string) => void;
  saveComplaint: (complaint: Omit<Complaint, 'id' | 'societyId' | 'createdAt' | 'updatedAt' | 'complaintCode' | 'comments' | 'history'> & { id?: string; complaintCode?: string }) => void;
  updateComplaintStatus: (id: string, status: ComplaintStatus, resolutionRemarks?: string) => void;
  addComplaintComment: (id: string, message: string) => void;
  deleteComplaint: (id: string) => void;
  saveVendor: (vendor: Omit<Vendor, 'id' | 'societyId' | 'createdAt' | 'updatedAt' | 'vendorCode'> & { id?: string; vendorCode?: string }) => void;
  deleteVendor: (id: string) => void;
  addWorkOrder: (wo: Omit<WorkOrder, 'id' | 'societyId' | 'createdAt' | 'updatedAt' | 'workOrderCode'>) => void;
  updateWorkOrderStatus: (id: string, status: WorkOrder['status']) => void;
  saveAsset: (asset: Omit<Asset, 'id' | 'societyId' | 'createdAt' | 'updatedAt' | 'assetCode' | 'documents' | 'maintenanceHistory'> & { id?: string; assetCode?: string }) => void;
  deleteAsset: (id: string) => void;
  addAssetMaintenanceLog: (assetId: string, log: { type: 'Preventive' | 'Breakdown' | 'Inspection'; performedBy: string; summary: string; cost: number }) => void;
  saveAmc: (amc: Omit<AmcContract, 'id' | 'societyId' | 'createdAt' | 'updatedAt' | 'contractCode'> & { id?: string; contractCode?: string }) => void;
  renewAmc: (id: string, newEndDate: string, newAnnualValue: number) => void;
  togglePmChecklistItem: (pmId: string, itemId: string) => void;
  completePmVisit: (pmId: string, evidenceNote: string) => void;
  addPmSchedule: (pm: Omit<PreventiveMaintenance, 'id' | 'societyId' | 'createdAt' | 'updatedAt' | 'scheduleCode' | 'visitsLogged'>) => void;
  toggleGuardAttendance: (guardId: string) => void;
  togglePatrolCheckpoint: (checkpointId: string) => void;
  addSecurityIncident: (incident: Omit<SecurityIncident, 'id' | 'societyId' | 'createdAt' | 'updatedAt' | 'incidentCode'>) => void;
  resolveSecurityIncident: (id: string, actionTaken: string) => void;
  addShiftHandover: (handover: Omit<ShiftHandover, 'id' | 'societyId' | 'createdAt' | 'updatedAt'>) => void;
  addVisitor: (visitor: Omit<VisitorRecord, 'id' | 'societyId' | 'createdAt' | 'updatedAt' | 'passCode'>) => void;
  updateVisitorStatus: (id: string, action: 'checkin' | 'checkout' | 'approve' | 'deny') => void;
  generateMonthlyInvoices: (billingMonth: string, dueDate: string, baseRatePerSqFt: number, sinkingFund: number, waterCharge: number, parkingCharge: number) => number;
  recordInvoicePayment: (invoiceId: string, amount: number, mode: NonNullable<MaintenanceInvoice['paymentMode']>, paymentMeta?: { razorpayOrderId?: string; razorpayPaymentId?: string }) => void;
  addFinancialTransaction: (txn: Omit<FinancialTransaction, 'id' | 'societyId' | 'createdAt' | 'updatedAt' | 'voucherNumber'>) => void;
  addFacilityBooking: (booking: Omit<FacilityBooking, 'id' | 'societyId' | 'createdAt' | 'updatedAt' | 'bookingCode'>) => { ok: boolean; error?: string };
  updateBookingStatus: (id: string, status: FacilityBooking['status']) => void;
  saveAnnouncement: (ann: Omit<Announcement, 'id' | 'societyId' | 'createdAt' | 'updatedAt'> & { id?: string }) => void;
  deleteAnnouncement: (id: string) => void;
  saveMeeting: (meeting: Omit<SocietyMeeting, 'id' | 'societyId' | 'createdAt' | 'updatedAt' | 'meetingCode'> & { id?: string; meetingCode?: string }) => void;
  toggleMeetingActionItem: (meetingId: string, itemId: string) => void;
  addDemoUser: (user: Omit<DemoUser, 'id' | 'createdAt' | 'updatedAt' | 'lastActive'>) => void;
  createInvitation: (invite: {
    societyId?: string;
    name?: string;
    username?: string;
    email: string;
    phone: string;
    role: UserRole;
    flatNumber?: string;
    designation?: string;
  }) => Promise<InviteDispatchResult | null>;
  updateSocietyMember: (
    memberUid: string,
    updates: {
      role?: UserRole;
      membershipStatus?: DemoUser['membershipStatus'];
      flatNumber?: string;
      designation?: string;
    },
    societyIdOverride?: string
  ) => Promise<boolean>;
  deleteSocietyMember: (memberUid: string, societyIdOverride?: string) => Promise<boolean>;
  acceptPendingInvite: (invite: PendingInvite) => Promise<void>;
  revokeInvitation: (inviteId: string, societyIdOverride?: string) => Promise<void>;
  uploadSocietyDocument: (params: { category: SocietyDocumentRecord['category']; entityId: string; file: File }) => Promise<SocietyDocumentRecord | null>;
  // MyGate Extensions (Cloud Firestore)
  saveDailyHelp: (staff: Omit<DailyHelpStaff, 'id' | 'societyId' | 'createdAt' | 'updatedAt' | 'passCode'> & { id?: string; passCode?: string }) => void;
  toggleDailyHelpEntry: (staffId: string) => void;
  assignFlatToDailyHelp: (staffId: string, flatNumber: string) => void;
  rateDailyHelp: (staffId: string, stars: number) => void;
  deleteDailyHelp: (staffId: string) => void;
  addParcelOrPass: (pass: Omit<ParcelOrGatePass, 'id' | 'societyId' | 'createdAt' | 'updatedAt' | 'passCode'>) => void;
  updateParcelOrPassStatus: (id: string, status: ParcelOrGatePass['status']) => void;
  saveVehicle: (vehicle: Omit<SocietyVehicle, 'id' | 'societyId' | 'createdAt' | 'updatedAt'> & { id?: string }) => void;
  flagWrongParking: (vehicleId: string, note: string) => void;
  deleteVehicle: (vehicleId: string) => void;
  addCommunityPost: (post: Omit<CommunityPost, 'id' | 'societyId' | 'createdAt' | 'updatedAt' | 'authorUid' | 'authorName' | 'likesCount' | 'votedUids' | 'replies'>) => void;
  voteCommunityPoll: (postId: string, optionId: string) => void;
  replyCommunityPost: (postId: string, message: string) => void;
  likeCommunityPost: (postId: string) => void;
  triggerSosAlert: (alert: { alertType: SosAlert['alertType']; flatNumber: string; locationNote: string }) => void;
  updateSosAlertStatus: (alertId: string, status: 'Acknowledged' | 'Resolved') => void;
}

const SocietyContext = createContext<SocietyContextValue | null>(null);

export function SocietyProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [bootstrapCompleted, setBootstrapCompleted] = useState(false);
  const [bootstrapChecking, setBootstrapChecking] = useState(true);
  const [requiresBootstrapSecret, setRequiresBootstrapSecret] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [firestoreConnected, setFirestoreConnected] = useState(false);

  const initialPortal = useMemo(() => parsePortalFromLocation(), []);
  const [portalMode, setPortalMode] = useState<PortalMode>(initialPortal.mode);
  const [inviteLinkContext, setInviteLinkContext] = useState<InviteLinkContext | null>(initialPortal.inviteCtx);
  const [otpSessionToken, setOtpSessionToken] = useState<string | null>(null);
  const [registeredUserPhone, setRegisteredUserPhone] = useState<string>('');
  const [lastInviteDispatch, setLastInviteDispatch] = useState<InviteDispatchResult | null>(null);

  const completeOtpVerification = useCallback((token: string) => {
    setOtpSessionToken(token);
  }, []);

  const clearLastInviteDispatch = useCallback(() => {
    setLastInviteDispatch(null);
  }, []);

  const [state, setState] = useState<HousingPilotState>(createBlankState);
  const [scopedInvitations, setScopedInvitations] = useState<SocietyInvitation[]>([]);
  const [myPendingInvites, setMyPendingInvites] = useState<PendingInvite[]>([]);
  const [activeSection, setActiveSection] = useState<NavSectionId>('dashboard');
  const [superAdminDashboardView, setSuperAdminDashboardView] = useState<'owner' | 'society'>('owner');
  const [isSwitchingContext, setIsSwitchingContext] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmOptions | null>(null);

  const notify = useCallback((type: ToastItem['type'], title: string, message?: string) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const requestConfirm = useCallback((options: ConfirmOptions) => {
    setConfirmDialog(options);
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmDialog(null);
  }, []);

  // 1. Startup Firestore connection test
  useEffect(() => {
    testFirestoreConnection().then((res) => {
      setFirestoreConnected(res.ok);
    });
  }, []);

  // 2. Listen to Firebase Authentication state
  useEffect(() => {
    let lastUid: string | null = null;

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        lastUid = null;
        setFirebaseUser(null);
        setIsSuperAdmin(false);
        setOtpSessionToken(null);
        setRegisteredUserPhone('');
        setState(createBlankState());
        setScopedInvitations([]);
        setMyPendingInvites([]);
        setAuthLoading(false);
        setBootstrapChecking(false);
        return;
      }

      // Check ID token sign_in_provider and providerData: block Google OAuth ONLY (preserve Email/Password & Firebase Phone SMS)
      const tokenResult = await user.getIdTokenResult().catch(() => null);
      const tokenProvider = tokenResult?.signInProvider || '';
      const hasGoogleProvider =
        tokenProvider === 'google.com' ||
        user.providerData.some((p) => p.providerId === 'google.com');
      const hasPasswordProvider =
        tokenProvider === 'password' ||
        user.providerData.some((p) => p.providerId === 'password');

      if (hasGoogleProvider && !hasPasswordProvider) {
        lastUid = null;
        await signOut(auth);
        setFirebaseUser(null);
        setIsSuperAdmin(false);
        setOtpSessionToken(null);
        setRegisteredUserPhone('');
        setAuthLoading(false);
        setBootstrapChecking(false);
        notify('error', 'Google Sign-In Disabled', 'Please sign in using your Username/Email and Password.');
        return;
      }

      // If switching to a different user, clear any prior OTP verification & role before checking the new account
      const switchedUser = lastUid !== null && lastUid !== user.uid;
      lastUid = user.uid;
      if (switchedUser) {
        setOtpSessionToken(null);
        setIsSuperAdmin(false);
        setRegisteredUserPhone('');
      }

      // Enter checking state BEFORE exposing firebaseUser so AuthGate never flashes OTP/verify screens while resolving role
      setBootstrapChecking(true);
      setFirebaseUser(user);
      setAuthLoading(false);

      try {
        // Check server bootstrap config & Firestore platformConfig/bootstrap
        const [serverStatus, bootstrapSnap, adminSnap] = await Promise.all([
          apiRequest<{ completed: boolean; requiresSecret: boolean }>('/api/bootstrap/status').catch(() => ({
            completed: false,
            requiresSecret: false,
          })),
          getDoc(doc(db, 'platformConfig', 'bootstrap')).catch(() => null),
          getDoc(doc(db, 'platform_admins', user.uid)).catch(() => null),
        ]);

        setRequiresBootstrapSecret(Boolean(serverStatus.requiresSecret));
        const fsBootstrapped = Boolean(bootstrapSnap?.exists() && bootstrapSnap.data()?.completed === true);
        const ownerSuperAdmin =
          isOwnerSuperAdminEmail(user.email) && (user.emailVerified || hasPasswordProvider);
        const userIsAdmin =
          Boolean(adminSnap?.exists() && adminSnap.data()?.status === 'Active') ||
          ownerSuperAdmin;

        setBootstrapCompleted(fsBootstrapped || Boolean(serverStatus.completed) || ownerSuperAdmin);
        setIsSuperAdmin(userIsAdmin);

        // Auto-sync platform_admins & bootstrap state for recognized Super Admin credentials
        if (userIsAdmin) {
          const nowSync = new Date().toISOString();
          if (ownerSuperAdmin && !adminSnap?.exists()) {
            await setDoc(doc(db, 'platform_admins', user.uid), {
              uid: user.uid,
              email: user.email || '',
              name: user.displayName || user.email?.split('@')[0] || 'Platform Super Admin',
              role: 'PLATFORM_SUPER_ADMIN',
              status: 'Active',
              createdAt: nowSync,
              updatedAt: nowSync,
            }).catch(() => undefined);
          }
          if (ownerSuperAdmin && !fsBootstrapped) {
            await setDoc(doc(db, 'platformConfig', 'bootstrap'), {
              completed: true,
              bootstrappedByUid: user.uid,
              bootstrappedByEmail: user.email || '',
              completedAt: nowSync,
            }).catch(() => undefined);
          }
          apiRequest('/api/bootstrap/sync', {
            method: 'POST',
            body: { completedAt: bootstrapSnap?.data()?.completedAt || nowSync },
          }).catch(() => undefined);
        }

        // Upsert user directory profile & record login activity
        const now = new Date().toISOString();
        const userRef = doc(db, 'users', user.uid);
        const existingProfile = await getDoc(userRef).catch(() => null);
        if (!existingProfile?.exists()) {
          const initialPhone = user.phoneNumber || '';
          setRegisteredUserPhone(initialPhone);
          await setDoc(userRef, {
            uid: user.uid,
            email: user.email || '',
            name: user.displayName || user.email?.split('@')[0] || 'User',
            phone: initialPhone,
            societyIds: [],
            status: 'Active',
            lastLoginAt: now,
            createdAt: now,
            updatedAt: now,
          }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`));
        } else {
          const profilePhone = String(existingProfile.data()?.phone || user.phoneNumber || '');
          setRegisteredUserPhone(profilePhone);
          await setDoc(
            userRef,
            {
              ...existingProfile.data(),
              lastLoginAt: now,
              updatedAt: now,
            },
            { merge: true }
          ).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`));
        }

        // Write login audit entry
        const logId = generateId('authlog');
        await setDoc(doc(db, 'platformAuditLogs', logId), {
          id: logId,
          actorUid: user.uid,
          actorEmail: user.email || '',
          action: 'USER_LOGIN',
          module: 'FirebaseAuth',
          summary: `Authenticated session started (${user.providerData[0]?.providerId || 'firebase'})`,
          createdAt: now,
        }).catch(() => undefined);
      } finally {
        setBootstrapChecking(false);
      }
    });
    return () => unsub();
  }, []);

  // 3. One-time Platform Super Admin Bootstrap handler
  const claimBootstrap = useCallback(
    async (secret?: string): Promise<{ ok: boolean; error?: string }> => {
      if (!firebaseUser) return { ok: false, error: 'Sign in first.' };
      try {
        // Validate with server first (checks BOOTSTRAP_SECRET or owner identity)
        await apiRequest('/api/bootstrap/claim', {
          method: 'POST',
          body: { bootstrapSecret: secret },
        });

        const now = new Date().toISOString();
        const batch = writeBatch(db);
        batch.set(doc(db, 'platform_admins', firebaseUser.uid), {
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Platform Super Admin',
          role: 'PLATFORM_SUPER_ADMIN',
          status: 'Active',
          createdAt: now,
          updatedAt: now,
        });
        batch.set(doc(db, 'platformConfig', 'bootstrap'), {
          completed: true,
          bootstrappedByUid: firebaseUser.uid,
          bootstrappedByEmail: firebaseUser.email || '',
          completedAt: now,
        });
        await batch.commit();

        setBootstrapCompleted(true);
        setIsSuperAdmin(true);
        notify('success', 'Platform Super Admin Activated', 'Bootstrap is now permanently locked.');
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Bootstrap activation failed.';
        handleFirestoreError(err, OperationType.WRITE, 'platformConfig/bootstrap');
        return { ok: false, error: msg };
      }
    },
    [firebaseUser, notify]
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setOtpSessionToken(null);
    setLastInviteDispatch(null);
    setState(createBlankState());
    setActiveSection('dashboard');
    setSuperAdminDashboardView('owner');
  }, []);

  // Enforce strict URL & portal isolation: non-Super-Admin users can NEVER access /super-admin
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const parsed = parsePortalFromLocation();
      setPortalMode(parsed.mode);
      setInviteLinkContext(parsed.inviteCtx);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || authLoading || bootstrapChecking || !firebaseUser) return;
    const pathname = window.location.pathname || '/';
    if (!isSuperAdmin) {
      setPortalMode('society-admin');
      // Non-Super-Admin accounts are strictly confined to the Admin & User URL "/"
      if (isSuperAdminPathname(pathname) || pathname.startsWith('/society-admin')) {
        window.history.replaceState(null, '', `/${window.location.search}`);
      }
    } else {
      setPortalMode('super-admin');
      if (normalizePathname(pathname).toLowerCase() !== '/superadmin') {
        window.history.replaceState(null, '', '/superadmin');
      }
    }
  }, [firebaseUser, authLoading, bootstrapChecking, isSuperAdmin]);

  const otpVerified = isSuperAdmin || Boolean(otpSessionToken);

  // 4. Subscribe to Cloud Firestore Societies for authenticated user (blank by default!)
  useEffect(() => {
    if (!firebaseUser || authLoading || bootstrapChecking || (!bootstrapCompleted && !isSuperAdmin)) {
      return;
    }

    const societiesQuery = isSuperAdmin
      ? collection(db, 'societies')
      : query(collection(db, 'societies'), where('memberUids', 'array-contains', firebaseUser.uid));

    const unsub = onSnapshot(
      societiesQuery,
      (snap) => {
        const societies = snap.docs.map((d) => d.data() as Society);
        setState((prev) => {
          const validActive = societies.some((s) => s.id === prev.activeSocietyId)
            ? prev.activeSocietyId
            : societies[0]?.id ?? '';
          return {
            ...prev,
            societies,
            activeSocietyId: validActive,
          };
        });
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'societies');
      }
    );

    return () => unsub();
  }, [firebaseUser, authLoading, bootstrapChecking, bootstrapCompleted, isSuperAdmin]);

  // 4b. Subscribe to email-scoped pending society invitations for the signed-in user
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.email || !firebaseUser.emailVerified || authLoading || bootstrapChecking) {
      setMyPendingInvites([]);
      return;
    }

    const q = query(
      collection(db, 'pendingInvites'),
      where('email', '==', firebaseUser.email.toLowerCase()),
      where('status', '==', 'Pending')
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        setMyPendingInvites(snap.docs.map((d) => d.data() as PendingInvite));
      },
      () => {
        setMyPendingInvites([]);
      }
    );

    return () => unsub();
  }, [firebaseUser, authLoading, bootstrapChecking]);

  // 5. Subscribe to all tenant subcollections for activeSocietyId
  const activeSocietyId = state.activeSocietyId;
  useEffect(() => {
    if (!firebaseUser || !activeSocietyId) {
      setState((prev) => ({
        ...prev,
        users: [],
        blocks: [],
        flats: [],
        residents: [],
        complaints: [],
        vendors: [],
        workOrders: [],
        assets: [],
        amcs: [],
        preventiveMaintenances: [],
        guards: [],
        incidents: [],
        handovers: [],
        patrolCheckpoints: [],
        visitors: [],
        invoices: [],
        transactions: [],
        budgets: [],
        bookings: [],
        announcements: [],
        meetings: [],
        activities: [],
        documents: [],
        dailyHelp: [],
        parcelsAndPasses: [],
        vehicles: [],
        communityPosts: [],
        sosAlerts: [],
      }));
      setScopedInvitations([]);
      return;
    }

    const subscriptions: Array<{ col: string; field: keyof HousingPilotState }> = [
      { col: 'members', field: 'users' },
      { col: 'blocks', field: 'blocks' },
      { col: 'flats', field: 'flats' },
      { col: 'residents', field: 'residents' },
      { col: 'complaints', field: 'complaints' },
      { col: 'vendors', field: 'vendors' },
      { col: 'workOrders', field: 'workOrders' },
      { col: 'assets', field: 'assets' },
      { col: 'amcs', field: 'amcs' },
      { col: 'preventiveMaintenances', field: 'preventiveMaintenances' },
      { col: 'guards', field: 'guards' },
      { col: 'incidents', field: 'incidents' },
      { col: 'handovers', field: 'handovers' },
      { col: 'patrolCheckpoints', field: 'patrolCheckpoints' },
      { col: 'visitors', field: 'visitors' },
      { col: 'invoices', field: 'invoices' },
      { col: 'transactions', field: 'transactions' },
      { col: 'budgets', field: 'budgets' },
      { col: 'bookings', field: 'bookings' },
      { col: 'announcements', field: 'announcements' },
      { col: 'meetings', field: 'meetings' },
      { col: 'activities', field: 'activities' },
      { col: 'documents', field: 'documents' },
      { col: 'dailyHelp', field: 'dailyHelp' },
      { col: 'parcelsAndPasses', field: 'parcelsAndPasses' },
      { col: 'vehicles', field: 'vehicles' },
      { col: 'communityPosts', field: 'communityPosts' },
      { col: 'sosAlerts', field: 'sosAlerts' },
    ];

    const unsubs = subscriptions.map(({ col, field }) =>
      onSnapshot(
        collection(db, 'societies', activeSocietyId, col),
        (snap) => {
          const items = snap.docs.map((d) => {
            const raw = d.data();
            if (col === 'members') {
              return { ...raw, id: raw.id || d.id, uid: raw.uid || d.id };
            }
            return raw;
          });
          setState((prev) => ({ ...prev, [field]: items }));
        },
        (err) => {
          // Role-restricted collections (e.g., financials for residents) gracefully return empty without crashing
          if (!String(err).includes('permission-denied')) {
            handleFirestoreError(err, OperationType.LIST, `societies/${activeSocietyId}/${col}`);
          }
        }
      )
    );

    const unsubInvites = onSnapshot(
      collection(db, 'societies', activeSocietyId, 'invitations'),
      (snap) => {
        setScopedInvitations(snap.docs.map((d) => d.data() as SocietyInvitation));
      },
      () => undefined
    );

    return () => {
      unsubs.forEach((u) => u());
      unsubInvites();
    };
  }, [firebaseUser, activeSocietyId]);

  const hasSocieties = state.societies.length > 0;
  const activeSociety = useMemo(
    () => state.societies.find((s) => s.id === state.activeSocietyId) ?? EMPTY_SOCIETY_PLACEHOLDER,
    [state.societies, state.activeSocietyId]
  );

  // Derive authenticated activeUser from real Firebase Auth + Firestore membership
  const activeUser: DemoUser = useMemo(() => {
    const memberMatch = firebaseUser ? state.users.find((u) => u.id === firebaseUser.uid) : undefined;
    const role: UserRole = isSuperAdmin
      ? 'Platform Super Admin'
      : memberMatch?.role ?? 'Resident / Flat Owner';
    const now = new Date().toISOString();
    return {
      id: firebaseUser?.uid ?? 'unauthenticated',
      societyId: isSuperAdmin ? 'ALL' : activeSocietyId,
      name: firebaseUser?.displayName || memberMatch?.name || firebaseUser?.email?.split('@')[0] || 'Authenticated User',
      email: firebaseUser?.email || '',
      phone: firebaseUser?.phoneNumber || memberMatch?.phone || '',
      role,
      membershipStatus: memberMatch?.membershipStatus ?? 'Active',
      flatNumber: memberMatch?.flatNumber,
      vendorId: memberMatch?.vendorId,
      designation: isSuperAdmin ? 'Platform Super Admin (Owner)' : memberMatch?.designation || role,
      lastActive: 'Online',
      createdAt: memberMatch?.createdAt ?? now,
      updatedAt: now,
    };
  }, [firebaseUser, state.users, isSuperAdmin, activeSocietyId]);

  const capabilities = useMemo(() => getRoleCapabilities(activeUser.role), [activeUser.role]);

  // Firestore write helper
  const writeTenantDoc = useCallback(
    async (colName: string, docId: string, data: Record<string, unknown>, societyIdOverride?: string) => {
      const sid = societyIdOverride || activeSocietyId;
      if (!sid) {
        notify('error', 'No society selected', 'Create or select a society first.');
        return false;
      }
      try {
        await setDoc(doc(db, 'societies', sid, colName, docId), data);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `societies/${sid}/${colName}/${docId}`);
        notify('error', 'Database write failed', err instanceof Error ? err.message : 'Insufficient permissions.');
        return false;
      }
    },
    [activeSocietyId, notify]
  );

  const deleteTenantDoc = useCallback(
    async (colName: string, docId: string) => {
      if (!activeSocietyId) return false;
      try {
        await deleteDoc(doc(db, 'societies', activeSocietyId, colName, docId));
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `societies/${activeSocietyId}/${colName}/${docId}`);
        notify('error', 'Delete failed', err instanceof Error ? err.message : 'Insufficient permissions.');
        return false;
      }
    },
    [activeSocietyId, notify]
  );

  const logActivity = useCallback(
    (module: string, summary: string, societyIdOverride?: string) => {
      const sid = societyIdOverride || activeSocietyId;
      if (!sid) return;
      const now = new Date().toISOString();
      const id = generateId('act');
      const entry: ActivityLogEntry = {
        id,
        societyId: sid,
        module,
        summary,
        actor: activeUser.name,
        timestamp: new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
        createdAt: now,
        updatedAt: now,
      };
      setDoc(doc(db, 'societies', sid, 'activities', id), entry).catch(() => undefined);
    },
    [activeSocietyId, activeUser.name]
  );

  const openPlatformOwnerDashboard = useCallback(() => {
    setSuperAdminDashboardView('owner');
    setActiveSection('dashboard');
  }, []);

  const switchSociety = useCallback(
    (societyId: string) => {
      if (societyId === state.activeSocietyId) {
        if (isSuperAdmin && activeSection === 'dashboard') {
          setSuperAdminDashboardView('society');
        }
        return;
      }
      setIsSwitchingContext(true);
      const target = state.societies.find((s) => s.id === societyId);
      window.setTimeout(() => {
        setState((prev) => ({ ...prev, activeSocietyId: societyId }));
        if (isSuperAdmin && activeSection === 'dashboard') {
          setSuperAdminDashboardView('society');
        }
        setIsSwitchingContext(false);
        if (target) {
          notify('info', `Switched to ${target.name}`, `Isolated Firestore workspace: ${target.city || target.id}`);
        }
      }, 120);
    },
    [state.activeSocietyId, state.societies, isSuperAdmin, activeSection, notify]
  );

  const openSocietyDashboard = useCallback(
    (societyId: string) => {
      setSuperAdminDashboardView('society');
      setActiveSection('dashboard');
      if (societyId && societyId !== state.activeSocietyId) {
        setIsSwitchingContext(true);
        const target = state.societies.find((s) => s.id === societyId);
        window.setTimeout(() => {
          setState((prev) => ({ ...prev, activeSocietyId: societyId }));
          setIsSwitchingContext(false);
          if (target) {
            notify('info', `Opened ${target.name} Dashboard`, `Switched to isolated workspace for ${target.name}.`);
          }
        }, 120);
      }
    },
    [state.activeSocietyId, state.societies, notify]
  );

  const switchUser = useCallback(
    (_userId: string) => {
      notify('info', 'Production Firebase Authentication Active', 'Role switching is disabled in live cloud mode. Sign in with another Firebase account to test other roles.');
    },
    [notify]
  );

  const resetDemoData = useCallback(() => {
    notify('info', 'Blank Cloud Database Policy', 'HousingPilot operates on a real Cloud Firestore database with no demo data seeding.');
  }, [notify]);

  // Tenant-scoped selectors
  const sid = activeSociety.id;
  const scopedBlocks = useMemo(() => state.blocks.filter((b) => b.societyId === sid), [state.blocks, sid]);
  const scopedFlats = useMemo(() => state.flats.filter((f) => f.societyId === sid), [state.flats, sid]);
  const scopedResidents = useMemo(() => state.residents.filter((r) => r.societyId === sid), [state.residents, sid]);
  const scopedComplaints = useMemo(() => state.complaints.filter((c) => c.societyId === sid), [state.complaints, sid]);
  const scopedVendors = useMemo(() => state.vendors.filter((v) => v.societyId === sid), [state.vendors, sid]);
  const scopedWorkOrders = useMemo(() => state.workOrders.filter((w) => w.societyId === sid), [state.workOrders, sid]);
  const scopedAssets = useMemo(() => state.assets.filter((a) => a.societyId === sid), [state.assets, sid]);
  const scopedAmcs = useMemo(() => state.amcs.filter((a) => a.societyId === sid), [state.amcs, sid]);
  const scopedPMs = useMemo(() => state.preventiveMaintenances.filter((p) => p.societyId === sid), [state.preventiveMaintenances, sid]);
  const scopedGuards = useMemo(() => state.guards.filter((g) => g.societyId === sid), [state.guards, sid]);
  const scopedIncidents = useMemo(() => state.incidents.filter((i) => i.societyId === sid), [state.incidents, sid]);
  const scopedHandovers = useMemo(() => state.handovers.filter((h) => h.societyId === sid), [state.handovers, sid]);
  const scopedPatrols = useMemo(() => state.patrolCheckpoints.filter((p) => p.societyId === sid), [state.patrolCheckpoints, sid]);
  const scopedVisitors = useMemo(() => state.visitors.filter((v) => v.societyId === sid), [state.visitors, sid]);
  const scopedInvoices = useMemo(() => state.invoices.filter((i) => i.societyId === sid), [state.invoices, sid]);
  const scopedTransactions = useMemo(() => state.transactions.filter((t) => t.societyId === sid), [state.transactions, sid]);
  const scopedBudgets = useMemo(() => state.budgets.filter((b) => b.societyId === sid), [state.budgets, sid]);
  const scopedBookings = useMemo(() => state.bookings.filter((b) => b.societyId === sid), [state.bookings, sid]);
  const scopedAnnouncements = useMemo(() => state.announcements.filter((a) => a.societyId === sid), [state.announcements, sid]);
  const scopedMeetings = useMemo(() => state.meetings.filter((m) => m.societyId === sid), [state.meetings, sid]);
  const scopedActivities = useMemo(() => state.activities.filter((a) => a.societyId === sid), [state.activities, sid]);
  const scopedDocuments = useMemo(() => (state.documents ?? []).filter((d) => d.societyId === sid), [state.documents, sid]);
  const scopedDailyHelp = useMemo(() => (state.dailyHelp ?? []).filter((d) => d.societyId === sid), [state.dailyHelp, sid]);
  const scopedParcelsAndPasses = useMemo(() => (state.parcelsAndPasses ?? []).filter((p) => p.societyId === sid), [state.parcelsAndPasses, sid]);
  const scopedVehicles = useMemo(() => (state.vehicles ?? []).filter((v) => v.societyId === sid), [state.vehicles, sid]);
  const scopedCommunityPosts = useMemo(() => (state.communityPosts ?? []).filter((c) => c.societyId === sid), [state.communityPosts, sid]);
  const scopedSosAlerts = useMemo(() => (state.sosAlerts ?? []).filter((s) => s.societyId === sid), [state.sosAlerts, sid]);

  // =========================================================================
  // CLOUD FIRESTORE CRUD MUTATIONS
  // =========================================================================
  const saveSociety: SocietyContextValue['saveSociety'] = useCallback(
    (input) => {
      if (!firebaseUser) return;
      const now = new Date().toISOString();
      const id = input.id || generateId('soc');
      const existing = state.societies.find((s) => s.id === id);

      // Fail-closed authorization: ONLY Platform Super Admin can create a new society
      if (!existing && !isSuperAdmin) {
        notify(
          'error',
          'Super Admin Access Required',
          'Only Platform Super Admin can add a new society. Society Admins and members can only manage their assigned society.'
        );
        return;
      }
      if (existing && !isSuperAdmin && activeUser.role !== 'Society Admin') {
        notify(
          'error',
          'Permission Denied',
          'Only Platform Super Admin or your Society Admin can update society settings.'
        );
        return;
      }

      const normalizedAdminEmail = input.primaryAdminEmail?.trim().toLowerCase() || '';
      const record: Society = stripUndefined({
        ...input,
        id,
        primaryAdminEmail: normalizedAdminEmail || undefined,
        memberUids: existing?.memberUids ?? [firebaseUser.uid],
        createdBy: existing?.createdBy ?? firebaseUser.uid,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      } as unknown as Record<string, unknown>) as unknown as Society;

      setDoc(doc(db, 'societies', id), record)
        .then(async () => {
          if (!existing) {
            await setDoc(doc(db, 'societies', id, 'members', firebaseUser.uid), {
              id: firebaseUser.uid,
              uid: firebaseUser.uid,
              societyId: id,
              name: activeUser.name,
              email: activeUser.email,
              phone: activeUser.phone || '',
              role: isSuperAdmin ? 'Platform Super Admin' : 'Society Admin',
              membershipStatus: 'Active',
              designation: isSuperAdmin ? 'Platform Super Admin' : 'Society Admin',
              lastActive: now,
              createdAt: now,
              updatedAt: now,
            });

            // Automatically issue a Society Admin handover invitation + dispatch portal URL email/SMS
            if (normalizedAdminEmail && normalizedAdminEmail !== firebaseUser.email?.toLowerCase()) {
              const inviteId = generateId('invt');
              const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
              const adminName = (input.primaryAdminName || input.contactPerson || normalizedAdminEmail.split('@')[0]).trim();
              const adminPhone = (input.primaryAdminPhone || input.contactPhone || '').trim();
              const adminUsername = (
                input.primaryAdminUsername ||
                normalizedAdminEmail.split('@')[0] ||
                'societyadmin'
              )
                .trim()
                .toLowerCase()
                .replace(/[^a-z0-9._-]/g, '');

              const origin = typeof window !== 'undefined' ? window.location.origin : CANONICAL_APP_ORIGIN;
              const fallbackInviteUrl = `${origin}/?society=${encodeURIComponent(id)}&invite=${encodeURIComponent(inviteId)}&email=${encodeURIComponent(normalizedAdminEmail)}&username=${encodeURIComponent(adminUsername)}`;

              const inviteBatch = writeBatch(db);
              inviteBatch.set(doc(db, 'societies', id, 'invitations', inviteId), {
                id: inviteId,
                societyId: id,
                name: adminName,
                username: adminUsername,
                email: normalizedAdminEmail,
                phone: adminPhone,
                role: 'Society Admin',
                flatNumber: '',
                designation: 'Primary Society Admin',
                inviteUrl: fallbackInviteUrl,
                invitedByUid: firebaseUser.uid,
                status: 'Pending',
                expiresAt,
                createdAt: now,
                updatedAt: now,
              });
              inviteBatch.set(doc(db, 'pendingInvites', inviteId), {
                id: inviteId,
                societyId: id,
                societyName: input.name,
                name: adminName,
                username: adminUsername,
                email: normalizedAdminEmail,
                phone: adminPhone,
                role: 'Society Admin',
                flatNumber: '',
                designation: 'Primary Society Admin',
                inviteUrl: fallbackInviteUrl,
                invitedByUid: firebaseUser.uid,
                status: 'Pending',
                expiresAt,
                createdAt: now,
                updatedAt: now,
              });
              await inviteBatch.commit().catch((err) => {
                handleFirestoreError(err, OperationType.WRITE, `pendingInvites/${inviteId}`);
              });

              // Dispatch Society Admin Portal URL email + optional SMS via backend
              const dispatchRes = await apiRequest<InviteDispatchResult>('/api/admin-invites/dispatch', {
                method: 'POST',
                body: {
                  societyId: id,
                  societyName: input.name,
                  inviteId,
                  recipientEmail: normalizedAdminEmail,
                  recipientPhone: adminPhone,
                  recipientName: adminName,
                  username: adminUsername,
                  role: 'Society Admin',
                },
              }).catch(
                (): InviteDispatchResult => ({
                  ok: true,
                  inviteUrl: fallbackInviteUrl,
                  emailStatus: 'not_configured',
                  emailMessage: 'Email server could not be reached. Copy and share the Society Admin URL directly.',
                  smsStatus: 'not_configured',
                  smsMessage: 'SMS gateway not configured.',
                  recipientEmail: normalizedAdminEmail,
                  recipientPhone: adminPhone,
                  societyName: input.name,
                  role: 'Society Admin',
                  username: adminUsername,
                })
              );
              setLastInviteDispatch(dispatchRes);
            }

            setState((prev) => ({ ...prev, activeSocietyId: id }));
          }
          logActivity('Society', `${existing ? 'Updated' : 'Onboarded'} society: ${input.name}`, id);
          notify(
            'success',
            existing ? 'Society updated' : 'Society onboarded in Firestore',
            !existing && normalizedAdminEmail && normalizedAdminEmail !== firebaseUser.email?.toLowerCase()
              ? `${input.name} · Society Admin invite issued to ${normalizedAdminEmail}`
              : input.name
          );
        })
        .catch((err) => {
          handleFirestoreError(err, OperationType.WRITE, `societies/${id}`);
          notify('error', 'Failed to save society', err instanceof Error ? err.message : 'Check Firestore rules.');
        });
    },
    [firebaseUser, state.societies, activeUser, isSuperAdmin, logActivity, notify]
  );

  const updateSocietyStatus: SocietyContextValue['updateSocietyStatus'] = useCallback(
    (societyId, status) => {
      if (!firebaseUser || !isSuperAdmin) {
        notify('error', 'Super Admin Required', 'Only the Platform Super Admin can suspend or activate a housing complex.');
        return;
      }
      const existing = state.societies.find((s) => s.id === societyId);
      if (!existing) return;
      const now = new Date().toISOString();
      const updatedRecord: Society = stripUndefined({
        ...existing,
        status,
        subscriptionStatus: status === 'Suspended' ? 'Suspended' : 'Active',
        updatedAt: now,
      } as unknown as Record<string, unknown>) as unknown as Society;

      setDoc(doc(db, 'societies', societyId), updatedRecord)
        .then(() => {
          logActivity('Platform Owner', `Changed ${existing.name} status to ${status}`, societyId);
          notify(
            status === 'Suspended' ? 'info' : 'success',
            `${existing.name} is now ${status}`,
            status === 'Suspended'
              ? 'Admin and user access for this housing complex has been paused.'
              : 'Admin and user access for this housing complex is active.'
          );
        })
        .catch((err) => {
          handleFirestoreError(err, OperationType.UPDATE, `societies/${societyId}`);
          notify('error', 'Status update failed', err instanceof Error ? err.message : 'Check Firestore rules.');
        });
    },
    [firebaseUser, isSuperAdmin, state.societies, logActivity, notify]
  );

  const deleteSociety: SocietyContextValue['deleteSociety'] = useCallback(
    (societyId) => {
      if (!firebaseUser || !isSuperAdmin) {
        notify('error', 'Super Admin Required', 'Only the Platform Super Admin can delete a housing complex.');
        return;
      }
      const existing = state.societies.find((s) => s.id === societyId);
      deleteDoc(doc(db, 'societies', societyId))
        .then(() => {
          setState((prev) => {
            const remaining = prev.societies.filter((s) => s.id !== societyId);
            if (remaining.length === 0) {
              setSuperAdminDashboardView('owner');
            }
            return {
              ...prev,
              societies: remaining,
              activeSocietyId:
                prev.activeSocietyId === societyId ? remaining[0]?.id ?? '' : prev.activeSocietyId,
            };
          });
          notify('success', 'Housing complex removed', existing?.name || societyId);
        })
        .catch((err) => {
          handleFirestoreError(err, OperationType.DELETE, `societies/${societyId}`);
          notify('error', 'Delete failed', err instanceof Error ? err.message : 'Check Firestore rules.');
        });
    },
    [firebaseUser, isSuperAdmin, state.societies, notify]
  );

  const addBlock: SocietyContextValue['addBlock'] = useCallback(
    (blockInput) => {
      if (!activeSocietyId) return;
      const now = new Date().toISOString();
      const newBlockId = generateId('blk');
      const block: Block = {
        ...blockInput,
        id: newBlockId,
        societyId: activeSocietyId,
        createdAt: now,
        updatedAt: now,
      };
      const batch = writeBatch(db);
      batch.set(doc(db, 'societies', activeSocietyId, 'blocks', newBlockId), block);

      let flatsCreated = 0;
      for (let floor = 1; floor <= block.floors; floor++) {
        for (let unit = 1; unit <= block.flatsPerFloor; unit++) {
          const flatId = generateId('flt');
          const flatNum = `${block.code}-${floor}0${unit}`;
          const flatDoc: Flat = {
            id: flatId,
            societyId: activeSocietyId,
            blockId: newBlockId,
            blockCode: block.code,
            floor,
            flatNumber: flatNum,
            configuration: unit % 2 === 0 ? '3 BHK' : '2 BHK',
            areaSqFt: unit % 2 === 0 ? 1450 : 1120,
            ownerName: 'Unassigned',
            ownerPhone: '—',
            ownerEmail: '—',
            occupancyStatus: 'Vacant',
            parkingSlot: `P${block.code}-${floor}0${unit}`,
            intercomExt: `9${floor}0${unit}`,
            occupancyHistory: [],
            createdAt: now,
            updatedAt: now,
          };
          batch.set(doc(db, 'societies', activeSocietyId, 'flats', flatId), flatDoc);
          flatsCreated += 1;
        }
      }

      batch
        .commit()
        .then(() => {
          setDoc(
            doc(db, 'societies', activeSocietyId),
            {
              ...activeSociety,
              numberOfBlocks: scopedBlocks.length + 1,
              totalFlats: scopedFlats.length + flatsCreated,
              updatedAt: now,
            },
            { merge: true }
          ).catch(() => undefined);
          logActivity('Blocks & Flats', `Added ${block.name} with ${flatsCreated} flats`);
          notify('success', 'Block saved to Firestore', `${block.name} (${flatsCreated} flats)`);
        })
        .catch((err) => {
          handleFirestoreError(err, OperationType.WRITE, `societies/${activeSocietyId}/blocks`);
          notify('error', 'Failed to create block', err instanceof Error ? err.message : 'Write denied.');
        });
    },
    [activeSocietyId, activeSociety, scopedBlocks.length, scopedFlats.length, logActivity, notify]
  );

  const saveFlat: SocietyContextValue['saveFlat'] = useCallback(
    (flatInput) => {
      const now = new Date().toISOString();
      const existing = scopedFlats.find((f) => f.id === flatInput.id);
      const record: Flat = {
        ...flatInput,
        societyId: activeSocietyId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      writeTenantDoc('flats', flatInput.id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Blocks & Flats', `Updated flat ${flatInput.flatNumber}`);
          notify('success', `Flat ${flatInput.flatNumber} updated`);
        }
      });
    },
    [activeSocietyId, scopedFlats, writeTenantDoc, logActivity, notify]
  );

  const saveResident: SocietyContextValue['saveResident'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const id = input.id || generateId('res');
      const existing = scopedResidents.find((r) => r.id === id);
      const record: Resident = {
        ...input,
        id,
        societyId: activeSocietyId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      writeTenantDoc('residents', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Residents', `${existing ? 'Updated' : 'Added'} resident ${input.name} (${input.flatNumber})`);
          notify('success', existing ? 'Resident updated' : 'Resident saved', `${input.name} — ${input.flatNumber}`);
        }
      });
    },
    [activeSocietyId, scopedResidents, writeTenantDoc, logActivity, notify]
  );

  const deleteResident = useCallback(
    (id: string) => {
      deleteTenantDoc('residents', id).then((ok) => {
        if (ok) notify('info', 'Resident record deleted');
      });
    },
    [deleteTenantDoc, notify]
  );

  const saveComplaint: SocietyContextValue['saveComplaint'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const stamp = new Date().toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
      const id = input.id || generateId('cmp');
      const existing = scopedComplaints.find((c) => c.id === id);
      const code = existing?.complaintCode || input.complaintCode || `CMP-${new Date().getFullYear()}-${scopedComplaints.length + 101}`;
      const record: Complaint = {
        ...input,
        id,
        societyId: activeSocietyId,
        complaintCode: code,
        comments: existing?.comments ?? [],
        history: [
          ...(existing?.history ?? []),
          { id: generateId('ch'), action: existing ? 'Complaint updated' : `Complaint created (${input.priority})`, performedBy: activeUser.name, timestamp: stamp },
        ],
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      writeTenantDoc('complaints', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Complaints', `${existing ? 'Updated' : 'Logged'} ${code}: ${input.title}`);
          notify('success', existing ? 'Complaint updated' : 'Complaint logged', code);
        }
      });
    },
    [activeSocietyId, scopedComplaints, activeUser.name, writeTenantDoc, logActivity, notify]
  );

  const updateComplaintStatus: SocietyContextValue['updateComplaintStatus'] = useCallback(
    (id, status, resolutionRemarks) => {
      const existing = scopedComplaints.find((c) => c.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      const stamp = new Date().toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
      const updated: Complaint = {
        ...existing,
        status,
        resolutionRemarks: resolutionRemarks ?? existing.resolutionRemarks,
        updatedAt: now,
        history: [
          ...existing.history,
          { id: generateId('ch'), action: `Status changed to ${status}`, performedBy: activeUser.name, timestamp: stamp },
        ],
      };
      writeTenantDoc('complaints', id, updated as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Complaints', `${existing.complaintCode} moved to ${status}`);
          notify('success', `Complaint marked ${status}`);
        }
      });
    },
    [scopedComplaints, activeUser.name, writeTenantDoc, logActivity, notify]
  );

  const addComplaintComment = useCallback(
    (id: string, message: string) => {
      if (!message.trim()) return;
      const existing = scopedComplaints.find((c) => c.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      const stamp = new Date().toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
      const updated: Complaint = {
        ...existing,
        updatedAt: now,
        comments: [
          ...existing.comments,
          { id: generateId('cm'), authorName: activeUser.name, authorRole: activeUser.role, message: message.trim(), timestamp: stamp },
        ],
        history: [
          ...existing.history,
          { id: generateId('ch'), action: 'Added comment', performedBy: activeUser.name, timestamp: stamp },
        ],
      };
      writeTenantDoc('complaints', id, updated as unknown as Record<string, unknown>).then((ok) => {
        if (ok) notify('success', 'Comment posted');
      });
    },
    [scopedComplaints, activeUser.name, activeUser.role, writeTenantDoc, notify]
  );

  const deleteComplaint = useCallback(
    (id: string) => {
      deleteTenantDoc('complaints', id).then((ok) => {
        if (ok) notify('info', 'Complaint deleted');
      });
    },
    [deleteTenantDoc, notify]
  );

  const saveVendor: SocietyContextValue['saveVendor'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const id = input.id || generateId('vnd');
      const existing = scopedVendors.find((v) => v.id === id);
      const record: Vendor = {
        ...input,
        id,
        societyId: activeSocietyId,
        vendorCode: existing?.vendorCode || `VND-${String(scopedVendors.length + 1).padStart(3, '0')}`,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      writeTenantDoc('vendors', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Vendors', `${existing ? 'Updated' : 'Added'} vendor ${input.name}`);
          notify('success', existing ? 'Vendor updated' : 'Vendor saved', input.name);
        }
      });
    },
    [activeSocietyId, scopedVendors, writeTenantDoc, logActivity, notify]
  );

  const deleteVendor = useCallback(
    (id: string) => {
      deleteTenantDoc('vendors', id).then((ok) => {
        if (ok) notify('info', 'Vendor removed');
      });
    },
    [deleteTenantDoc, notify]
  );

  const addWorkOrder: SocietyContextValue['addWorkOrder'] = useCallback(
    (wo) => {
      const now = new Date().toISOString();
      const id = generateId('wo');
      const record: WorkOrder = {
        ...wo,
        id,
        societyId: activeSocietyId,
        workOrderCode: `WO-${new Date().getFullYear()}-${String(scopedWorkOrders.length + 1).padStart(3, '0')}`,
        createdAt: now,
        updatedAt: now,
      };
      writeTenantDoc('workOrders', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Vendors', `Issued ${record.workOrderCode} to ${wo.vendorName}`);
          notify('success', 'Work order issued', wo.title);
        }
      });
    },
    [activeSocietyId, scopedWorkOrders.length, writeTenantDoc, logActivity, notify]
  );

  const updateWorkOrderStatus = useCallback(
    (id: string, status: WorkOrder['status']) => {
      const existing = scopedWorkOrders.find((w) => w.id === id);
      if (!existing) return;
      writeTenantDoc('workOrders', id, { ...existing, status, updatedAt: new Date().toISOString() }).then((ok) => {
        if (ok) notify('success', `Work order marked ${status}`);
      });
    },
    [scopedWorkOrders, writeTenantDoc, notify]
  );

  const saveAsset: SocietyContextValue['saveAsset'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const id = input.id || generateId('ast');
      const existing = scopedAssets.find((a) => a.id === id);
      const record: Asset = {
        ...input,
        id,
        societyId: activeSocietyId,
        assetCode: existing?.assetCode || `AST-${String(scopedAssets.length + 1).padStart(3, '0')}`,
        documents: existing?.documents ?? [],
        maintenanceHistory: existing?.maintenanceHistory ?? [],
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      writeTenantDoc('assets', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Assets', `${existing ? 'Updated' : 'Registered'} asset ${record.assetCode}: ${input.name}`);
          notify('success', existing ? 'Asset updated' : 'Asset registered', input.name);
        }
      });
    },
    [activeSocietyId, scopedAssets, writeTenantDoc, logActivity, notify]
  );

  const deleteAsset = useCallback(
    (id: string) => {
      deleteTenantDoc('assets', id).then((ok) => {
        if (ok) notify('info', 'Asset deleted');
      });
    },
    [deleteTenantDoc, notify]
  );

  const addAssetMaintenanceLog: SocietyContextValue['addAssetMaintenanceLog'] = useCallback(
    (assetId, log) => {
      const existing = scopedAssets.find((a) => a.id === assetId);
      if (!existing) return;
      const now = new Date().toISOString();
      const updated: Asset = {
        ...existing,
        updatedAt: now,
        maintenanceHistory: [{ id: generateId('amh'), date: now.slice(0, 10), ...log }, ...existing.maintenanceHistory],
      };
      writeTenantDoc('assets', assetId, updated as unknown as Record<string, unknown>).then((ok) => {
        if (ok) notify('success', 'Asset maintenance log recorded');
      });
    },
    [scopedAssets, writeTenantDoc, notify]
  );

  const saveAmc: SocietyContextValue['saveAmc'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const id = input.id || generateId('amc');
      const existing = scopedAmcs.find((a) => a.id === id);
      const record: AmcContract = {
        ...input,
        id,
        societyId: activeSocietyId,
        contractCode: existing?.contractCode || `AMC-${new Date().getFullYear()}-${String(scopedAmcs.length + 1).padStart(3, '0')}`,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      writeTenantDoc('amcs', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('AMC', `${existing ? 'Updated' : 'Created'} AMC ${record.contractCode}`);
          notify('success', existing ? 'AMC updated' : 'AMC contract created');
        }
      });
    },
    [activeSocietyId, scopedAmcs, writeTenantDoc, logActivity, notify]
  );

  const renewAmc = useCallback(
    (id: string, newEndDate: string, newAnnualValue: number) => {
      const existing = scopedAmcs.find((a) => a.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      const updated: AmcContract = {
        ...existing,
        startDate: now.slice(0, 10),
        endDate: newEndDate,
        annualValue: newAnnualValue,
        status: 'Renewed',
        updatedAt: now,
      };
      writeTenantDoc('amcs', id, updated as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('AMC', `Renewed ${existing.contractCode} until ${newEndDate}`);
          notify('success', 'AMC renewed', `Extended until ${newEndDate}`);
        }
      });
    },
    [scopedAmcs, writeTenantDoc, logActivity, notify]
  );

  const togglePmChecklistItem = useCallback(
    (pmId: string, itemId: string) => {
      const existing = scopedPMs.find((p) => p.id === pmId);
      if (!existing) return;
      const updated: PreventiveMaintenance = {
        ...existing,
        status: existing.status === 'Scheduled' || existing.status === 'Overdue' ? 'In Progress' : existing.status,
        updatedAt: new Date().toISOString(),
        checklist: existing.checklist.map((item) => (item.id === itemId ? { ...item, completed: !item.completed } : item)),
      };
      writeTenantDoc('preventiveMaintenances', pmId, updated as unknown as Record<string, unknown>);
    },
    [scopedPMs, writeTenantDoc]
  );

  const completePmVisit = useCallback(
    (pmId: string, evidenceNote: string) => {
      const existing = scopedPMs.find((p) => p.id === pmId);
      if (!existing) return;
      const now = new Date().toISOString();
      const updated: PreventiveMaintenance = {
        ...existing,
        status: 'Completed',
        lastCompletedDate: now.slice(0, 10),
        evidenceNote: evidenceNote || 'Checklist verified and signed off.',
        visitsLogged: existing.visitsLogged + 1,
        checklist: existing.checklist.map((c) => ({ ...c, completed: true })),
        updatedAt: now,
      };
      writeTenantDoc('preventiveMaintenances', pmId, updated as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Preventive Maintenance', `Completed PM visit: ${existing.title}`);
          notify('success', 'Preventive maintenance completed');
        }
      });
    },
    [scopedPMs, writeTenantDoc, logActivity, notify]
  );

  const addPmSchedule: SocietyContextValue['addPmSchedule'] = useCallback(
    (pm) => {
      const now = new Date().toISOString();
      const id = generateId('pm');
      const record: PreventiveMaintenance = {
        ...pm,
        id,
        societyId: activeSocietyId,
        scheduleCode: `PM-${new Date().getFullYear()}-${String(scopedPMs.length + 1).padStart(3, '0')}`,
        visitsLogged: 0,
        createdAt: now,
        updatedAt: now,
      };
      writeTenantDoc('preventiveMaintenances', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Preventive Maintenance', `Scheduled ${record.title}`);
          notify('success', 'Maintenance schedule saved', pm.title);
        }
      });
    },
    [activeSocietyId, scopedPMs.length, writeTenantDoc, logActivity, notify]
  );

  const toggleGuardAttendance = useCallback(
    (guardId: string) => {
      const existing = scopedGuards.find((g) => g.id === guardId);
      if (!existing) return;
      const nextStatus = existing.attendanceStatus === 'On Duty' ? 'Off Duty' : 'On Duty';
      const updated: SecurityGuard = {
        ...existing,
        attendanceStatus: nextStatus,
        checkedInAt: nextStatus === 'On Duty' ? new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : existing.checkedInAt,
        updatedAt: new Date().toISOString(),
      };
      writeTenantDoc('guards', guardId, updated as unknown as Record<string, unknown>).then((ok) => {
        if (ok) notify('success', 'Guard duty status updated');
      });
    },
    [scopedGuards, writeTenantDoc, notify]
  );

  const togglePatrolCheckpoint = useCallback(
    (checkpointId: string) => {
      const existing = scopedPatrols.find((p) => p.id === checkpointId);
      if (!existing) return;
      const updated = {
        ...existing,
        checked: !existing.checked,
        checkedBy: !existing.checked ? activeUser.name : '',
        checkedAt: !existing.checked ? new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '',
        updatedAt: new Date().toISOString(),
      };
      writeTenantDoc('patrolCheckpoints', checkpointId, updated as unknown as Record<string, unknown>);
    },
    [scopedPatrols, activeUser.name, writeTenantDoc]
  );

  const addSecurityIncident: SocietyContextValue['addSecurityIncident'] = useCallback(
    (inc) => {
      const now = new Date().toISOString();
      const id = generateId('inc');
      const record: SecurityIncident = {
        ...inc,
        id,
        societyId: activeSocietyId,
        incidentCode: `INC-${new Date().getFullYear()}-${String(scopedIncidents.length + 1).padStart(3, '0')}`,
        createdAt: now,
        updatedAt: now,
      };
      writeTenantDoc('incidents', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Security', `Logged incident ${record.incidentCode} at ${inc.location}`);
          notify('success', 'Security incident logged');
        }
      });
    },
    [activeSocietyId, scopedIncidents.length, writeTenantDoc, logActivity, notify]
  );

  const resolveSecurityIncident = useCallback(
    (id: string, actionTaken: string) => {
      const existing = scopedIncidents.find((i) => i.id === id);
      if (!existing) return;
      writeTenantDoc('incidents', id, {
        ...existing,
        status: 'Resolved',
        actionTaken: actionTaken || existing.actionTaken,
        updatedAt: new Date().toISOString(),
      }).then((ok) => {
        if (ok) notify('success', 'Incident marked resolved');
      });
    },
    [scopedIncidents, writeTenantDoc, notify]
  );

  const addShiftHandover: SocietyContextValue['addShiftHandover'] = useCallback(
    (ho) => {
      const now = new Date().toISOString();
      const id = generateId('ho');
      writeTenantDoc('handovers', id, { ...ho, id, societyId: activeSocietyId, createdAt: now, updatedAt: now }).then((ok) => {
        if (ok) {
          logActivity('Security', `Recorded shift handover ${ho.fromShift} -> ${ho.toShift}`);
          notify('success', 'Shift handover logged');
        }
      });
    },
    [activeSocietyId, writeTenantDoc, logActivity, notify]
  );

  const addVisitor: SocietyContextValue['addVisitor'] = useCallback(
    (vis) => {
      const now = new Date().toISOString();
      const id = generateId('vis');
      const passCode = `GP-${Math.floor(100000 + Math.random() * 900000)}`;
      const record: VisitorRecord = {
        ...vis,
        id,
        societyId: activeSocietyId,
        passCode,
        createdAt: now,
        updatedAt: now,
      };
      writeTenantDoc('visitors', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Visitors', `${vis.status === 'Expected' ? 'Pre-approved' : 'Checked in'} ${vis.visitorName} for Flat ${vis.visitingFlat}`);
          notify('success', vis.status === 'Expected' ? 'Visitor pre-approved' : 'Visitor entry recorded', `Pass Code: ${passCode}`);

          // Dispatch notification through Central Notification Engine (WhatsApp -> SMS fallback -> In-App)
          const flatResident = scopedResidents.find((r) => r.flatNumber === vis.visitingFlat);
          apiRequest('/api/notifications/dispatch', {
            method: 'POST',
            body: {
              societyId: activeSocietyId,
              eventType: 'visitor_arrival',
              recipientPhone: flatResident?.phone,
              templateName: vis.status === 'Expected' ? 'visitor_pre_approved' : 'visitor_arrival_alert',
              variables: {
                visitorName: vis.visitorName,
                flatNumber: vis.visitingFlat,
                passCode,
                gateName: vis.gateName,
              },
              title: `Visitor ${vis.visitorName} (${vis.category}) — Flat ${vis.visitingFlat}`,
              body: `Pass Code ${passCode} at ${vis.gateName}. Purpose: ${vis.purpose}`,
              idempotencyKey: `visitor:${id}`,
            },
          }).catch(() => undefined);
        }
      });
    },
    [activeSocietyId, scopedResidents, writeTenantDoc, logActivity, notify]
  );

  const updateVisitorStatus: SocietyContextValue['updateVisitorStatus'] = useCallback(
    (id, action) => {
      const existing = scopedVisitors.find((v) => v.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      const stamp = new Date().toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
      let updated: VisitorRecord = { ...existing, updatedAt: now };
      if (action === 'checkin') updated = { ...updated, status: 'Inside', entryTime: stamp };
      else if (action === 'checkout') updated = { ...updated, status: 'Exited', exitTime: stamp };
      else if (action === 'approve') updated = { ...updated, residentApproval: 'Approved' };
      else updated = { ...updated, residentApproval: 'Denied', status: 'Exited', exitTime: stamp };

      writeTenantDoc('visitors', id, updated as unknown as Record<string, unknown>).then((ok) => {
        if (ok) notify('success', `Visitor status updated (${action})`);
      });
    },
    [scopedVisitors, writeTenantDoc, notify]
  );

  const generateMonthlyInvoices: SocietyContextValue['generateMonthlyInvoices'] = useCallback(
    (billingMonth, dueDate, baseRatePerSqFt, sinkingFund, waterCharge, parkingCharge) => {
      if (!activeSocietyId) return 0;
      const now = new Date().toISOString();
      const existingFlatNums = new Set(
        scopedInvoices.filter((i) => i.billingMonth === billingMonth).map((i) => i.flatNumber)
      );
      const batch = writeBatch(db);
      let count = 0;
      for (const flat of scopedFlats) {
        if (existingFlatNums.has(flat.flatNumber)) continue;
        const id = generateId('inv');
        const base = Math.round(flat.areaSqFt * baseRatePerSqFt);
        const total = base + sinkingFund + waterCharge + parkingCharge;
        const inv: MaintenanceInvoice = {
          id,
          societyId: activeSocietyId,
          invoiceNumber: `INV-${billingMonth.slice(0, 3).toUpperCase()}-${flat.flatNumber}`,
          flatNumber: flat.flatNumber,
          residentName: flat.currentTenantName || flat.ownerName,
          billingMonth,
          chargeHeads: [
            { label: `Maintenance (${flat.areaSqFt} sq.ft × ₹${baseRatePerSqFt})`, amount: base },
            { label: 'Sinking Fund Contribution', amount: sinkingFund },
            { label: 'Water & STP Utility Share', amount: waterCharge },
            { label: 'Covered Parking Maintenance', amount: parkingCharge },
          ],
          additionalCharges: 0,
          lateFee: 0,
          totalAmount: total,
          amountPaid: 0,
          dueDate,
          status: 'Pending',
          createdAt: now,
          updatedAt: now,
        };
        batch.set(doc(db, 'societies', activeSocietyId, 'invoices', id), inv);
        count += 1;
      }
      if (count === 0) {
        notify('info', 'No new invoices generated', scopedFlats.length === 0 ? 'Add blocks and flats first.' : `All flats already billed for ${billingMonth}.`);
        return 0;
      }
      batch
        .commit()
        .then(() => {
          logActivity('Billing', `Generated ${count} invoices for ${billingMonth}`);
          notify('success', `Generated ${count} invoices in Firestore`, billingMonth);
        })
        .catch((err) => {
          handleFirestoreError(err, OperationType.WRITE, `societies/${activeSocietyId}/invoices`);
          notify('error', 'Invoice generation failed', err instanceof Error ? err.message : 'Write denied.');
        });
      return count;
    },
    [activeSocietyId, scopedFlats, scopedInvoices, logActivity, notify]
  );

  const recordInvoicePayment: SocietyContextValue['recordInvoicePayment'] = useCallback(
    (invoiceId, amount, mode, paymentMeta) => {
      const inv = scopedInvoices.find((i) => i.id === invoiceId);
      if (!inv || !activeSocietyId) return;
      const now = new Date().toISOString();
      const newPaid = Math.min(inv.totalAmount, inv.amountPaid + amount);
      const fullyPaid = newPaid >= inv.totalAmount;
      const receiptNo = inv.receiptNumber ?? `RCP-${Date.now().toString().slice(-6)}`;

      const batch = writeBatch(db);
      const updatedInv: MaintenanceInvoice = {
        ...inv,
        amountPaid: newPaid,
        paidDate: now.slice(0, 10),
        paymentMode: mode,
        razorpayOrderId: paymentMeta?.razorpayOrderId ?? inv.razorpayOrderId,
        razorpayPaymentId: paymentMeta?.razorpayPaymentId ?? inv.razorpayPaymentId,
        receiptNumber: receiptNo,
        status: fullyPaid ? 'Paid' : 'Partial',
        updatedAt: now,
      };
      batch.set(doc(db, 'societies', activeSocietyId, 'invoices', invoiceId), updatedInv);

      const txnId = generateId('txn');
      const txn: FinancialTransaction = {
        id: txnId,
        societyId: activeSocietyId,
        voucherNumber: `RV-${Date.now().toString().slice(-5)}`,
        date: now.slice(0, 10),
        type: 'Income',
        category: 'Maintenance Collection',
        description: `Maintenance payment for ${inv.invoiceNumber} (Flat ${inv.flatNumber})`,
        partyName: inv.residentName,
        accountName: 'HDFC Operating A/C',
        amount,
        financialYear: 'FY 2026-27',
        referenceNote: `${mode} · ${receiptNo}${paymentMeta?.razorpayPaymentId ? ` · ${paymentMeta.razorpayPaymentId}` : ''}`,
        approvedBy: activeUser.name,
        createdAt: now,
        updatedAt: now,
      };
      batch.set(doc(db, 'societies', activeSocietyId, 'transactions', txnId), txn);

      batch
        .commit()
        .then(() => {
          logActivity('Billing', `Recorded payment for ${inv.flatNumber} (${receiptNo})`);
          notify('success', 'Payment recorded in Firestore', `Receipt ${receiptNo} posted to Income Register.`);
        })
        .catch((err) => {
          handleFirestoreError(err, OperationType.WRITE, `societies/${activeSocietyId}/invoices/${invoiceId}`);
          notify('error', 'Failed to record payment', err instanceof Error ? err.message : 'Write denied.');
        });
    },
    [activeSocietyId, scopedInvoices, activeUser.name, logActivity, notify]
  );

  const addFinancialTransaction: SocietyContextValue['addFinancialTransaction'] = useCallback(
    (txn) => {
      const now = new Date().toISOString();
      const id = generateId('txn');
      const prefix = txn.type === 'Income' ? 'RV' : 'PV';
      const voucherNumber = `${prefix}-${Date.now().toString().slice(-6)}`;
      writeTenantDoc('transactions', id, { ...txn, id, societyId: activeSocietyId, voucherNumber, createdAt: now, updatedAt: now }).then((ok) => {
        if (ok) {
          logActivity('Financials', `Posted ${txn.type} voucher ${voucherNumber}`);
          notify('success', `${txn.type} entry saved`, voucherNumber);
        }
      });
    },
    [activeSocietyId, writeTenantDoc, logActivity, notify]
  );

  const addFacilityBooking: SocietyContextValue['addFacilityBooking'] = useCallback(
    (booking) => {
      const conflict = scopedBookings.find(
        (b) =>
          b.facility === booking.facility &&
          b.date === booking.date &&
          b.timeSlot === booking.timeSlot &&
          b.status !== 'Rejected' &&
          b.status !== 'Cancelled'
      );
      if (conflict) {
        notify('error', 'Booking conflict detected', `${booking.facility} is already reserved for ${booking.date} (${booking.timeSlot}).`);
        return { ok: false, error: 'Selected date and time slot is already booked.' };
      }
      const now = new Date().toISOString();
      const id = generateId('bkg');
      const record: FacilityBooking = {
        ...booking,
        id,
        societyId: activeSocietyId,
        bookingCode: `BKG-${new Date().getFullYear()}-${String(scopedBookings.length + 1).padStart(3, '0')}`,
        createdAt: now,
        updatedAt: now,
      };
      writeTenantDoc('bookings', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Facilities', `Booked ${booking.facility} for Flat ${booking.flatNumber} on ${booking.date}`);
          notify('success', 'Facility booking saved', record.bookingCode);
        }
      });
      return { ok: true };
    },
    [activeSocietyId, scopedBookings, writeTenantDoc, logActivity, notify]
  );

  const updateBookingStatus = useCallback(
    (id: string, status: FacilityBooking['status']) => {
      const existing = scopedBookings.find((b) => b.id === id);
      if (!existing) return;
      writeTenantDoc('bookings', id, { ...existing, status, updatedAt: new Date().toISOString() }).then((ok) => {
        if (ok) notify('success', `Booking marked ${status}`);
      });
    },
    [scopedBookings, writeTenantDoc, notify]
  );

  const saveAnnouncement: SocietyContextValue['saveAnnouncement'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const id = input.id || generateId('ann');
      const existing = scopedAnnouncements.find((a) => a.id === id);
      const record: Announcement = {
        ...input,
        id,
        societyId: activeSocietyId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      writeTenantDoc('announcements', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Announcements', `${existing ? 'Updated' : 'Published'} notice: ${input.title}`);
          notify('success', existing ? 'Notice updated' : 'Announcement published', input.title);
        }
      });
    },
    [activeSocietyId, scopedAnnouncements, writeTenantDoc, logActivity, notify]
  );

  const deleteAnnouncement = useCallback(
    (id: string) => {
      deleteTenantDoc('announcements', id).then((ok) => {
        if (ok) notify('info', 'Announcement deleted');
      });
    },
    [deleteTenantDoc, notify]
  );

  const saveMeeting: SocietyContextValue['saveMeeting'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const id = input.id || generateId('mtg');
      const existing = scopedMeetings.find((m) => m.id === id);
      const record: SocietyMeeting = {
        ...input,
        id,
        societyId: activeSocietyId,
        meetingCode: existing?.meetingCode || `MTG-${new Date().getFullYear()}-${String(scopedMeetings.length + 1).padStart(3, '0')}`,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      writeTenantDoc('meetings', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Meetings', `${existing ? 'Updated' : 'Scheduled'} meeting: ${input.title}`);
          notify('success', existing ? 'Meeting updated' : 'Meeting saved', input.title);
        }
      });
    },
    [activeSocietyId, scopedMeetings, writeTenantDoc, logActivity, notify]
  );

  const toggleMeetingActionItem = useCallback(
    (meetingId: string, itemId: string) => {
      const existing = scopedMeetings.find((m) => m.id === meetingId);
      if (!existing) return;
      const updated: SocietyMeeting = {
        ...existing,
        updatedAt: new Date().toISOString(),
        actionItems: existing.actionItems.map((a) => (a.id === itemId ? { ...a, completed: !a.completed } : a)),
      };
      writeTenantDoc('meetings', meetingId, updated as unknown as Record<string, unknown>);
    },
    [scopedMeetings, writeTenantDoc]
  );

  const createInvitation: SocietyContextValue['createInvitation'] = useCallback(
    async (invite) => {
      const targetSocietyId = invite.societyId || activeSocietyId;
      if (!targetSocietyId || !firebaseUser) return null;
      const targetSociety =
        state.societies.find((s) => s.id === targetSocietyId) ?? activeSociety;
      const targetSocietyName = targetSociety.name || 'Assigned Society';
      const now = new Date().toISOString();
      if (invite.role === 'Platform Super Admin') {
        notify('error', 'Privileged role restricted', 'Platform Super Admin cannot be assigned via society invitations.');
        return null;
      }
      const id = generateId('invt');
      const normalizedEmail = invite.email.trim().toLowerCase();
      const normalizedPhone = (invite.phone || '').trim();
      const normalizedName = (invite.name || normalizedEmail.split('@')[0] || 'Society Member').trim();
      const normalizedUsername = (invite.username || normalizedEmail.split('@')[0] || 'member')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '');
      const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      const origin = typeof window !== 'undefined' ? window.location.origin : CANONICAL_APP_ORIGIN;
      const fallbackInviteUrl = `${origin}/?society=${encodeURIComponent(targetSocietyId)}&invite=${encodeURIComponent(id)}&email=${encodeURIComponent(normalizedEmail)}&username=${encodeURIComponent(normalizedUsername)}`;

      const record: SocietyInvitation = {
        id,
        societyId: targetSocietyId,
        name: normalizedName,
        username: normalizedUsername,
        email: normalizedEmail,
        phone: normalizedPhone,
        role: invite.role,
        flatNumber: invite.flatNumber || '',
        designation: invite.designation || invite.role,
        inviteUrl: fallbackInviteUrl,
        invitedByUid: firebaseUser.uid,
        status: 'Pending',
        expiresAt,
        createdAt: now,
        updatedAt: now,
      };
      const pendingRecord: PendingInvite = {
        id,
        societyId: targetSocietyId,
        societyName: targetSocietyName,
        name: normalizedName,
        username: normalizedUsername,
        email: normalizedEmail,
        phone: normalizedPhone,
        role: invite.role,
        flatNumber: invite.flatNumber || '',
        designation: invite.designation || invite.role,
        inviteUrl: fallbackInviteUrl,
        invitedByUid: firebaseUser.uid,
        status: 'Pending',
        expiresAt,
        createdAt: now,
        updatedAt: now,
      };
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'societies', targetSocietyId, 'invitations', id), record);
        batch.set(doc(db, 'pendingInvites', id), pendingRecord);
        await batch.commit();

        const dispatchRes = await apiRequest<InviteDispatchResult>('/api/admin-invites/dispatch', {
          method: 'POST',
          body: {
            societyId: targetSocietyId,
            societyName: targetSocietyName,
            inviteId: id,
            recipientEmail: normalizedEmail,
            recipientPhone: normalizedPhone,
            recipientName: normalizedName,
            username: normalizedUsername,
            role: invite.role,
          },
        }).catch(
          (): InviteDispatchResult => ({
            ok: true,
            inviteUrl: fallbackInviteUrl,
            emailStatus: 'not_configured',
            emailMessage: 'Email server could not be reached. Copy and share the Society Admin URL directly.',
            smsStatus: 'not_configured',
            smsMessage: 'SMS gateway not configured.',
            recipientEmail: normalizedEmail,
            recipientPhone: normalizedPhone,
            societyName: targetSocietyName,
            role: invite.role,
            username: normalizedUsername,
          })
        );

        setLastInviteDispatch(dispatchRes);
        logActivity('Users', `Created ${record.role} account invitation for ${record.email} (${normalizedUsername})`, targetSocietyId);
        notify(
          'success',
          dispatchRes.emailStatus === 'sent' ? 'User account created & email sent' : 'User account & Portal URL created',
          `${record.email} (${record.role}) in ${targetSocietyName}`
        );
        return dispatchRes;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `societies/${targetSocietyId}/invitations/${id}`);
        notify('error', 'Failed to create user account', err instanceof Error ? err.message : 'Insufficient permissions.');
        return null;
      }
    },
    [activeSocietyId, state.societies, activeSociety, firebaseUser, logActivity, notify]
  );

  const updateSocietyMember: SocietyContextValue['updateSocietyMember'] = useCallback(
    async (memberUid, updates, societyIdOverride) => {
      const targetSid = societyIdOverride || activeSocietyId;
      if (!targetSid || !firebaseUser) return false;
      if (!isSuperAdmin && activeUser.role !== 'Society Admin') {
        notify('error', 'Permission Denied', 'Only Platform Super Admin or Society Admin can update society members.');
        return false;
      }
      if (memberUid === firebaseUser.uid) {
        notify('error', 'Action Restricted', 'You cannot modify your own active session role or status here.');
        return false;
      }
      if (updates.role === 'Platform Super Admin') {
        notify('error', 'Privileged Role Restricted', 'Platform Super Admin cannot be assigned to a society member.');
        return false;
      }
      const existing = state.users.find((u) => u.id === memberUid || (u as unknown as { uid?: string }).uid === memberUid);
      if (!existing) {
        notify('error', 'Member not found', 'Refresh the page and try again.');
        return false;
      }
      if (existing.role === 'Platform Super Admin') {
        notify('error', 'Protected Account', 'Platform Super Admin membership cannot be modified from society user management.');
        return false;
      }
      const now = new Date().toISOString();
      const memberDocId = (existing as unknown as { uid?: string }).uid || existing.id;
      const nextRole = updates.role ?? existing.role;
      const payload = stripUndefined({
        id: memberDocId,
        uid: memberDocId,
        societyId: targetSid,
        name: existing.name,
        username: existing.username,
        email: existing.email,
        phone: existing.phone,
        role: nextRole,
        membershipStatus: updates.membershipStatus ?? existing.membershipStatus,
        flatNumber: updates.flatNumber !== undefined ? updates.flatNumber : existing.flatNumber,
        vendorId: existing.vendorId,
        designation: updates.designation !== undefined ? updates.designation : (updates.role ? nextRole : existing.designation),
        lastActive: existing.lastActive,
        createdAt: existing.createdAt,
        updatedAt: now,
      } as Record<string, unknown>);
      try {
        await setDoc(doc(db, 'societies', targetSid, 'members', memberDocId), payload);
        logActivity('Users', `Updated ${existing.name} (${existing.email}) — Role: ${nextRole}, Status: ${String(payload.membershipStatus)}`, targetSid);
        notify('success', 'Society user updated', `${existing.name} is now ${nextRole} (${String(payload.membershipStatus)}).`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `societies/${targetSid}/members/${memberDocId}`);
        notify('error', 'Update failed', err instanceof Error ? err.message : 'Insufficient permissions.');
        return false;
      }
    },
    [activeSocietyId, firebaseUser, isSuperAdmin, activeUser.role, state.users, logActivity, notify]
  );

  const deleteSocietyMember: SocietyContextValue['deleteSocietyMember'] = useCallback(
    async (memberUid, societyIdOverride) => {
      const targetSid = societyIdOverride || activeSocietyId;
      if (!targetSid || !firebaseUser) return false;
      if (!isSuperAdmin && activeUser.role !== 'Society Admin') {
        notify('error', 'Permission Denied', 'Only Platform Super Admin or Society Admin can delete society users.');
        return false;
      }
      if (memberUid === firebaseUser.uid) {
        notify('error', 'Action Restricted', 'You cannot delete your own active account.');
        return false;
      }
      const existing = state.users.find((u) => u.id === memberUid || (u as unknown as { uid?: string }).uid === memberUid);
      if (existing?.role === 'Platform Super Admin') {
        notify('error', 'Protected Account', 'Platform Super Admin account cannot be removed.');
        return false;
      }
      const memberDocId = (existing as unknown as { uid?: string })?.uid || memberUid;
      const now = new Date().toISOString();
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'societies', targetSid, 'members', memberDocId));
        batch.update(doc(db, 'societies', targetSid), {
          memberUids: arrayRemove(memberDocId),
          updatedAt: now,
        });
        await batch.commit();

        // Also clean up any matching society invitations for this email so the removed user cannot re-claim access
        if (existing?.email) {
          const matchingInvites = scopedInvitations.filter(
            (inv) => inv.email.toLowerCase() === existing.email.toLowerCase()
          );
          for (const inv of matchingInvites) {
            await deleteDoc(doc(db, 'societies', targetSid, 'invitations', inv.id)).catch(() => undefined);
            await deleteDoc(doc(db, 'pendingInvites', inv.id)).catch(() => undefined);
          }
        }

        logActivity(
          'Users',
          `Deleted ${existing?.role || 'user'} ${existing?.name || memberDocId} (${existing?.email || memberDocId}) from society`,
          targetSid
        );
        notify(
          'success',
          'User removed from society',
          `${existing?.name || memberDocId} no longer has access to this housing complex.`
        );
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `societies/${targetSid}/members/${memberDocId}`);
        notify('error', 'Delete failed', err instanceof Error ? err.message : 'Insufficient permissions.');
        return false;
      }
    },
    [activeSocietyId, firebaseUser, isSuperAdmin, activeUser.role, state.users, scopedInvitations, logActivity, notify]
  );

  const acceptPendingInvite = useCallback(
    async (invite: PendingInvite) => {
      if (!firebaseUser || !firebaseUser.email) return;
      const now = new Date().toISOString();
      try {
        const memberName =
          firebaseUser.displayName || invite.name || firebaseUser.email.split('@')[0] || 'Society Member';
        const memberPhone = firebaseUser.phoneNumber || invite.phone || '';
        const memberUsername = invite.username || firebaseUser.email.split('@')[0] || '';
        const batch = writeBatch(db);
        batch.set(doc(db, 'societies', invite.societyId, 'members', firebaseUser.uid), {
          id: firebaseUser.uid,
          uid: firebaseUser.uid,
          societyId: invite.societyId,
          name: memberName,
          username: memberUsername,
          email: firebaseUser.email.toLowerCase(),
          phone: memberPhone,
          role: invite.role,
          membershipStatus: 'Active',
          flatNumber: invite.flatNumber || '',
          designation: invite.designation || invite.role,
          inviteId: invite.id,
          lastActive: now,
          createdAt: now,
          updatedAt: now,
        });
        batch.update(doc(db, 'societies', invite.societyId), {
          memberUids: arrayUnion(firebaseUser.uid),
          lastJoinedInviteId: invite.id,
          updatedAt: now,
        });
        batch.update(doc(db, 'pendingInvites', invite.id), {
          status: 'Accepted',
          acceptedByUid: firebaseUser.uid,
          updatedAt: now,
        });
        await batch.commit();

        if (memberUsername) {
          apiRequest('/api/auth/register-username', {
            method: 'POST',
            body: {
              username: memberUsername,
              phone: memberPhone,
              societyId: invite.societyId,
              role: invite.role,
            },
          }).catch(() => undefined);
        }

        setState((prev) => ({ ...prev, activeSocietyId: invite.societyId }));
        setActiveSection('dashboard');
        notify('success', `Welcome to ${invite.societyName}`, `You joined as ${invite.role}. Your workspace is strictly isolated to this society.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `pendingInvites/${invite.id}`);
        notify('error', 'Could not accept invitation', err instanceof Error ? err.message : 'Please ask your Society Admin to re-issue the invitation.');
      }
    },
    [firebaseUser, notify]
  );

  const revokeInvitation = useCallback(
    async (inviteId: string, societyIdOverride?: string) => {
      const targetSid = societyIdOverride || activeSocietyId;
      if (!targetSid) return;
      try {
        await deleteDoc(doc(db, 'societies', targetSid, 'invitations', inviteId));
        await deleteDoc(doc(db, 'pendingInvites', inviteId)).catch(() => undefined);
        logActivity('Users', `Deleted society user invitation ${inviteId}`, targetSid);
        notify('info', 'User invitation deleted', 'The recipient can no longer join using that invitation.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `societies/${targetSid}/invitations/${inviteId}`);
        notify('error', 'Could not delete invitation', err instanceof Error ? err.message : 'Insufficient permissions.');
      }
    },
    [activeSocietyId, logActivity, notify]
  );

  const addDemoUser: SocietyContextValue['addDemoUser'] = useCallback(
    (userInput) => {
      if (!activeSocietyId) return;
      createInvitation({
        name: userInput.name,
        username: userInput.username,
        email: userInput.email,
        phone: userInput.phone,
        role: userInput.role,
        flatNumber: userInput.flatNumber,
        designation: userInput.designation,
      });
    },
    [activeSocietyId, createInvitation]
  );

  const uploadSocietyDocument: SocietyContextValue['uploadSocietyDocument'] = useCallback(
    async ({ category, entityId, file }) => {
      if (!activeSocietyId || !firebaseUser) {
        notify('error', 'Upload unavailable', 'Select a society first.');
        return null;
      }
      try {
        const uploaded = await uploadPrivateSocietyDocument({
          societyId: activeSocietyId,
          category,
          entityId,
          file,
        });
        const now = new Date().toISOString();
        const docId = generateId('doc');
        const record: SocietyDocumentRecord = {
          id: docId,
          societyId: activeSocietyId,
          category,
          entityId,
          fileName: uploaded.fileName,
          originalName: file.name,
          storagePath: uploaded.storagePath,
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
          uploadedByUid: firebaseUser.uid,
          uploadedByName: activeUser.name,
          createdAt: now,
          updatedAt: now,
        };
        await writeTenantDoc('documents', docId, record as unknown as Record<string, unknown>);
        logActivity('Documents', `Uploaded private file ${file.name} (${category})`);
        notify('success', 'Private document uploaded', file.name);
        return record;
      } catch (err) {
        notify('error', 'File upload rejected', err instanceof Error ? err.message : 'Check file type and size.');
        return null;
      }
    },
    [activeSocietyId, firebaseUser, activeUser.name, writeTenantDoc, logActivity, notify]
  );

  // =========================================================================
  // MYGATE EXTENSIONS (DAILY HELP, PARCELS/PASSES, VEHICLES, COMMUNITY, SOS)
  // =========================================================================
  const saveDailyHelp: SocietyContextValue['saveDailyHelp'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const id = input.id || generateId('hlp');
      const existing = scopedDailyHelp.find((s) => s.id === id);
      const passCode = existing?.passCode || input.passCode || `${Math.floor(100000 + Math.random() * 900000)}`;
      const record: DailyHelpStaff = {
        ...input,
        id,
        societyId: activeSocietyId,
        passCode,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      writeTenantDoc('dailyHelp', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Daily Help', `${existing ? 'Updated' : 'Registered'} ${input.category}: ${input.name} (Pass ${passCode})`);
          notify('success', existing ? 'Staff profile updated' : 'Daily Help registered', `${input.name} · Gate Pass ${passCode}`);
        }
      });
    },
    [activeSocietyId, scopedDailyHelp, writeTenantDoc, logActivity, notify]
  );

  const toggleDailyHelpEntry = useCallback(
    (staffId: string) => {
      const existing = scopedDailyHelp.find((s) => s.id === staffId);
      if (!existing) return;
      const now = new Date().toISOString();
      const stamp = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      const entering = existing.insideStatus !== 'Inside';
      const updated: DailyHelpStaff = {
        ...existing,
        insideStatus: entering ? 'Inside' : 'Outside',
        lastEntryTime: entering ? stamp : existing.lastEntryTime,
        lastExitTime: !entering ? stamp : existing.lastExitTime,
        attendanceDaysThisMonth: entering ? existing.attendanceDaysThisMonth + 1 : existing.attendanceDaysThisMonth,
        updatedAt: now,
      };
      writeTenantDoc('dailyHelp', staffId, updated as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Daily Help', `${existing.name} (${existing.category}) ${entering ? 'entered campus' : 'exited campus'} at ${stamp}`);
          notify('success', entering ? 'Daily Help Checked In' : 'Daily Help Checked Out', `${existing.name} · ${stamp}`);
        }
      });
    },
    [scopedDailyHelp, writeTenantDoc, logActivity, notify]
  );

  const assignFlatToDailyHelp = useCallback(
    (staffId: string, flatNumber: string) => {
      const existing = scopedDailyHelp.find((s) => s.id === staffId);
      if (!existing || !flatNumber.trim()) return;
      const normalized = flatNumber.trim().toUpperCase();
      const exists = existing.assignedFlats.includes(normalized);
      const nextFlats = exists
        ? existing.assignedFlats.filter((f) => f !== normalized)
        : [...existing.assignedFlats, normalized].slice(0, 40);
      writeTenantDoc('dailyHelp', staffId, {
        ...existing,
        assignedFlats: nextFlats,
        updatedAt: new Date().toISOString(),
      }).then((ok) => {
        if (ok) notify('success', exists ? 'Removed from flat' : 'Added to flat', `${existing.name} · Flat ${normalized}`);
      });
    },
    [scopedDailyHelp, writeTenantDoc, notify]
  );

  const rateDailyHelp = useCallback(
    (staffId: string, stars: number) => {
      const existing = scopedDailyHelp.find((s) => s.id === staffId);
      if (!existing) return;
      const count = (existing.ratingCount || 0) + 1;
      const avg = Number((((existing.rating * (existing.ratingCount || 0)) + stars) / count).toFixed(1));
      writeTenantDoc('dailyHelp', staffId, {
        ...existing,
        rating: avg,
        ratingCount: count,
        updatedAt: new Date().toISOString(),
      }).then((ok) => {
        if (ok) notify('success', 'Rating submitted', `${existing.name} is now rated ${avg}/5`);
      });
    },
    [scopedDailyHelp, writeTenantDoc, notify]
  );

  const deleteDailyHelp = useCallback(
    (staffId: string) => {
      deleteTenantDoc('dailyHelp', staffId).then((ok) => {
        if (ok) notify('info', 'Daily Help profile removed');
      });
    },
    [deleteTenantDoc, notify]
  );

  const addParcelOrPass: SocietyContextValue['addParcelOrPass'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const id = generateId('pas');
      const prefix =
        input.passType === 'Parcel Desk'
          ? 'PCL'
          : input.passType === 'Leave at Gate'
            ? 'DLV'
            : input.passType === 'Child Exit Approval'
              ? 'CHD'
              : 'MGP';
      const passCode = `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
      const record: ParcelOrGatePass = {
        ...input,
        id,
        societyId: activeSocietyId,
        passCode,
        createdAt: now,
        updatedAt: now,
      };
      writeTenantDoc('parcelsAndPasses', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Gate Passes', `Created ${input.passType} (${passCode}) for Flat ${input.flatNumber}`);
          notify('success', `${input.passType} created`, `Pass / Pickup OTP: ${passCode}`);
        }
      });
    },
    [activeSocietyId, writeTenantDoc, logActivity, notify]
  );

  const updateParcelOrPassStatus = useCallback(
    (id: string, status: ParcelOrGatePass['status']) => {
      const existing = scopedParcelsAndPasses.find((p) => p.id === id);
      if (!existing) return;
      writeTenantDoc('parcelsAndPasses', id, {
        ...existing,
        status,
        updatedAt: new Date().toISOString(),
      }).then((ok) => {
        if (ok) {
          logActivity('Gate Passes', `${existing.passCode} marked ${status}`);
          notify('success', `Updated to ${status}`, existing.passCode);
        }
      });
    },
    [scopedParcelsAndPasses, writeTenantDoc, logActivity, notify]
  );

  const saveVehicle: SocietyContextValue['saveVehicle'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const id = input.id || generateId('veh');
      const existing = scopedVehicles.find((v) => v.id === id);
      const record: SocietyVehicle = {
        ...input,
        id,
        societyId: activeSocietyId,
        registrationNumber: input.registrationNumber.trim().toUpperCase(),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      writeTenantDoc('vehicles', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Vehicles', `${existing ? 'Updated' : 'Registered'} vehicle ${record.registrationNumber} (Flat ${record.flatNumber})`);
          notify('success', existing ? 'Vehicle updated' : 'Vehicle registered', record.registrationNumber);
        }
      });
    },
    [activeSocietyId, scopedVehicles, writeTenantDoc, logActivity, notify]
  );

  const flagWrongParking = useCallback(
    (vehicleId: string, note: string) => {
      const existing = scopedVehicles.find((v) => v.id === vehicleId);
      if (!existing) return;
      const now = new Date().toISOString();
      writeTenantDoc('vehicles', vehicleId, {
        ...existing,
        wrongParkingAlertsCount: (existing.wrongParkingAlertsCount || 0) + 1,
        lastAlertNote: note.trim() || 'Wrong parking alert sent via HousingPilot',
        updatedAt: now,
      }).then((ok) => {
        if (ok) {
          logActivity('Vehicles', `Wrong-parking alert logged for ${existing.registrationNumber} (Flat ${existing.flatNumber})`);
          notify('success', 'Wrong-Parking Alert Sent', `Notified owner of ${existing.registrationNumber} without exposing private phone.`);
        }
      });
    },
    [scopedVehicles, writeTenantDoc, logActivity, notify]
  );

  const deleteVehicle = useCallback(
    (vehicleId: string) => {
      deleteTenantDoc('vehicles', vehicleId).then((ok) => {
        if (ok) notify('info', 'Vehicle record removed');
      });
    },
    [deleteTenantDoc, notify]
  );

  const addCommunityPost: SocietyContextValue['addCommunityPost'] = useCallback(
    (input) => {
      if (!firebaseUser) return;
      const now = new Date().toISOString();
      const id = generateId('pst');
      const record: CommunityPost = {
        ...input,
        id,
        societyId: activeSocietyId,
        authorUid: firebaseUser.uid,
        authorName: activeUser.name,
        likesCount: 0,
        votedUids: [],
        replies: [],
        createdAt: now,
        updatedAt: now,
      };
      writeTenantDoc('communityPosts', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Community', `Published ${input.postType}: ${input.title}`);
          notify('success', `${input.postType} published`, input.title);
        }
      });
    },
    [activeSocietyId, firebaseUser, activeUser.name, writeTenantDoc, logActivity, notify]
  );

  const voteCommunityPoll = useCallback(
    (postId: string, optionId: string) => {
      if (!firebaseUser) return;
      const existing = scopedCommunityPosts.find((p) => p.id === postId);
      if (!existing || !existing.pollOptions) return;
      if (existing.votedUids?.includes(firebaseUser.uid)) {
        notify('info', 'Vote already recorded', 'One vote per resident account is enforced.');
        return;
      }
      const nextOptions = existing.pollOptions.map((opt) =>
        opt.id === optionId ? { ...opt, votes: opt.votes + 1 } : opt
      );
      writeTenantDoc('communityPosts', postId, {
        ...existing,
        pollOptions: nextOptions,
        votedUids: [...(existing.votedUids ?? []), firebaseUser.uid],
        updatedAt: new Date().toISOString(),
      }).then((ok) => {
        if (ok) notify('success', 'Vote recorded in Cloud Firestore');
      });
    },
    [firebaseUser, scopedCommunityPosts, writeTenantDoc, notify]
  );

  const replyCommunityPost = useCallback(
    (postId: string, message: string) => {
      if (!message.trim()) return;
      const existing = scopedCommunityPosts.find((p) => p.id === postId);
      if (!existing) return;
      const stamp = new Date().toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
      const nextReplies = [
        ...(existing.replies ?? []),
        {
          id: generateId('rpl'),
          authorName: activeUser.name,
          flatNumber: activeUser.flatNumber || activeUser.role,
          message: message.trim().slice(0, 500),
          timestamp: stamp,
        },
      ].slice(-100);
      writeTenantDoc('communityPosts', postId, {
        ...existing,
        replies: nextReplies,
        updatedAt: new Date().toISOString(),
      }).then((ok) => {
        if (ok) notify('success', 'Reply posted');
      });
    },
    [scopedCommunityPosts, activeUser.name, activeUser.flatNumber, activeUser.role, writeTenantDoc, notify]
  );

  const likeCommunityPost = useCallback(
    (postId: string) => {
      const existing = scopedCommunityPosts.find((p) => p.id === postId);
      if (!existing) return;
      writeTenantDoc('communityPosts', postId, {
        ...existing,
        likesCount: (existing.likesCount || 0) + 1,
        updatedAt: new Date().toISOString(),
      });
    },
    [scopedCommunityPosts, writeTenantDoc]
  );

  const triggerSosAlert: SocietyContextValue['triggerSosAlert'] = useCallback(
    ({ alertType, flatNumber, locationNote }) => {
      if (!firebaseUser) return;
      const now = new Date().toISOString();
      const id = generateId('sos');
      const record: SosAlert = {
        id,
        societyId: activeSocietyId,
        alertType,
        flatNumber: flatNumber.trim() || activeUser.flatNumber || 'Campus',
        triggeredByUid: firebaseUser.uid,
        triggeredByName: activeUser.name,
        locationNote: locationNote.trim() || 'Immediate response requested',
        status: 'Active',
        createdAt: now,
        updatedAt: now,
      };
      writeTenantDoc('sosAlerts', id, record as unknown as Record<string, unknown>).then((ok) => {
        if (ok) {
          logActivity('Emergency SOS', `SOS ${alertType} triggered by ${activeUser.name} (${record.flatNumber})`);
          notify('error', `SOS Triggered: ${alertType}`, 'Security gate desk & society admins alerted immediately.');
          apiRequest('/api/notifications/dispatch', {
            method: 'POST',
            body: {
              societyId: activeSocietyId,
              eventType: 'emergency_alert',
              templateName: 'emergency_sos_alert',
              variables: { alertType, flatNumber: record.flatNumber, residentName: activeUser.name },
              title: `EMERGENCY SOS: ${alertType} — ${record.flatNumber}`,
              body: `${activeUser.name} triggered ${alertType}. Location: ${record.locationNote}`,
              idempotencyKey: `sos:${id}`,
            },
          }).catch(() => undefined);
        }
      });
    },
    [activeSocietyId, firebaseUser, activeUser.name, activeUser.flatNumber, writeTenantDoc, logActivity, notify]
  );

  const updateSosAlertStatus = useCallback(
    (alertId: string, status: 'Acknowledged' | 'Resolved') => {
      const existing = scopedSosAlerts.find((s) => s.id === alertId);
      if (!existing) return;
      const now = new Date().toISOString();
      writeTenantDoc('sosAlerts', alertId, {
        ...existing,
        status,
        acknowledgedBy: activeUser.name,
        resolvedAt: status === 'Resolved' ? now : existing.resolvedAt,
        updatedAt: now,
      }).then((ok) => {
        if (ok) {
          logActivity('Emergency SOS', `${existing.alertType} (${existing.flatNumber}) marked ${status} by ${activeUser.name}`);
          notify('success', `SOS ${status}`, `${existing.alertType} — ${existing.flatNumber}`);
        }
      });
    },
    [scopedSosAlerts, activeUser.name, writeTenantDoc, logActivity, notify]
  );

  // Ensure active section is permitted for role
  useEffect(() => {
    const allowed = getVisibleNavItems(activeUser.role).map((n) => n.id);
    if (!allowed.includes(activeSection)) {
      setActiveSection(getDefaultSectionForRole(activeUser.role));
    }
  }, [activeUser.role, activeSection]);

  const value: SocietyContextValue = {
    firebaseUser,
    authLoading,
    bootstrapCompleted,
    bootstrapChecking,
    requiresBootstrapSecret,
    isSuperAdmin,
    portalMode,
    inviteLinkContext,
    otpVerified,
    otpSessionToken,
    registeredUserPhone,
    completeOtpVerification,
    lastInviteDispatch,
    clearLastInviteDispatch,
    firestoreConnected,
    hasSocieties,
    claimBootstrap,
    logout,
    state,
    activeSociety,
    activeUser,
    capabilities,
    activeSection,
    setActiveSection,
    isSwitchingContext,
    scopedBlocks,
    scopedFlats,
    scopedResidents,
    scopedComplaints,
    scopedVendors,
    scopedWorkOrders,
    scopedAssets,
    scopedAmcs,
    scopedPMs,
    scopedGuards,
    scopedIncidents,
    scopedHandovers,
    scopedPatrols,
    scopedVisitors,
    scopedInvoices,
    scopedTransactions,
    scopedBudgets,
    scopedBookings,
    scopedAnnouncements,
    scopedMeetings,
    scopedActivities,
    scopedDocuments,
    scopedInvitations,
    myPendingInvites,
    scopedDailyHelp,
    scopedParcelsAndPasses,
    scopedVehicles,
    scopedCommunityPosts,
    scopedSosAlerts,
    superAdminDashboardView,
    openPlatformOwnerDashboard,
    openSocietyDashboard,
    switchSociety,
    switchUser,
    resetDemoData,
    toasts,
    notify,
    dismissToast,
    confirmDialog,
    requestConfirm,
    closeConfirm,
    saveSociety,
    updateSocietyStatus,
    deleteSociety,
    saveFlat,
    addBlock,
    saveResident,
    deleteResident,
    saveComplaint,
    updateComplaintStatus,
    addComplaintComment,
    deleteComplaint,
    saveVendor,
    deleteVendor,
    addWorkOrder,
    updateWorkOrderStatus,
    saveAsset,
    deleteAsset,
    addAssetMaintenanceLog,
    saveAmc,
    renewAmc,
    togglePmChecklistItem,
    completePmVisit,
    addPmSchedule,
    toggleGuardAttendance,
    togglePatrolCheckpoint,
    addSecurityIncident,
    resolveSecurityIncident,
    addShiftHandover,
    addVisitor,
    updateVisitorStatus,
    generateMonthlyInvoices,
    recordInvoicePayment,
    addFinancialTransaction,
    addFacilityBooking,
    updateBookingStatus,
    saveAnnouncement,
    deleteAnnouncement,
    saveMeeting,
    toggleMeetingActionItem,
    addDemoUser,
    createInvitation,
    updateSocietyMember,
    deleteSocietyMember,
    acceptPendingInvite,
    revokeInvitation,
    uploadSocietyDocument,
    saveDailyHelp,
    toggleDailyHelpEntry,
    assignFlatToDailyHelp,
    rateDailyHelp,
    deleteDailyHelp,
    addParcelOrPass,
    updateParcelOrPassStatus,
    saveVehicle,
    flagWrongParking,
    deleteVehicle,
    addCommunityPost,
    voteCommunityPoll,
    replyCommunityPost,
    likeCommunityPost,
    triggerSosAlert,
    updateSosAlertStatus,
  };

  return <SocietyContext.Provider value={value}>{children}</SocietyContext.Provider>;
}

export function useSociety(): SocietyContextValue {
  const ctx = useContext(SocietyContext);
  if (!ctx) throw new Error('useSociety must be used inside SocietyProvider');
  return ctx;
}
