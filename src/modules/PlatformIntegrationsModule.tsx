import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  MessageSquare,
  PlugZap,
  RefreshCw,
  Send,
  Settings2,
  ShieldAlert,
  Sliders,
  XCircle,
} from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { apiRequest } from '../lib/apiClient';
import { formatINR } from '../lib/formatters';
import {
  AccentButton,
  FieldLabel,
  INPUT_CLS,
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
} from '../components/ui/Primitives';

interface IntegrationCard {
  id: string;
  name: string;
  category: string;
  status: 'Not configured' | 'Configuration incomplete' | 'Connected' | 'Error' | 'Disabled';
  lastCheckedAt: string | null;
  lastError: string | null;
  docsFile: string;
  configurableInUi: boolean;
  metadata: Record<string, unknown>;
}

interface SaasPlan {
  id: string;
  code: 'basic' | 'professional' | 'enterprise' | 'enterprise_plus';
  name: string;
  baseMonthlyInr: number;
  perOccupiedFlatInr: number;
  isCustomPricing: boolean;
  aiMonthlyLimit: number;
  smsMonthlyLimit: number;
  whatsappMonthlyLimit: number;
  trialDays: number;
  gracePeriodDays: number;
  gstPercent: number;
}

interface WhatsAppTemplate {
  name: string;
  category: string;
  language: string;
  useCase: string;
  approvalStatus: string;
}

interface LogsBundle {
  smsLogs: Array<Record<string, unknown>>;
  whatsappLogs: Array<Record<string, unknown>>;
  notificationLogs: Array<Record<string, unknown>>;
  paymentLogs: Array<Record<string, unknown>>;
  aiUsage: {
    model: string;
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    totalTokens: number;
    bySociety: Array<{ societyId: string; societyName: string; requests: number; tokens: number }>;
    recentLogs: Array<Record<string, unknown>>;
  };
}

function StatusText({ status }: { status: IntegrationCard['status'] }) {
  const styles: Record<IntegrationCard['status'], string> = {
    Connected: 'text-emerald-700',
    'Not configured': 'text-slate-500',
    'Configuration incomplete': 'text-amber-700',
    Error: 'text-rose-700',
    Disabled: 'text-slate-400',
  };
  const dot: Record<IntegrationCard['status'], string> = {
    Connected: 'bg-emerald-500',
    'Not configured': 'bg-slate-400',
    'Configuration incomplete': 'bg-amber-500',
    Error: 'bg-rose-500',
    Disabled: 'bg-slate-300',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${styles[status]}`}>
      <span className={`w-2 h-2 rounded-full ${dot[status]}`} />
      {status}
    </span>
  );
}

export function PlatformIntegrationsModule() {
  const { isSuperAdmin, notify } = useSociety();
  const [tab, setTab] = useState<'services' | 'ai-usage' | 'saas-plans' | 'messaging-logs'>('services');
  const [cards, setCards] = useState<IntegrationCard[]>([]);
  const [plans, setPlans] = useState<SaasPlan[]>([]);
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [logs, setLogs] = useState<LogsBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [testingId, setTestingId] = useState<string | null>(null);

  // Configure modal state (secrets NEVER prefilled!)
  const [configModalService, setConfigModalService] = useState<IntegrationCard | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);

  // MSG91 fields
  const [msg91Enabled, setMsg91Enabled] = useState(true);
  const [msg91AuthKey, setMsg91AuthKey] = useState('');
  const [msg91SenderId, setMsg91SenderId] = useState('');
  const [msg91TemplateId, setMsg91TemplateId] = useState('');
  const [msg91OtpTemplateId, setMsg91OtpTemplateId] = useState('');
  const [msg91DltEntityId, setMsg91DltEntityId] = useState('');

  // WhatsApp fields
  const [waEnabled, setWaEnabled] = useState(true);
  const [waAccessToken, setWaAccessToken] = useState('');
  const [waPhoneNumberId, setWaPhoneNumberId] = useState('');
  const [waBusinessAccountId, setWaBusinessAccountId] = useState('');
  const [waAppSecret, setWaAppSecret] = useState('');
  const [waVerifyToken, setWaVerifyToken] = useState('');
  const [waGraphVersion, setWaGraphVersion] = useState('v21.0');

  // Razorpay fields
  const [rzpEnabled, setRzpEnabled] = useState(true);
  const [rzpMode, setRzpMode] = useState<'test' | 'live'>('test');
  const [rzpKeyId, setRzpKeyId] = useState('');
  const [rzpKeySecret, setRzpKeySecret] = useState('');
  const [rzpWebhookSecret, setRzpWebhookSecret] = useState('');

  // Plan editor
  const [editingPlan, setEditingPlan] = useState<SaasPlan | null>(null);

  // Test SMS / WhatsApp dispatch state
  const [testMobile, setTestMobile] = useState('');
  const [testTemplateName, setTestTemplateName] = useState('visitor_arrival_alert');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [overviewRes, plansRes, tplRes, logsRes] = await Promise.all([
        apiRequest<{ cards: IntegrationCard[] }>('/api/integrations/overview'),
        apiRequest<{ plans: SaasPlan[] }>('/api/billing/plans'),
        apiRequest<{ templates: WhatsAppTemplate[] }>('/api/whatsapp/templates'),
        apiRequest<LogsBundle>('/api/integrations/logs'),
      ]);
      setCards(overviewRes.cards);
      setPlans(plansRes.plans);
      setTemplates(tplRes.templates);
      setLogs(logsRes);
    } catch (err) {
      notify('error', 'Failed to load integration status', err instanceof Error ? err.message : 'Check server health.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (isSuperAdmin) {
      loadAll();
    }
  }, [isSuperAdmin, loadAll]);

  if (!isSuperAdmin) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-rose-600 mx-auto" />
        <h2 className="text-base font-bold text-[#0B1F3A]">Platform Super Admin Access Required</h2>
        <p className="text-sm text-slate-500">
          Cloud service credentials, webhook endpoints, AI usage analytics, and SaaS subscription pricing are restricted to Platform Super Admins.
        </p>
      </div>
    );
  }

  const handleTestConnection = async (card: IntegrationCard) => {
    setTestingId(card.id);
    try {
      await apiRequest(`/api/integrations/${card.id}/test`, { method: 'POST' });
      notify('success', `${card.name} verified`, 'Live connection test succeeded.');
    } catch (err) {
      notify('error', `${card.name} test failed`, err instanceof Error ? err.message : 'Connection failed.');
    } finally {
      setTestingId(null);
      loadAll();
    }
  };

  const openConfigureModal = (card: IntegrationCard) => {
    // NEVER prefill saved secret values; only populate non-secret IDs
    if (card.id === 'msg91-sms') {
      setMsg91Enabled(card.metadata.enabled !== false);
      setMsg91AuthKey('');
      setMsg91SenderId(String(card.metadata.senderId || ''));
      setMsg91TemplateId(String(card.metadata.templateId || ''));
      setMsg91OtpTemplateId(String(card.metadata.otpTemplateId || ''));
      setMsg91DltEntityId(String(card.metadata.dltEntityId || ''));
    } else if (card.id === 'whatsapp-cloud') {
      setWaEnabled(card.metadata.enabled !== false);
      setWaAccessToken('');
      setWaPhoneNumberId(String(card.metadata.phoneNumberId || ''));
      setWaBusinessAccountId(String(card.metadata.businessAccountId || ''));
      setWaAppSecret('');
      setWaVerifyToken('');
      setWaGraphVersion(String(card.metadata.graphApiVersion || 'v21.0'));
    } else if (card.id === 'razorpay') {
      setRzpEnabled(card.metadata.enabled !== false);
      setRzpMode(card.metadata.mode === 'live' ? 'live' : 'test');
      setRzpKeyId('');
      setRzpKeySecret('');
      setRzpWebhookSecret('');
    }
    setConfigModalService(card);
  };

  const handleSaveProviderConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configModalService) return;
    setSavingConfig(true);
    try {
      let body: Record<string, unknown> = {};
      if (configModalService.id === 'msg91-sms') {
        body = {
          enabled: msg91Enabled,
          ...(msg91AuthKey.trim() ? { authKey: msg91AuthKey.trim() } : {}),
          senderId: msg91SenderId.trim(),
          templateId: msg91TemplateId.trim(),
          otpTemplateId: msg91OtpTemplateId.trim(),
          dltEntityId: msg91DltEntityId.trim(),
        };
      } else if (configModalService.id === 'whatsapp-cloud') {
        body = {
          enabled: waEnabled,
          ...(waAccessToken.trim() ? { accessToken: waAccessToken.trim() } : {}),
          phoneNumberId: waPhoneNumberId.trim(),
          businessAccountId: waBusinessAccountId.trim(),
          ...(waAppSecret.trim() ? { appSecret: waAppSecret.trim() } : {}),
          ...(waVerifyToken.trim() ? { verifyToken: waVerifyToken.trim() } : {}),
          graphApiVersion: waGraphVersion.trim() || 'v21.0',
        };
      } else if (configModalService.id === 'razorpay') {
        body = {
          enabled: rzpEnabled,
          mode: rzpMode,
          ...(rzpKeyId.trim() ? { keyId: rzpKeyId.trim() } : {}),
          ...(rzpKeySecret.trim() ? { keySecret: rzpKeySecret.trim() } : {}),
          ...(rzpWebhookSecret.trim() ? { webhookSecret: rzpWebhookSecret.trim() } : {}),
        };
      }

      await apiRequest(`/api/integrations/${configModalService.id}/configure`, { method: 'POST', body });
      notify('success', `${configModalService.name} updated`, 'Run Test Connection to verify live credentials.');
      setConfigModalService(null);
      loadAll();
    } catch (err) {
      notify('error', 'Failed to update configuration', err instanceof Error ? err.message : 'Server rejected update.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    try {
      await apiRequest(`/api/billing/plans/${editingPlan.code}`, {
        method: 'PUT',
        body: {
          name: editingPlan.name,
          baseMonthlyInr: Number(editingPlan.baseMonthlyInr),
          perOccupiedFlatInr: Number(editingPlan.perOccupiedFlatInr),
          isCustomPricing: editingPlan.isCustomPricing,
          aiMonthlyLimit: Number(editingPlan.aiMonthlyLimit),
          smsMonthlyLimit: Number(editingPlan.smsMonthlyLimit),
          whatsappMonthlyLimit: Number(editingPlan.whatsappMonthlyLimit),
          trialDays: Number(editingPlan.trialDays),
          gracePeriodDays: Number(editingPlan.gracePeriodDays),
          gstPercent: Number(editingPlan.gstPercent),
        },
      });
      notify('success', `Updated ${editingPlan.name} plan`, 'New pricing and usage limits are live.');
      setEditingPlan(null);
      loadAll();
    } catch (err) {
      notify('error', 'Plan update failed', err instanceof Error ? err.message : 'Unable to save plan.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="PLATFORM INTEGRATIONS"
        subtitle="Super Admin control plane for Firebase, Google Cloud Run, Gemini API, MSG91 SMS, Meta WhatsApp Cloud API, and Razorpay"
        actions={
          <SecondaryButton onClick={loadAll} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Status
          </SecondaryButton>
        }
      />

      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: 'services', label: 'Cloud & Third-Party Services (8)' },
          { value: 'ai-usage', label: 'AI Usage Dashboard' },
          { value: 'saas-plans', label: 'SaaS Subscription Plans' },
          { value: 'messaging-logs', label: 'Templates, Delivery & Payment Logs' },
        ]}
      />

      {tab === 'services' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cards.map((card) => (
            <div
              key={card.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      {card.category}
                    </div>
                    <h2 className="text-base font-bold text-[#0B1F3A] mt-0.5">{card.name}</h2>
                  </div>
                  <StatusText status={card.status} />
                </div>

                {/* Safe Non-Secret Metadata */}
                <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 text-xs space-y-1.5 text-slate-600">
                  {card.id === 'firebase-auth' && (
                    <>
                      <div>Project ID: <span className="font-mono text-slate-900">{String(card.metadata.projectId || '—')}</span></div>
                      <div>Auth Domain: <span className="font-mono text-slate-900">{String(card.metadata.authDomain || '—')}</span></div>
                    </>
                  )}
                  {card.id === 'cloud-firestore' && (
                    <>
                      <div>Database ID: <span className="font-mono text-slate-900 break-all">{String(card.metadata.databaseId || '—')}</span></div>
                      <div>Security Rules: <span className="text-emerald-700 font-semibold">Hardened Multi-Tenant Deployed</span></div>
                    </>
                  )}
                  {card.id === 'firebase-storage' && (
                    <>
                      <div>Bucket: <span className="font-mono text-slate-900">{String(card.metadata.storageBucket || '—')}</span></div>
                      <div>Policy: Private by default · Max 10 MB Docs / 5 MB Images</div>
                    </>
                  )}
                  {card.id === 'google-cloud-run' && (
                    <>
                      <div>Runtime: <span className="font-mono text-slate-900">{String(card.metadata.runtime || '—')}</span></div>
                      <div>Health Probe: <span className="font-mono text-slate-900">{String(card.metadata.healthEndpoint)}</span> (Port {String(card.metadata.port)})</div>
                    </>
                  )}
                  {card.id === 'gemini-api' && (
                    <>
                      <div>Model: <span className="font-mono text-slate-900">{String(card.metadata.model)}</span></div>
                      <div>
                        Server Key: <span className="font-semibold">{card.metadata.keyPresent ? 'Injected via Server Secrets' : 'Not set in environment secrets'}</span>
                      </div>
                    </>
                  )}
                  {card.id === 'msg91-sms' && (
                    <>
                      <div>Sender ID: <span className="font-mono text-slate-900">{String(card.metadata.senderId || 'Not set')}</span> · DLT Template: <span className="font-mono text-slate-900">{String(card.metadata.templateId || 'Not set')}</span></div>
                      <div>Auth Key: <span className="font-semibold">{card.metadata.hasAuthKey ? 'Configured (hidden)' : 'Missing'}</span></div>
                    </>
                  )}
                  {card.id === 'whatsapp-cloud' && (
                    <>
                      <div>Phone Number ID: <span className="font-mono text-slate-900">{String(card.metadata.phoneNumberId || 'Not set')}</span> · Graph {String(card.metadata.graphApiVersion)}</div>
                      <div>Webhook Path: <span className="font-mono text-slate-900">{String(card.metadata.webhookUrlPath)}</span> · {String(card.metadata.templatesCount)} Templates</div>
                    </>
                  )}
                  {card.id === 'razorpay' && (
                    <>
                      <div>Mode: <span className="font-mono uppercase font-semibold text-slate-900">{String(card.metadata.mode || 'test')}</span> · Key ID: <span className="font-mono text-slate-900">{String(card.metadata.keyIdPrefix || 'Not set')}</span></div>
                      <div>Webhook Path: <span className="font-mono text-slate-900">{String(card.metadata.webhookUrlPath)}</span> · Strict SaaS vs Society Separation</div>
                    </>
                  )}
                </div>

                {card.lastError && (
                  <div className="flex items-start gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="break-words">{card.lastError}</span>
                  </div>
                )}

                <div className="text-[11px] text-slate-400">
                  Last health check: {card.lastCheckedAt ? new Date(card.lastCheckedAt).toLocaleString('en-IN') : 'Never tested'}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <PrimaryButton
                    disabled={testingId === card.id}
                    onClick={() => handleTestConnection(card)}
                  >
                    <Activity className="w-3.5 h-3.5" />
                    {testingId === card.id ? 'Testing...' : 'Test Connection'}
                  </PrimaryButton>
                  {card.configurableInUi && (
                    <SecondaryButton onClick={() => openConfigureModal(card)}>
                      <Settings2 className="w-3.5 h-3.5" /> Configure
                    </SecondaryButton>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-teal-700">
                  <ExternalLink className="w-3 h-3" /> {card.docsFile}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'ai-usage' && logs && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Active Gemini Model</div>
              <div className="text-lg font-mono font-bold text-[#0B1F3A] mt-1">{logs.aiUsage.model}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Total Requests</div>
              <div className="text-2xl font-mono tabular-nums font-bold text-[#0B1F3A] mt-1">{logs.aiUsage.totalRequests}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Success / Errors</div>
              <div className="text-2xl font-mono tabular-nums font-bold text-teal-700 mt-1">
                {logs.aiUsage.successfulRequests} <span className="text-sm text-rose-600">/ {logs.aiUsage.failedRequests}</span>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Total Tokens Consumed</div>
              <div className="text-2xl font-mono tabular-nums font-bold text-[#0B1F3A] mt-1">
                {logs.aiUsage.totalTokens.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
              <Bot className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-bold text-[#0B1F3A]">Recent AI Requests & RBAC Audit</h3>
            </div>
            {logs.aiUsage.recentLogs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No Gemini AI requests recorded yet. Run a workflow in AI Society Assistant to log usage.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Timestamp</th>
                      <th className="px-4 py-2.5">Society</th>
                      <th className="px-4 py-2.5">User / Role</th>
                      <th className="px-4 py-2.5">Workflow</th>
                      <th className="px-4 py-2.5">Tokens</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {logs.aiUsage.recentLogs.map((l) => (
                      <tr key={String(l.id)}>
                        <td className="px-4 py-2.5 font-mono text-slate-600">{new Date(String(l.timestamp)).toLocaleTimeString('en-IN')}</td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{String(l.societyName)}</td>
                        <td className="px-4 py-2.5">{String(l.userEmail)} · <span className="text-slate-500">{String(l.userRole)}</span></td>
                        <td className="px-4 py-2.5 font-mono">{String(l.workflow)}</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums">{String(l.totalTokens)}</td>
                        <td className="px-4 py-2.5 font-semibold">{String(l.status)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'saas-plans' && (
        <div className="space-y-5">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-700">
            <strong className="text-[#0B1F3A]">Strict Revenue Separation:</strong> These plans govern <strong>HousingPilot SaaS Subscriptions</strong> billed to societies. Resident maintenance payments are collected separately via each society&apos;s own verified merchant/connected account in Settings → Society Payments.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {plans.map((plan) => (
              <div key={plan.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#0B1F3A]">{plan.name}</h3>
                    <span className="text-[11px] font-mono text-teal-700">{plan.trialDays}d trial</span>
                  </div>
                  <div className="text-xl font-mono tabular-nums font-bold text-[#0B1F3A]">
                    {plan.isCustomPricing ? (
                      'Custom Quote'
                    ) : (
                      <>
                        {formatINR(plan.baseMonthlyInr)}
                        <span className="text-xs font-sans font-normal text-slate-500"> + ₹{plan.perOccupiedFlatInr}/occupied flat/mo</span>
                      </>
                    )}
                  </div>
                  <div className="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-100">
                    <div>AI Quota: <span className="font-mono font-semibold">{plan.aiMonthlyLimit.toLocaleString('en-IN')}/mo</span></div>
                    <div>MSG91 SMS Quota: <span className="font-mono font-semibold">{plan.smsMonthlyLimit.toLocaleString('en-IN')}/mo</span></div>
                    <div>WhatsApp Quota: <span className="font-mono font-semibold">{plan.whatsappMonthlyLimit.toLocaleString('en-IN')}/mo</span></div>
                    <div>Grace Period: {plan.gracePeriodDays} days · GST: {plan.gstPercent}%</div>
                  </div>
                </div>
                <SecondaryButton onClick={() => setEditingPlan({ ...plan })} className="w-full justify-center">
                  <Sliders className="w-3.5 h-3.5" /> Edit Plan Pricing
                </SecondaryButton>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'messaging-logs' && (
        <div className="space-y-6">
          {/* Controlled Single Test Sender (never bulk, never simulated) */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[#0B1F3A]">Single Test Message Dispatch (Requires Live Verified Credentials)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Attempts a real API call via MSG91 or Meta WhatsApp Cloud API. Fails honestly if credentials or templates are unconfigured.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div>
                <FieldLabel>Recipient Mobile (with country code)</FieldLabel>
                <input
                  className={INPUT_CLS}
                  value={testMobile}
                  onChange={(e) => setTestMobile(e.target.value)}
                  placeholder="9198XXXXXXXX"
                />
              </div>
              <div>
                <FieldLabel>WhatsApp Template</FieldLabel>
                <select
                  className={INPUT_CLS}
                  value={testTemplateName}
                  onChange={(e) => setTestTemplateName(e.target.value)}
                >
                  {templates.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name} ({t.approvalStatus})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <SecondaryButton
                  onClick={async () => {
                    if (!testMobile.trim()) {
                      notify('error', 'Enter recipient mobile number first');
                      return;
                    }
                    try {
                      await apiRequest('/api/sms/send', {
                        method: 'POST',
                        body: {
                          societyId: 'platform-test',
                          mobile: testMobile.trim(),
                          variables: { var1: 'HousingPilot Test' },
                          type: 'test',
                          idempotencyKey: `test_sms_${Date.now()}`,
                        },
                      });
                      notify('success', 'MSG91 test SMS accepted');
                    } catch (err) {
                      notify('error', 'MSG91 test SMS failed', err instanceof Error ? err.message : 'Check config.');
                    } finally {
                      loadAll();
                    }
                  }}
                >
                  <Send className="w-3.5 h-3.5" /> Test MSG91
                </SecondaryButton>
                <AccentButton
                  onClick={async () => {
                    if (!testMobile.trim()) {
                      notify('error', 'Enter recipient mobile number first');
                      return;
                    }
                    try {
                      await apiRequest('/api/whatsapp/send', {
                        method: 'POST',
                        body: {
                          societyId: 'platform-test',
                          to: testMobile.trim(),
                          templateName: testTemplateName,
                          bodyParameters: ['HousingPilot Test'],
                          idempotencyKey: `test_wa_${Date.now()}`,
                        },
                      });
                      notify('success', 'WhatsApp template accepted');
                    } catch (err) {
                      notify('error', 'WhatsApp send failed', err instanceof Error ? err.message : 'Check config.');
                    } finally {
                      loadAll();
                    }
                  }}
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Test WhatsApp
                </AccentButton>
              </div>
            </div>
          </div>

          {/* 15 Configurable WhatsApp Templates */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-bold text-[#0B1F3A]">Configured WhatsApp Business Templates ({templates.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Template Name</th>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5">Use Case</th>
                    <th className="px-4 py-2.5">Meta Approval Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {templates.map((t) => (
                    <tr key={t.name}>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#0B1F3A]">{t.name}</td>
                      <td className="px-4 py-2.5">{t.category}</td>
                      <td className="px-4 py-2.5 text-slate-600">{t.useCase}</td>
                      <td className="px-4 py-2.5 font-mono">{t.approvalStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Payment & Notification Delivery Logs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <PlugZap className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-bold text-[#0B1F3A]">Notification Engine Delivery Logs</h3>
              </div>
              {!logs || logs.notificationLogs.length === 0 ? (
                <p className="text-xs text-slate-500">No notifications dispatched yet.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                  {logs.notificationLogs.map((l) => (
                    <div key={String(l.id)} className="border border-slate-100 rounded-lg p-2.5 bg-slate-50">
                      <div className="flex justify-between font-semibold text-[#0B1F3A]">
                        <span>{String(l.eventType)}</span>
                        <span className="font-mono text-teal-700">Final: {String(l.finalChannel)}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Society: {String(l.societyId)} · {new Date(String(l.timestamp)).toLocaleString('en-IN')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-bold text-[#0B1F3A]">Razorpay Payment Audit Trail</h3>
              </div>
              {!logs || logs.paymentLogs.length === 0 ? (
                <p className="text-xs text-slate-500">No payment orders or webhooks recorded yet.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                  {logs.paymentLogs.map((l) => (
                    <div key={String(l.id)} className="border border-slate-100 rounded-lg p-2.5 bg-slate-50">
                      <div className="flex justify-between font-semibold text-[#0B1F3A]">
                        <span>{String(l.domain)} · {String(l.orderId)}</span>
                        <span className="font-mono">{formatINR(Number(l.amountInr || 0))}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Status: {String(l.status)} · Mode: {String(l.mode)} · Society: {String(l.societyId)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Provider Configure Modal (Never Displays Saved Secrets!) */}
      <Modal
        open={Boolean(configModalService)}
        onClose={() => setConfigModalService(null)}
        title={configModalService ? `Configure ${configModalService.name}` : ''}
      >
        {configModalService && (
          <form onSubmit={handleSaveProviderConfig} className="space-y-4">
            <div className="text-xs bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-900">
              Saved secrets are never displayed in the browser. Leave secret inputs blank to keep existing server values, or enter new values to rotate credentials. For permanent Cloud Run persistence, also update Google Cloud Secret Manager (<span className="font-mono">SECRETS_CONFIGURATION.md</span>).
            </div>

            {configModalService.id === 'msg91-sms' && (
              <>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={msg91Enabled} onChange={(e) => setMsg91Enabled(e.target.checked)} />
                  Enable MSG91 SMS Gateway
                </label>
                <div>
                  <FieldLabel>MSG91 Auth Key (leave blank to keep existing)</FieldLabel>
                  <input type="password" className={INPUT_CLS} value={msg91AuthKey} onChange={(e) => setMsg91AuthKey(e.target.value)} placeholder="Enter MSG91_AUTH_KEY" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <FieldLabel>DLT Sender ID (6 chars)</FieldLabel>
                    <input className={INPUT_CLS} value={msg91SenderId} onChange={(e) => setMsg91SenderId(e.target.value)} placeholder="SOCPLT" />
                  </div>
                  <div>
                    <FieldLabel>DLT Entity ID</FieldLabel>
                    <input className={INPUT_CLS} value={msg91DltEntityId} onChange={(e) => setMsg91DltEntityId(e.target.value)} placeholder="1201XXXXXXXX" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <FieldLabel>Transactional Template ID</FieldLabel>
                    <input className={INPUT_CLS} value={msg91TemplateId} onChange={(e) => setMsg91TemplateId(e.target.value)} placeholder="65f..." />
                  </div>
                  <div>
                    <FieldLabel>OTP Template ID</FieldLabel>
                    <input className={INPUT_CLS} value={msg91OtpTemplateId} onChange={(e) => setMsg91OtpTemplateId(e.target.value)} placeholder="65f..." />
                  </div>
                </div>
              </>
            )}

            {configModalService.id === 'whatsapp-cloud' && (
              <>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={waEnabled} onChange={(e) => setWaEnabled(e.target.checked)} />
                  Enable Meta WhatsApp Business Cloud API
                </label>
                <div>
                  <FieldLabel>System User Access Token (leave blank to keep existing)</FieldLabel>
                  <input type="password" className={INPUT_CLS} value={waAccessToken} onChange={(e) => setWaAccessToken(e.target.value)} placeholder="EAA..." />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <FieldLabel>Phone Number ID</FieldLabel>
                    <input className={INPUT_CLS} value={waPhoneNumberId} onChange={(e) => setWaPhoneNumberId(e.target.value)} />
                  </div>
                  <div>
                    <FieldLabel>Business Account ID (WABA)</FieldLabel>
                    <input className={INPUT_CLS} value={waBusinessAccountId} onChange={(e) => setWaBusinessAccountId(e.target.value)} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <FieldLabel>Meta App Secret (HMAC verify)</FieldLabel>
                    <input type="password" className={INPUT_CLS} value={waAppSecret} onChange={(e) => setWaAppSecret(e.target.value)} />
                  </div>
                  <div>
                    <FieldLabel>Webhook Verify Token</FieldLabel>
                    <input type="password" className={INPUT_CLS} value={waVerifyToken} onChange={(e) => setWaVerifyToken(e.target.value)} />
                  </div>
                </div>
                <div>
                  <FieldLabel>Meta Graph API Version</FieldLabel>
                  <input className={INPUT_CLS} value={waGraphVersion} onChange={(e) => setWaGraphVersion(e.target.value)} placeholder="v21.0" />
                </div>
              </>
            )}

            {configModalService.id === 'razorpay' && (
              <>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={rzpEnabled} onChange={(e) => setRzpEnabled(e.target.checked)} />
                  Enable Razorpay Payments
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <FieldLabel>Mode Guardrail</FieldLabel>
                    <select className={INPUT_CLS} value={rzpMode} onChange={(e) => setRzpMode(e.target.value as 'test' | 'live')}>
                      <option value="test">Test Mode (rzp_test_*)</option>
                      <option value="live">Live Production Mode (rzp_live_*)</option>
                    </select>
                  </div>
                  <div>
                    <FieldLabel>Razorpay Key ID</FieldLabel>
                    <input className={INPUT_CLS} value={rzpKeyId} onChange={(e) => setRzpKeyId(e.target.value)} placeholder="rzp_test_..." />
                  </div>
                </div>
                <div>
                  <FieldLabel>Razorpay Key Secret (leave blank to keep existing)</FieldLabel>
                  <input type="password" className={INPUT_CLS} value={rzpKeySecret} onChange={(e) => setRzpKeySecret(e.target.value)} />
                </div>
                <div>
                  <FieldLabel>Razorpay Webhook Secret</FieldLabel>
                  <input type="password" className={INPUT_CLS} value={rzpWebhookSecret} onChange={(e) => setRzpWebhookSecret(e.target.value)} />
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" onClick={() => setConfigModalService(null)}>Cancel</SecondaryButton>
              <PrimaryButton type="submit" disabled={savingConfig}>
                <CheckCircle2 className="w-4 h-4" /> {savingConfig ? 'Saving...' : 'Save Configuration'}
              </PrimaryButton>
            </div>
          </form>
        )}
      </Modal>

      {/* SaaS Subscription Plan Editor Modal */}
      <Modal
        open={Boolean(editingPlan)}
        onClose={() => setEditingPlan(null)}
        title={editingPlan ? `Edit ${editingPlan.name} Subscription Plan` : ''}
      >
        {editingPlan && (
          <form onSubmit={handleSavePlan} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Base Monthly Fee (₹)</FieldLabel>
                <input
                  type="number"
                  min={0}
                  className={INPUT_CLS}
                  value={editingPlan.baseMonthlyInr}
                  onChange={(e) => setEditingPlan({ ...editingPlan, baseMonthlyInr: Number(e.target.value) })}
                />
              </div>
              <div>
                <FieldLabel>Per Occupied Flat / Month (₹)</FieldLabel>
                <input
                  type="number"
                  min={0}
                  className={INPUT_CLS}
                  value={editingPlan.perOccupiedFlatInr}
                  onChange={(e) => setEditingPlan({ ...editingPlan, perOccupiedFlatInr: Number(e.target.value) })}
                />
              </div>
              <div>
                <FieldLabel>Monthly AI Limit</FieldLabel>
                <input
                  type="number"
                  min={0}
                  className={INPUT_CLS}
                  value={editingPlan.aiMonthlyLimit}
                  onChange={(e) => setEditingPlan({ ...editingPlan, aiMonthlyLimit: Number(e.target.value) })}
                />
              </div>
              <div>
                <FieldLabel>GST (%)</FieldLabel>
                <input
                  type="number"
                  min={0}
                  max={28}
                  className={INPUT_CLS}
                  value={editingPlan.gstPercent}
                  onChange={(e) => setEditingPlan({ ...editingPlan, gstPercent: Number(e.target.value) })}
                />
              </div>
              <div>
                <FieldLabel>Trial Days</FieldLabel>
                <input
                  type="number"
                  min={0}
                  className={INPUT_CLS}
                  value={editingPlan.trialDays}
                  onChange={(e) => setEditingPlan({ ...editingPlan, trialDays: Number(e.target.value) })}
                />
              </div>
              <div>
                <FieldLabel>Grace Period Days</FieldLabel>
                <input
                  type="number"
                  min={0}
                  className={INPUT_CLS}
                  value={editingPlan.gracePeriodDays}
                  onChange={(e) => setEditingPlan({ ...editingPlan, gracePeriodDays: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" onClick={() => setEditingPlan(null)}>Cancel</SecondaryButton>
              <PrimaryButton type="submit">Save Plan Pricing</PrimaryButton>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
