import React, { useEffect, useState } from 'react';
import { Bell, CreditCard, Download, FileUp, FolderLock, Save, ShieldCheck } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { apiRequest, getAuthorizedDocumentLink } from '../lib/apiClient';
import { SocietyDocumentRecord } from '../types/models';
import {
  FieldLabel,
  INPUT_CLS,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
} from '../components/ui/Primitives';

export function SettingsModule() {
  const {
    hasSocieties,
    activeSociety,
    saveSociety,
    scopedDocuments,
    uploadSocietyDocument,
    notify,
  } = useSociety();

  const [tab, setTab] = useState<'general' | 'documents' | 'notifications' | 'society-payments'>('general');

  // General defaults
  const [billingDay, setBillingDay] = useState(activeSociety.billingCycleDay || 1);
  const [lateFee, setLateFee] = useState(activeSociety.defaultLateFeePercent || 1.5);
  const [emergencyHelpline, setEmergencyHelpline] = useState(activeSociety.emergencyHelpline || '');

  // Notification preferences
  const [enableWhatsApp, setEnableWhatsApp] = useState(true);
  const [enableSmsFallback, setEnableSmsFallback] = useState(true);
  const [enableInApp, setEnableInApp] = useState(true);
  const [enableEmail, setEnableEmail] = useState(false);

  // Per-Society Resident Payment Account (strictly separated from HousingPilot SaaS revenue)
  const [accountMode, setAccountMode] = useState<'razorpay_route_linked' | 'society_own_merchant'>('razorpay_route_linked');
  const [linkedAccountId, setLinkedAccountId] = useState('');
  const [merchantDisplayName, setMerchantDisplayName] = useState('');
  const [settlementBankMasked, setSettlementBankMasked] = useState('');
  const [kycStatus, setKycStatus] = useState<'Not Configured' | 'Pending Verification' | 'Verified'>('Not Configured');

  // Private Document Upload
  const [docCategory, setDocCategory] = useState<SocietyDocumentRecord['category']>('society-docs');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    setBillingDay(activeSociety.billingCycleDay || 1);
    setLateFee(activeSociety.defaultLateFeePercent || 1.5);
    setEmergencyHelpline(activeSociety.emergencyHelpline || '');
  }, [activeSociety]);

  useEffect(() => {
    if (!activeSociety.id) return;
    apiRequest<{ enableWhatsApp: boolean; enableSmsFallback: boolean; enableInApp: boolean; enableEmail: boolean }>(
      `/api/notifications/preferences/${activeSociety.id}`
    )
      .then((p) => {
        setEnableWhatsApp(p.enableWhatsApp);
        setEnableSmsFallback(p.enableSmsFallback);
        setEnableInApp(p.enableInApp);
        setEnableEmail(p.enableEmail);
      })
      .catch(() => undefined);

    apiRequest<{
      account: {
        accountMode: 'razorpay_route_linked' | 'society_own_merchant';
        linkedAccountId?: string;
        merchantDisplayName: string;
        settlementBankMasked?: string;
        kycStatus: 'Not Configured' | 'Pending Verification' | 'Verified';
      } | null;
    }>(`/api/payments/society-account/${activeSociety.id}`)
      .then((res) => {
        if (res.account) {
          setAccountMode(res.account.accountMode);
          setLinkedAccountId(res.account.linkedAccountId || '');
          setMerchantDisplayName(res.account.merchantDisplayName || '');
          setSettlementBankMasked(res.account.settlementBankMasked || '');
          setKycStatus(res.account.kycStatus);
        }
      })
      .catch(() => undefined);
  }, [activeSociety.id]);

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasSocieties) {
      notify('error', 'No society configured', 'Create a society in Society Management first.');
      return;
    }
    saveSociety({
      ...activeSociety,
      billingCycleDay: Number(billingDay),
      defaultLateFeePercent: Number(lateFee),
      emergencyHelpline: emergencyHelpline.trim(),
    });
  };

  const handleSaveNotificationPrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSociety.id) return;
    try {
      await apiRequest(`/api/notifications/preferences/${activeSociety.id}`, {
        method: 'PUT',
        body: { enableWhatsApp, enableSmsFallback, enableInApp, enableEmail },
      });
      notify('success', 'Notification channel preferences saved');
    } catch (err) {
      notify('error', 'Failed to save preferences', err instanceof Error ? err.message : 'Server error');
    }
  };

  const handleSaveSocietyPaymentAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSociety.id) return;
    try {
      await apiRequest(`/api/payments/society-account/${activeSociety.id}`, {
        method: 'PUT',
        body: {
          accountMode,
          linkedAccountId: linkedAccountId.trim(),
          merchantDisplayName: merchantDisplayName.trim() || activeSociety.name,
          settlementBankMasked: settlementBankMasked.trim(),
          kycStatus,
        },
      });
      notify('success', 'Society merchant settlement account updated', 'Resident dues remain strictly isolated from SaaS billing.');
    } catch (err) {
      notify('error', 'Failed to save payment account', err instanceof Error ? err.message : 'Server error');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeSociety.id) return;
    setUploading(true);
    await uploadSocietyDocument({
      category: docCategory,
      entityId: activeSociety.id,
      file,
    });
    setUploading(false);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Society Settings & Cloud Vault"
        subtitle={`Tenant configuration for ${activeSociety.name} · Private Cloud Storage, Notification Channels & Resident Payment Routing`}
      />

      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: 'general', label: 'Billing Defaults' },
          { value: 'documents', label: 'Private Document Vault' },
          { value: 'notifications', label: 'Notification Engine' },
          { value: 'society-payments', label: 'Society Payment Account' },
        ]}
      />

      {tab === 'general' && (
        <form onSubmit={handleSaveGeneral} className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-5">
          <div>
            <h2 className="text-base font-bold text-[#0B1F3A]">Billing & Operational Defaults</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tenant ID: <span className="font-mono">{activeSociety.id || 'Not created yet'}</span>
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>Monthly Billing Cycle Day (1–28)</FieldLabel>
              <input type="number" min={1} max={28} className={INPUT_CLS} value={billingDay} onChange={(e) => setBillingDay(Number(e.target.value))} />
            </div>
            <div>
              <FieldLabel>Default Late Fee (% per month)</FieldLabel>
              <input type="number" step="0.1" min={0} max={10} className={INPUT_CLS} value={lateFee} onChange={(e) => setLateFee(Number(e.target.value))} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Society Emergency Helpline</FieldLabel>
              <input className={INPUT_CLS} value={emergencyHelpline} onChange={(e) => setEmergencyHelpline(e.target.value)} />
            </div>
          </div>
          <PrimaryButton type="submit">
            <Save className="w-4 h-4" /> Save Defaults
          </PrimaryButton>
        </form>
      )}

      {tab === 'documents' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-start gap-3">
              <FolderLock className="w-5 h-5 text-teal-700 mt-0.5" />
              <div>
                <h2 className="text-base font-bold text-[#0B1F3A]">Firebase Cloud Storage — Private Society Vault</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Private by default. All uploads validate MIME type & size (10 MB docs / 5 MB images) on the server before storing under <span className="font-mono">societies/{activeSociety.id || '{societyId}'}/...</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                className="h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white"
                value={docCategory}
                onChange={(e) => setDocCategory(e.target.value as SocietyDocumentRecord['category'])}
              >
                <option value="society-docs">Society Documents</option>
                <option value="resident-docs">Resident Documents</option>
                <option value="tenant-agreements">Tenant Agreements</option>
                <option value="vendor-docs">Vendor Documents</option>
                <option value="amc-contracts">AMC Contracts</option>
                <option value="asset-images">Asset Images</option>
                <option value="complaint-attachments">Complaint Attachments</option>
                <option value="invoices">Invoices</option>
                <option value="payment-receipts">Payment Receipts</option>
                <option value="notices">Notices</option>
              </select>
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#132f56] cursor-pointer">
                <FileUp className="w-3.5 h-3.5" />
                {uploading ? 'Uploading...' : 'Upload Private File'}
                <input
                  type="file"
                  className="hidden"
                  disabled={!hasSocieties || uploading}
                  onChange={handleFileUpload}
                />
              </label>
            </div>
          </div>

          {scopedDocuments.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No private files uploaded for this society yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {scopedDocuments.map((d) => (
                <div key={d.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-[#0B1F3A]">{d.originalName}</div>
                    <div className="text-slate-500 mt-0.5">
                      Category: <span className="font-mono">{d.category}</span> · {(d.sizeBytes / 1024).toFixed(1)} KB · Uploaded by {d.uploadedByName}
                    </div>
                  </div>
                  <SecondaryButton
                    onClick={async () => {
                      try {
                        const url = await getAuthorizedDocumentLink({
                          societyId: d.societyId,
                          category: d.category,
                          storagePath: d.storagePath,
                          fileName: d.originalName,
                        });
                        const a = document.createElement('a');
                        a.href = url;
                        a.target = '_blank';
                        a.rel = 'noopener noreferrer';
                        a.click();
                        notify('info', 'Authorized download link generated', 'Access event recorded in audit log.');
                      } catch (err) {
                        notify('error', 'Download denied', err instanceof Error ? err.message : 'Unable to fetch file.');
                      }
                    }}
                  >
                    <Download className="w-3.5 h-3.5" /> Authorized Download
                  </SecondaryButton>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'notifications' && (
        <form onSubmit={handleSaveNotificationPrefs} className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-5">
          <div className="flex items-start gap-3">
            <Bell className="w-5 h-5 text-teal-700 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-[#0B1F3A]">Central Notification Engine Channel Fallback</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Example flow for Visitor Arrival: WhatsApp Business Cloud API → MSG91 SMS fallback → In-App notification.
              </p>
            </div>
          </div>

          <div className="space-y-3 text-sm">
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={enableWhatsApp} onChange={(e) => setEnableWhatsApp(e.target.checked)} />
              <span>Primary: Meta WhatsApp Business Platform (Template Messaging)</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={enableSmsFallback} onChange={(e) => setEnableSmsFallback(e.target.checked)} />
              <span>Fallback: MSG91 Transactional SMS (India DLT-Compliant)</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={enableInApp} onChange={(e) => setEnableInApp(e.target.checked)} />
              <span>Always Record: In-App Society Notification Inbox</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer text-slate-500">
              <input type="checkbox" checked={enableEmail} onChange={(e) => setEnableEmail(e.target.checked)} />
              <span>Email Notifications (Requires external SMTP configuration)</span>
            </label>
          </div>

          <PrimaryButton type="submit">
            <Save className="w-4 h-4" /> Save Channel Preferences
          </PrimaryButton>
        </form>
      )}

      {tab === 'society-payments' && (
        <form onSubmit={handleSaveSocietyPaymentAccount} className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-5">
          <div className="flex items-start gap-3">
            <CreditCard className="w-5 h-5 text-teal-700 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-[#0B1F3A]">Society Resident Payment Account (Isolated from SaaS Revenue)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Resident maintenance payments are routed exclusively to this society&apos;s verified Razorpay Route linked account or society-owned merchant account.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>Settlement Model</FieldLabel>
              <select
                className={INPUT_CLS}
                value={accountMode}
                onChange={(e) => setAccountMode(e.target.value as 'razorpay_route_linked' | 'society_own_merchant')}
              >
                <option value="razorpay_route_linked">Razorpay Route Linked Account</option>
                <option value="society_own_merchant">Society Own Razorpay Merchant</option>
              </select>
            </div>
            <div>
              <FieldLabel>Razorpay Linked / Merchant Account ID</FieldLabel>
              <input
                className={INPUT_CLS}
                value={linkedAccountId}
                onChange={(e) => setLinkedAccountId(e.target.value)}
                placeholder="acc_XXXXXXXXXXXXXX"
              />
            </div>
            <div>
              <FieldLabel>Society Legal Payee Name</FieldLabel>
              <input
                className={INPUT_CLS}
                value={merchantDisplayName}
                onChange={(e) => setMerchantDisplayName(e.target.value)}
                placeholder={activeSociety.name}
              />
            </div>
            <div>
              <FieldLabel>Settlement Bank Account (Masked)</FieldLabel>
              <input
                className={INPUT_CLS}
                value={settlementBankMasked}
                onChange={(e) => setSettlementBankMasked(e.target.value)}
                placeholder="HDFC **** 4821"
              />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>KYC & Settlement Verification Status</FieldLabel>
              <select
                className={INPUT_CLS}
                value={kycStatus}
                onChange={(e) => setKycStatus(e.target.value as 'Not Configured' | 'Pending Verification' | 'Verified')}
              >
                <option value="Not Configured">Not Configured</option>
                <option value="Pending Verification">Pending Verification</option>
                <option value="Verified">Verified (Eligible for Resident Razorpay Orders)</option>
              </select>
            </div>
          </div>

          <PrimaryButton type="submit">
            <ShieldCheck className="w-4 h-4" /> Save Society Payment Account
          </PrimaryButton>
        </form>
      )}
    </div>
  );
}
