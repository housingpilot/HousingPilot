/**
 * Multi-Tenant Cloud Firestore Collection Definitions & Typed Reference Builders
 *
 * Architecture:
 * - Root platform collections:
 *     /platformConfig/{configId}
 *     /platform_admins/{uid}
 *     /users/{uid}
 *     /pendingInvites/{inviteId}
 *     /subscriptionPlans/{planId}
 *     /platformAuditLogs/{logId}
 *     /societies/{societyId}
 * - Strictly tenant-isolated society subcollections (all scoped under /societies/{societyId}):
 *     /societies/{societyId}/members/{uid}
 *     /societies/{societyId}/invitations/{inviteId}
 *     /societies/{societyId}/blocks/{blockId}
 *     /societies/{societyId}/flats/{flatId}
 *     /societies/{societyId}/residents/{residentId}
 *     /societies/{societyId}/residentPii/{residentId}
 *     ... plus operational modules (complaints, vendors, assets, visitors, invoices, etc.)
 *
 * Every path builder validates document/tenant IDs against the exact regex enforced
 * in firebase-blueprint.json and firestore.rules (`^[a-zA-Z0-9._-]+$`, max 128 chars).
 */

import {
  collection,
  doc,
  type CollectionReference,
  type DocumentData,
  type DocumentReference,
  type Firestore,
} from 'firebase/firestore';
import type {
  Block,
  DemoUser,
  Flat,
  PendingInvite,
  Resident,
  Society,
  SocietyInvitation,
} from '../types/models';

export const FIRESTORE_ID_PATTERN = /^[a-zA-Z0-9._-]{1,128}$/;

export const ROOT_COLLECTIONS = {
  platformConfig: 'platformConfig',
  platformAdmins: 'platform_admins',
  users: 'users',
  pendingInvites: 'pendingInvites',
  subscriptionPlans: 'subscriptionPlans',
  platformAuditLogs: 'platformAuditLogs',
  societies: 'societies',
} as const;

export const SOCIETY_SUBCOLLECTIONS = {
  members: 'members',
  invitations: 'invitations',
  blocks: 'blocks',
  flats: 'flats',
  residents: 'residents',
  residentPii: 'residentPii',
  complaints: 'complaints',
  vendors: 'vendors',
  workOrders: 'workOrders',
  assets: 'assets',
  amcs: 'amcs',
  preventiveMaintenances: 'preventiveMaintenances',
  guards: 'guards',
  incidents: 'incidents',
  handovers: 'handovers',
  patrolCheckpoints: 'patrolCheckpoints',
  visitors: 'visitors',
  invoices: 'invoices',
  transactions: 'transactions',
  budgets: 'budgets',
  bookings: 'bookings',
  announcements: 'announcements',
  meetings: 'meetings',
  activities: 'activities',
  documents: 'documents',
  paymentAccounts: 'paymentAccounts',
  auditLogs: 'auditLogs',
  dailyHelp: 'dailyHelp',
  parcelsAndPasses: 'parcelsAndPasses',
  vehicles: 'vehicles',
  communityPosts: 'communityPosts',
  sosAlerts: 'sosAlerts',
} as const;

export type SocietySubcollectionName =
  (typeof SOCIETY_SUBCOLLECTIONS)[keyof typeof SOCIETY_SUBCOLLECTIONS];

export interface UserProfileDoc {
  uid: string;
  email: string;
  name: string;
  username?: string;
  phone?: string;
  societyIds?: string[];
  status: 'Active' | 'Suspended';
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SocietyMemberDoc extends Omit<DemoUser, 'id'> {
  id?: string;
  uid: string;
  societyId: string;
  inviteId?: string;
}

export interface ResidentPiiDoc {
  id: string;
  societyId: string;
  residentId: string;
  ownerUid?: string;
  idProofType?: string;
  idProofNumberMasked?: string;
  aadhaarLast4?: string;
  panMasked?: string;
  policeVerificationRef?: string;
  leaseAgreementPath?: string;
  emergencyNotes?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Schema length limits synchronized verbatim with firebase-blueprint.json & firestore.rules.
 */
export const SCHEMA_LIMITS = {
  idMaxLength: 128,
  nameMaxLength: 120,
  societyNameMaxLength: 160,
  emailMaxLength: 160,
  usernameMaxLength: 64,
  phoneMaxLength: 32,
  flatNumberMaxLength: 24,
  blockCodeMaxLength: 16,
  maxMemberUidsPerSociety: 5000,
  maxSocietiesPerUser: 100,
  maxOccupancyHistoryEntries: 100,
  maxFamilyNamesPerResident: 30,
  maxVehiclesPerResident: 20,
} as const;

export function assertValidFirestoreId(id: string, label = 'documentId'): string {
  const trimmed = id.trim();
  if (!FIRESTORE_ID_PATTERN.test(trimmed)) {
    throw new Error(
      `Invalid ${label}: must match ${FIRESTORE_ID_PATTERN.source} (1-128 chars).`
    );
  }
  return trimmed;
}

export function getSocietiesCollection(firestore: Firestore): CollectionReference<Society> {
  return collection(firestore, ROOT_COLLECTIONS.societies) as CollectionReference<Society>;
}

export function getSocietyDocRef(
  firestore: Firestore,
  societyId: string
): DocumentReference<Society> {
  return doc(
    firestore,
    ROOT_COLLECTIONS.societies,
    assertValidFirestoreId(societyId, 'societyId')
  ) as DocumentReference<Society>;
}

export function getUsersCollection(firestore: Firestore): CollectionReference<UserProfileDoc> {
  return collection(firestore, ROOT_COLLECTIONS.users) as CollectionReference<UserProfileDoc>;
}

export function getUserDocRef(
  firestore: Firestore,
  uid: string
): DocumentReference<UserProfileDoc> {
  return doc(
    firestore,
    ROOT_COLLECTIONS.users,
    assertValidFirestoreId(uid, 'uid')
  ) as DocumentReference<UserProfileDoc>;
}

export function getPendingInvitesCollection(
  firestore: Firestore
): CollectionReference<PendingInvite> {
  return collection(
    firestore,
    ROOT_COLLECTIONS.pendingInvites
  ) as CollectionReference<PendingInvite>;
}

export function getSocietyMembersCollection(
  firestore: Firestore,
  societyId: string
): CollectionReference<SocietyMemberDoc> {
  return collection(
    firestore,
    ROOT_COLLECTIONS.societies,
    assertValidFirestoreId(societyId, 'societyId'),
    SOCIETY_SUBCOLLECTIONS.members
  ) as CollectionReference<SocietyMemberDoc>;
}

export function getSocietyMemberDocRef(
  firestore: Firestore,
  societyId: string,
  uid: string
): DocumentReference<SocietyMemberDoc> {
  return doc(
    firestore,
    ROOT_COLLECTIONS.societies,
    assertValidFirestoreId(societyId, 'societyId'),
    SOCIETY_SUBCOLLECTIONS.members,
    assertValidFirestoreId(uid, 'uid')
  ) as DocumentReference<SocietyMemberDoc>;
}

export function getSocietyInvitationsCollection(
  firestore: Firestore,
  societyId: string
): CollectionReference<SocietyInvitation> {
  return collection(
    firestore,
    ROOT_COLLECTIONS.societies,
    assertValidFirestoreId(societyId, 'societyId'),
    SOCIETY_SUBCOLLECTIONS.invitations
  ) as CollectionReference<SocietyInvitation>;
}

export function getSocietyBlocksCollection(
  firestore: Firestore,
  societyId: string
): CollectionReference<Block> {
  return collection(
    firestore,
    ROOT_COLLECTIONS.societies,
    assertValidFirestoreId(societyId, 'societyId'),
    SOCIETY_SUBCOLLECTIONS.blocks
  ) as CollectionReference<Block>;
}

export function getSocietyFlatsCollection(
  firestore: Firestore,
  societyId: string
): CollectionReference<Flat> {
  return collection(
    firestore,
    ROOT_COLLECTIONS.societies,
    assertValidFirestoreId(societyId, 'societyId'),
    SOCIETY_SUBCOLLECTIONS.flats
  ) as CollectionReference<Flat>;
}

export function getSocietyFlatDocRef(
  firestore: Firestore,
  societyId: string,
  flatId: string
): DocumentReference<Flat> {
  return doc(
    firestore,
    ROOT_COLLECTIONS.societies,
    assertValidFirestoreId(societyId, 'societyId'),
    SOCIETY_SUBCOLLECTIONS.flats,
    assertValidFirestoreId(flatId, 'flatId')
  ) as DocumentReference<Flat>;
}

export function getSocietyResidentsCollection(
  firestore: Firestore,
  societyId: string
): CollectionReference<Resident> {
  return collection(
    firestore,
    ROOT_COLLECTIONS.societies,
    assertValidFirestoreId(societyId, 'societyId'),
    SOCIETY_SUBCOLLECTIONS.residents
  ) as CollectionReference<Resident>;
}

export function getSocietyResidentDocRef(
  firestore: Firestore,
  societyId: string,
  residentId: string
): DocumentReference<Resident> {
  return doc(
    firestore,
    ROOT_COLLECTIONS.societies,
    assertValidFirestoreId(societyId, 'societyId'),
    SOCIETY_SUBCOLLECTIONS.residents,
    assertValidFirestoreId(residentId, 'residentId')
  ) as DocumentReference<Resident>;
}

export function getSocietyResidentPiiCollection(
  firestore: Firestore,
  societyId: string
): CollectionReference<ResidentPiiDoc> {
  return collection(
    firestore,
    ROOT_COLLECTIONS.societies,
    assertValidFirestoreId(societyId, 'societyId'),
    SOCIETY_SUBCOLLECTIONS.residentPii
  ) as CollectionReference<ResidentPiiDoc>;
}

export function getTenantSubcollection<T extends DocumentData = DocumentData>(
  firestore: Firestore,
  societyId: string,
  subcollection: SocietySubcollectionName
): CollectionReference<T> {
  return collection(
    firestore,
    ROOT_COLLECTIONS.societies,
    assertValidFirestoreId(societyId, 'societyId'),
    subcollection
  ) as CollectionReference<T>;
}
