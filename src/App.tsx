/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { SocietyProvider, useSociety } from './context/SocietyContext';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { AuthGate } from './components/auth/AuthGate';
import { resolveAuthGateStep } from './lib/authGateFlow';
import { AppShell } from './components/layout/AppShell';
import { DashboardModule } from './modules/DashboardModule';
import { SocietyManagementModule } from './modules/SocietyManagementModule';
import { BlocksFlatsModule } from './modules/BlocksFlatsModule';
import { ResidentDirectoryModule } from './modules/ResidentDirectoryModule';
import { ComplaintManagementModule } from './modules/ComplaintManagementModule';
import { VendorManagementModule } from './modules/VendorManagementModule';
import { AssetManagementModule } from './modules/AssetManagementModule';
import { AmcManagementModule } from './modules/AmcManagementModule';
import { PreventiveMaintenanceModule } from './modules/PreventiveMaintenanceModule';
import { SecurityManagementModule } from './modules/SecurityManagementModule';
import { VisitorManagementModule } from './modules/VisitorManagementModule';
import { DailyHelpModule } from './modules/DailyHelpModule';
import { DeliveriesGatePassModule } from './modules/DeliveriesGatePassModule';
import { VehiclesParkingModule } from './modules/VehiclesParkingModule';
import { MaintenanceBillingModule } from './modules/MaintenanceBillingModule';
import { FinancialManagementModule } from './modules/FinancialManagementModule';
import { FacilityBookingModule } from './modules/FacilityBookingModule';
import { AnnouncementsModule } from './modules/AnnouncementsModule';
import { CommunityHubModule } from './modules/CommunityHubModule';
import { MeetingsMinutesModule } from './modules/MeetingsMinutesModule';
import { AiAssistantModule } from './modules/AiAssistantModule';
import { ReportsModule } from './modules/ReportsModule';
import { UserManagementModule } from './modules/UserManagementModule';
import { SubscriptionPlansModule } from './modules/SubscriptionPlansModule';
import { PlatformIntegrationsModule } from './modules/PlatformIntegrationsModule';
import { MobileAppStoreModule } from './modules/MobileAppStoreModule';
import { SettingsModule } from './modules/SettingsModule';

function ActiveModuleRouter() {
  const { activeSection } = useSociety();

  switch (activeSection) {
    case 'dashboard':
      return <DashboardModule />;
    case 'society':
      return <SocietyManagementModule />;
    case 'blocks-flats':
      return <BlocksFlatsModule />;
    case 'residents':
      return <ResidentDirectoryModule />;
    case 'complaints':
      return <ComplaintManagementModule />;
    case 'vendors':
      return <VendorManagementModule />;
    case 'assets':
      return <AssetManagementModule />;
    case 'amc':
      return <AmcManagementModule />;
    case 'preventive-maintenance':
      return <PreventiveMaintenanceModule />;
    case 'security':
      return <SecurityManagementModule />;
    case 'visitors':
      return <VisitorManagementModule />;
    case 'daily-help':
      return <DailyHelpModule />;
    case 'deliveries-passes':
      return <DeliveriesGatePassModule />;
    case 'vehicles-parking':
      return <VehiclesParkingModule />;
    case 'billing':
      return <MaintenanceBillingModule />;
    case 'financials':
      return <FinancialManagementModule />;
    case 'facilities':
      return <FacilityBookingModule />;
    case 'announcements':
      return <AnnouncementsModule />;
    case 'community-hub':
      return <CommunityHubModule />;
    case 'meetings':
      return <MeetingsMinutesModule />;
    case 'ai-assistant':
      return <AiAssistantModule />;
    case 'reports':
      return <ReportsModule />;
    case 'users':
      return <UserManagementModule />;
    case 'plans-pricing':
      return <SubscriptionPlansModule />;
    case 'platform-integrations':
      return <PlatformIntegrationsModule />;
    case 'mobile-app':
      return <MobileAppStoreModule />;
    case 'settings':
      return <SettingsModule />;
    default:
      return <DashboardModule />;
  }
}

function AuthenticatedWorkspace() {
  const {
    firebaseUser,
    authLoading,
    bootstrapCompleted,
    bootstrapChecking,
    requiresBootstrapSecret,
    isSuperAdmin,
    portalMode,
    inviteLinkContext,
    otpVerified,
    registeredUserPhone,
    completeOtpVerification,
    myPendingInvites,
    activeUser,
    claimBootstrap,
  } = useSociety();

  const registeredPhone =
    myPendingInvites[0]?.phone ||
    registeredUserPhone ||
    activeUser.phone ||
    firebaseUser?.phoneNumber ||
    '';

  const authStep = resolveAuthGateStep({
    hasUser: Boolean(firebaseUser),
    email: firebaseUser?.email,
    emailVerified: Boolean(firebaseUser?.emailVerified),
    authLoading,
    bootstrapChecking,
    bootstrapCompleted,
    isSuperAdmin,
    otpVerified,
  });

  const needsAuthGate = authStep !== 'authenticated';

  if (needsAuthGate) {
    return (
      <AuthGate
        firebaseUser={firebaseUser}
        authLoading={authLoading}
        bootstrapCompleted={bootstrapCompleted}
        bootstrapChecking={bootstrapChecking}
        requiresBootstrapSecret={requiresBootstrapSecret}
        isSuperAdmin={isSuperAdmin}
        portalMode={portalMode}
        inviteLinkContext={inviteLinkContext}
        otpVerified={otpVerified}
        registeredPhone={registeredPhone}
        onCompleteOtp={completeOtpVerification}
        onClaimBootstrap={claimBootstrap}
      />
    );
  }

  return (
    <AppShell>
      <ActiveModuleRouter />
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SocietyProvider>
        <AuthenticatedWorkspace />
      </SocietyProvider>
    </ErrorBoundary>
  );
}
