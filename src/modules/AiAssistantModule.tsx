import React, { useState } from 'react';
import { AlertTriangle, Bot, Copy, Megaphone, Send } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { apiRequest } from '../lib/apiClient';
import { copyToClipboard } from '../lib/formatters';
import {
  AccentButton,
  INPUT_CLS,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
} from '../components/ui/Primitives';

type PromptKey =
  | 'notice'
  | 'complaints'
  | 'agenda'
  | 'minutes'
  | 'vendors'
  | 'expenses'
  | 'amc'
  | 'pm'
  | 'monthly';

const WORKFLOWS: Array<{ key: PromptKey; title: string; subtitle: string; defaultPrompt: string }> = [
  {
    key: 'notice',
    title: 'Generate Society Notice',
    subtitle: 'Draft formal circular for water/DG shutdown or rules',
    defaultPrompt: 'Draft a formal residential society notice based on current society maintenance priorities and open operational items.',
  },
  {
    key: 'complaints',
    title: 'Summarise Open Complaints',
    subtitle: 'Group open & overdue tickets by category & priority',
    defaultPrompt: 'Summarise all open and overdue complaints grouped by category and priority, with recommended committee actions.',
  },
  {
    key: 'agenda',
    title: 'Generate Meeting Agenda',
    subtitle: 'Managing Committee agenda from current society priorities',
    defaultPrompt: 'Prepare a structured Managing Committee meeting agenda based on open complaints, AMC renewals, preventive maintenance, and dues.',
  },
  {
    key: 'minutes',
    title: 'Prepare Meeting Minutes',
    subtitle: 'Draft structured minutes & action items template',
    defaultPrompt: 'Draft a structured Managing Committee meeting minutes template with resolutions and owner action items.',
  },
  {
    key: 'vendors',
    title: 'Analyse Vendor Performance',
    subtitle: 'Rank empaneled agencies by SLA rating & completion rate',
    defaultPrompt: 'Analyse our empaneled vendors by SLA rating, task completion rate, and upcoming contract expirations.',
  },
  {
    key: 'expenses',
    title: 'Summarise Maintenance Expenses',
    subtitle: 'Break down period expenses, surplus & budget utilization',
    defaultPrompt: 'Summarise recorded society income, maintenance expenditure, net surplus, and budget utilization.',
  },
  {
    key: 'amc',
    title: 'Identify Overdue AMC Contracts',
    subtitle: 'Highlight expired & expiring vendor contracts',
    defaultPrompt: 'Identify expired or soon-to-expire AMC contracts and recommend renewal negotiation steps.',
  },
  {
    key: 'pm',
    title: 'Recommend Upcoming Preventive Maintenance',
    subtitle: 'Prioritize overdue & near-due equipment checklists',
    defaultPrompt: 'Review preventive maintenance schedules and recommend immediate inspection priorities.',
  },
  {
    key: 'monthly',
    title: 'Generate Monthly Operational Summary',
    subtitle: 'Executive board packet across occupancy, ops & finance',
    defaultPrompt: 'Generate an executive monthly operational summary covering occupancy, complaints, assets, AMCs, and financial standing.',
  },
];

interface AiAssistResponse {
  ok: boolean;
  text: string;
  model: string;
  usage: {
    promptTokens: number;
    outputTokens: number;
    totalTokens: number;
    monthlyUsed: number;
    monthlyLimit: number;
  };
}

export function AiAssistantModule() {
  const {
    hasSocieties,
    activeSociety,
    activeUser,
    scopedFlats,
    scopedResidents,
    scopedComplaints,
    scopedVendors,
    scopedAssets,
    scopedAmcs,
    scopedPMs,
    scopedInvoices,
    scopedTransactions,
    scopedBudgets,
    saveAnnouncement,
    notify,
  } = useSociety();

  const [selectedKey, setSelectedKey] = useState<PromptKey>('monthly');
  const [customPrompt, setCustomPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [output, setOutput] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [usageMeta, setUsageMeta] = useState<AiAssistResponse['usage'] & { model: string } | null>(null);

  const buildScopedSnapshot = () => ({
    society: {
      id: activeSociety.id,
      name: activeSociety.name,
      city: activeSociety.city,
      state: activeSociety.state,
      planTier: activeSociety.planTier,
    },
    counts: {
      flats: scopedFlats.length,
      occupiedFlats: scopedFlats.filter((f) => f.occupancyStatus !== 'Vacant').length,
      residents: scopedResidents.length,
      openComplaints: scopedComplaints.filter((c) => c.status !== 'Resolved' && c.status !== 'Closed').length,
      vendors: scopedVendors.length,
      assets: scopedAssets.length,
      amcs: scopedAmcs.length,
      preventiveSchedules: scopedPMs.length,
    },
    complaints: scopedComplaints.slice(0, 20).map((c) => ({
      code: c.complaintCode,
      flat: c.flatNumber,
      category: c.category,
      priority: c.priority,
      status: c.status,
      dueDate: c.dueDate,
      title: c.title,
    })),
    vendors: scopedVendors.slice(0, 15).map((v) => ({
      name: v.name,
      category: v.category,
      slaRating: v.slaRating,
      tasksCompleted: v.tasksCompleted,
      tasksTotal: v.tasksTotal,
      status: v.status,
    })),
    amcs: scopedAmcs.slice(0, 15).map((a) => ({
      code: a.contractCode,
      vendor: a.vendorName,
      category: a.serviceCategory,
      endDate: a.endDate,
      status: a.status,
      annualValue: a.annualValue,
    })),
    preventiveMaintenances: scopedPMs.slice(0, 15).map((p) => ({
      code: p.scheduleCode,
      title: p.title,
      nextDueDate: p.nextDueDate,
      status: p.status,
    })),
    allInvoices: scopedInvoices.slice(0, 20).map((i) => ({
      invoiceNumber: i.invoiceNumber,
      flatNumber: i.flatNumber,
      totalAmount: i.totalAmount,
      amountPaid: i.amountPaid,
      status: i.status,
    })),
    transactions: scopedTransactions.slice(0, 20).map((t) => ({
      date: t.date,
      type: t.type,
      category: t.category,
      amount: t.amount,
    })),
    budgets: scopedBudgets.slice(0, 15),
  });

  const executeGeminiAssist = async (workflowKey: string, promptText: string) => {
    if (!hasSocieties || !activeSociety.id) {
      setErrorMsg('Create or select a residential society first so the AI assistant can scope context securely.');
      return;
    }
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const res = await apiRequest<AiAssistResponse>('/api/ai/assist', {
        method: 'POST',
        body: {
          societyId: activeSociety.id,
          societyName: activeSociety.name,
          userRole: activeUser.role,
          workflow: workflowKey,
          prompt: promptText,
          planTier: activeSociety.planTier,
          contextSnapshot: buildScopedSnapshot(),
        },
      });
      setOutput(res.text);
      setUsageMeta({ ...res.usage, model: res.model });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini API call failed.';
      setErrorMsg(msg);
      notify('error', 'AI Assistant request failed', msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const runWorkflow = (wf: (typeof WORKFLOWS)[number]) => {
    setSelectedKey(wf.key);
    executeGeminiAssist(wf.key, wf.defaultPrompt);
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customPrompt.trim()) return;
    executeGeminiAssist('custom', customPrompt.trim());
  };

  const handlePublishAsNotice = () => {
    if (!output.trim()) return;
    saveAnnouncement({
      title: `Society Circular — ${WORKFLOWS.find((w) => w.key === selectedKey)?.title ?? 'Operations Update'}`,
      category: 'General',
      priority: 'Normal',
      audience: 'All Residents',
      content: output,
      publishedBy: `${activeUser.name} (AI-Assisted Draft)`,
      publishedDate: new Date().toISOString().slice(0, 10),
      pinned: false,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Society Assistant"
        subtitle="Server-side Gemini API copilot with strict tenant isolation, RBAC filtering, and plan quota enforcement"
      />

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-start gap-3 text-xs text-slate-700">
        <Bot className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold text-[#0B1F3A]">Live Server-Side Gemini Integration:</strong> All prompts route through <span className="font-mono">/api/ai/assist</span> using server-managed <span className="font-mono">GEMINI_API_KEY</span>. Responses are scoped exclusively to <strong>{activeSociety.name}</strong> and never execute autonomous financial approvals.
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
            <h2 className="text-sm font-bold text-[#0B1F3A]">Executive Copilot Workflows (9)</h2>
            <p className="text-xs text-slate-500 mt-0.5">Click a workflow to call Gemini with live Firestore context</p>
          </div>
          <div className="divide-y divide-slate-100">
            {WORKFLOWS.map((wf) => {
              const active = selectedKey === wf.key;
              return (
                <button
                  key={wf.key}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => runWorkflow(wf)}
                  className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer disabled:opacity-60 ${
                    active ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className={`text-sm font-semibold ${active ? 'text-teal-800' : 'text-[#0B1F3A]'}`}>
                    {wf.title}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{wf.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
              <div className="text-xs">
                <span className="font-mono font-bold text-teal-700">GEMINI API</span>
                <span className="mx-2 text-slate-300">·</span>
                <span className="font-semibold text-[#0B1F3A]">{activeSociety.name}</span>
                {usageMeta && (
                  <span className="ml-2 text-slate-500 font-mono">
                    ({usageMeta.model} · {usageMeta.totalTokens} tokens · {usageMeta.monthlyUsed}/{usageMeta.monthlyLimit} mo)
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <SecondaryButton
                  disabled={!output}
                  onClick={async () => {
                    await copyToClipboard(output);
                    notify('success', 'AI output copied to clipboard');
                  }}
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </SecondaryButton>
                <AccentButton disabled={!output} onClick={handlePublishAsNotice}>
                  <Megaphone className="w-3.5 h-3.5" /> Publish as Notice
                </AccentButton>
              </div>
            </div>

            <div className="p-5 min-h-[340px]">
              {errorMsg && (
                <div className="mb-4 flex items-start gap-2.5 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-3.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <div>
                    <div className="font-semibold">Gemini Request Could Not Complete</div>
                    <div className="mt-0.5">{errorMsg}</div>
                  </div>
                </div>
              )}

              {isGenerating ? (
                <div className="space-y-3 animate-pulse">
                  <div className="h-4 bg-slate-200 rounded w-2/3" />
                  <div className="h-3.5 bg-slate-100 rounded w-full" />
                  <div className="h-3.5 bg-slate-100 rounded w-5/6" />
                  <div className="h-3.5 bg-slate-100 rounded w-4/5" />
                </div>
              ) : output ? (
                <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 leading-relaxed">
                  {output}
                </pre>
              ) : (
                <div className="h-full flex flex-col items-center justify-center py-12 text-center space-y-2">
                  <Bot className="w-8 h-8 text-slate-300" />
                  <p className="text-sm font-semibold text-slate-700">Select a workflow or ask a question below</p>
                  <p className="text-xs text-slate-500 max-w-md">
                    Responses are generated live by Gemini on the server using only your currently selected society&apos;s authorized Firestore records.
                  </p>
                </div>
              )}
            </div>
          </div>

          <form onSubmit={handleCustomSubmit} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-2.5">
            <input
              className={INPUT_CLS}
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="Ask a society operations, governance, or maintenance question..."
            />
            <PrimaryButton type="submit" disabled={isGenerating}>
              <Send className="w-4 h-4" />
              Ask Gemini
            </PrimaryButton>
          </form>
        </div>
      </div>
    </div>
  );
}
