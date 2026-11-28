import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Landmark, Plus } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { exportToCsv, formatDate, formatINR } from '../lib/formatters';
import { FinancialTransaction } from '../types/models';
import {
  FieldLabel,
  INPUT_CLS,
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
  StatusText,
} from '../components/ui/Primitives';

export function FinancialManagementModule() {
  const {
    activeUser,
    capabilities,
    scopedTransactions,
    scopedBudgets,
    addFinancialTransaction,
    notify,
  } = useSociety();

  const [tab, setTab] = useState<'ledger' | 'budgets' | 'reports'>('ledger');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'Income' | 'Expense'>('ALL');
  const [fy, setFy] = useState<'FY 2026-27' | 'FY 2025-26'>('FY 2026-27');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    type: 'Expense' as 'Income' | 'Expense',
    date: '2026-11-26',
    category: 'Vendor Payout',
    description: '',
    partyName: '',
    accountName: 'HDFC Operating A/C' as FinancialTransaction['accountName'],
    amount: 15000,
    referenceNote: '',
  });

  const fyTransactions = useMemo(
    () => scopedTransactions.filter((t) => t.financialYear === fy),
    [scopedTransactions, fy]
  );

  const filtered = useMemo(() => {
    if (typeFilter === 'ALL') return fyTransactions;
    return fyTransactions.filter((t) => t.type === typeFilter);
  }, [fyTransactions, typeFilter]);

  const totalIncome = fyTransactions
    .filter((t) => t.type === 'Income')
    .reduce((s, t) => s + t.amount, 0);
  const totalExpense = fyTransactions
    .filter((t) => t.type === 'Expense')
    .reduce((s, t) => s + t.amount, 0);
  const netSurplus = totalIncome - totalExpense;

  const accountSummaries = [
    { name: 'HDFC Operating A/C', balance: 1842500 + netSurplus, note: 'Primary day-to-day maintenance account' },
    { name: 'SBI Sinking Fund FD', balance: 4650000, note: 'Statutory reserve · 7.1% p.a.' },
    { name: 'Society Petty Cash', balance: 42800, note: 'Imprest facility desk cash' },
  ];

  const categoryChartData = useMemo(() => {
    const map = new Map<string, { category: string; Income: number; Expense: number }>();
    for (const t of fyTransactions) {
      const existing = map.get(t.category) ?? { category: t.category, Income: 0, Expense: 0 };
      if (t.type === 'Income') existing.Income += t.amount;
      else existing.Expense += t.amount;
      map.set(t.category, existing);
    }
    return Array.from(map.values());
  }, [fyTransactions]);

  const handleAddTxn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.description.trim() || form.amount <= 0) return;
    addFinancialTransaction({
      ...form,
      amount: Number(form.amount),
      financialYear: fy,
      approvedBy: activeUser.name,
    });
    setModalOpen(false);
    setForm({ ...form, description: '', partyName: '', referenceNote: '' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Management"
        subtitle={`Audit-friendly Income & Expense Ledger, Vendor Payments, Cash/Bank Balances & Annual Budgets (${fy})`}
        actions={
          <>
            <select
              value={fy}
              onChange={(e) => setFy(e.target.value as 'FY 2026-27' | 'FY 2025-26')}
              className="h-10 px-3 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-[#0B1F3A]"
            >
              <option value="FY 2026-27">FY 2026-27</option>
              <option value="FY 2025-26">FY 2025-26</option>
            </select>
            <SecondaryButton
              onClick={() => {
                exportToCsv(
                  `housingpilot_ledger_${fy.replace(/\s+/g, '_')}.csv`,
                  ['Voucher', 'Date', 'Type', 'Category', 'Party', 'Account', 'Amount', 'Approved By'],
                  filtered.map((t) => [t.voucherNumber, t.date, t.type, t.category, t.partyName, t.accountName, t.amount, t.approvedBy])
                );
                notify('success', 'Financial ledger exported to CSV');
              }}
            >
              <Download className="w-4 h-4" /> Export Ledger
            </SecondaryButton>
            {capabilities.canManageFinancials && (
              <PrimaryButton onClick={() => setModalOpen(true)}>
                <Plus className="w-4 h-4" /> Post Voucher
              </PrimaryButton>
            )}
          </>
        }
      />

      {/* Cash & Bank Account Summaries */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {accountSummaries.map((acc) => (
          <div key={acc.name} className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{acc.name}</span>
              <Landmark className="w-4 h-4 text-teal-600" />
            </div>
            <p className="text-2xl font-bold text-[#0B1F3A] mt-2 font-mono tabular-nums">{formatINR(acc.balance)}</p>
            <p className="text-xs text-slate-500 mt-1">{acc.note}</p>
          </div>
        ))}
      </div>

      {/* Income vs Expenditure Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
        <div className="pt-2 sm:pt-0">
          <p className="text-xs text-slate-500">Recorded Period Income</p>
          <p className="text-xl font-bold text-emerald-700 font-mono tabular-nums mt-0.5">{formatINR(totalIncome)}</p>
        </div>
        <div className="pt-3 sm:pt-0 sm:pl-5">
          <p className="text-xs text-slate-500">Recorded Period Expenditure</p>
          <p className="text-xl font-bold text-[#0B1F3A] font-mono tabular-nums mt-0.5">{formatINR(totalExpense)}</p>
        </div>
        <div className="pt-3 sm:pt-0 sm:pl-5">
          <p className="text-xs text-slate-500">Net Operating Surplus</p>
          <p className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${netSurplus >= 0 ? 'text-teal-700' : 'text-red-700'}`}>
            {formatINR(netSurplus)}
          </p>
        </div>
      </div>

      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: 'ledger', label: 'Income & Expense Register', count: fyTransactions.length },
          { value: 'budgets', label: 'Annual Budgets', count: scopedBudgets.length },
          { value: 'reports', label: 'Income vs Expenditure Chart' },
        ]}
      />

      {tab === 'ledger' && (
        <div className="space-y-4">
          <SegmentedControl
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'ALL', label: 'All Vouchers', count: fyTransactions.length },
              { value: 'Income', label: 'Income Register', count: fyTransactions.filter((t) => t.type === 'Income').length },
              { value: 'Expense', label: 'Expense & Vendor Payouts', count: fyTransactions.filter((t) => t.type === 'Expense').length },
            ]}
          />
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Voucher & Date</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Category & Narration</th>
                    <th className="py-3 px-4">Party & Account</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4">Approved By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono text-xs whitespace-nowrap">
                        <div className="font-bold text-[#0B1F3A]">{t.voucherNumber}</div>
                        <div className="text-slate-500">{formatDate(t.date)}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText label={t.type} tone={t.type === 'Income' ? 'positive' : 'neutral'} showIcon={false} />
                      </td>
                      <td className="py-3.5 px-4 max-w-sm">
                        <div className="font-semibold text-slate-900">{t.category}</div>
                        <div className="text-xs text-slate-600 mt-0.5">{t.description}</div>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">{t.referenceNote}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div className="font-medium text-slate-800">{t.partyName}</div>
                        <div className="text-slate-500">{t.accountName}</div>
                      </td>
                      <td className={`py-3.5 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap ${t.type === 'Income' ? 'text-emerald-700' : 'text-slate-900'}`}>
                        {t.type === 'Income' ? '+' : '-'}{formatINR(t.amount)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">{t.approvedBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'budgets' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <h3 className="text-base font-bold text-[#0B1F3A]">Annual Society Budget Utilization ({fy})</h3>
            <p className="text-xs text-slate-500 mt-0.5">Approved Managing Committee heads vs actual spend to date</p>
          </div>
          <div className="space-y-4">
            {scopedBudgets.map((b) => {
              const pct = Math.min(100, Math.round((b.spentToDate / Math.max(1, b.allocatedAnnual)) * 100));
              const remaining = b.allocatedAnnual - b.spentToDate;
              return (
                <div key={b.id} className="pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm mb-1.5">
                    <span className="font-semibold text-[#0B1F3A]">{b.head}</span>
                    <span className="font-mono text-xs tabular-nums text-slate-600">
                      Spent <strong className="text-slate-900">{formatINR(b.spentToDate)}</strong> of {formatINR(b.allocatedAnnual)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${pct > 85 ? 'bg-amber-600' : 'bg-teal-600'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                    Remaining allocation: {formatINR(remaining)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-base font-bold text-[#0B1F3A] mb-1">Category-Wise Income vs. Expenditure ({fy})</h3>
          <p className="text-xs text-slate-500 mb-4">Aggregated directly from posted ledger vouchers</p>
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#475569' }} interval={0} angle={-12} textAnchor="end" />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(v) => formatINR(Number(v ?? 0))} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                <Legend />
                <Bar dataKey="Income" fill="#059669" radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Bar dataKey="Expense" fill="#0B1F3A" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Post Voucher Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Post Audit-Logged Financial Voucher">
        <form onSubmit={handleAddTxn} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Voucher Type</FieldLabel>
              <select className={INPUT_CLS} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as 'Income' | 'Expense' })}>
                <option value="Expense">Expense / Vendor Payment</option>
                <option value="Income">Income / Receipt</option>
              </select>
            </div>
            <div>
              <FieldLabel required>Date</FieldLabel>
              <input type="date" className={INPUT_CLS} required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Account Head / Category</FieldLabel>
              <input className={INPUT_CLS} required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Bank / Cash Account</FieldLabel>
              <select className={INPUT_CLS} value={form.accountName} onChange={(e) => setForm({ ...form, accountName: e.target.value as FinancialTransaction['accountName'] })}>
                <option value="HDFC Operating A/C">HDFC Operating A/C</option>
                <option value="SBI Sinking Fund FD">SBI Sinking Fund FD</option>
                <option value="Society Petty Cash">Society Petty Cash</option>
              </select>
            </div>
            <div>
              <FieldLabel required>Party / Vendor / Payer Name</FieldLabel>
              <input className={INPUT_CLS} required value={form.partyName} onChange={(e) => setForm({ ...form, partyName: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Amount (INR)</FieldLabel>
              <input type="number" min={1} className={INPUT_CLS} required value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>Narration / Description</FieldLabel>
              <input className={INPUT_CLS} required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Invoice / Cheque / UTR Reference</FieldLabel>
              <input className={INPUT_CLS} value={form.referenceNote} onChange={(e) => setForm({ ...form, referenceNote: e.target.value })} placeholder="Bill No. or NEFT reference" />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Post to Ledger</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
