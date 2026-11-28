import React, { useMemo, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { daysUntil, formatDate, formatINR } from '../lib/formatters';
import { AmcContract, VendorCategory } from '../types/models';
import {
  EmptyState,
  FieldLabel,
  INPUT_CLS,
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
  StatusText,
  toneForStatus,
} from '../components/ui/Primitives';

export function AmcManagementModule() {
  const { capabilities, scopedAmcs, scopedVendors, saveAmc, renewAmc } = useSociety();
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [renewTarget, setRenewTarget] = useState<AmcContract | null>(null);
  const [renewEndDate, setRenewEndDate] = useState('2027-11-25');
  const [renewValue, setRenewValue] = useState(0);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    vendorId: scopedVendors[0]?.id ?? '',
    serviceCategory: 'Lift Maintenance' as VendorCategory,
    coveredAssetsCount: 5,
    coverageScope: '',
    startDate: '2026-11-26',
    endDate: '2027-11-25',
    annualValue: 200000,
    paymentFrequency: 'Quarterly' as AmcContract['paymentFrequency'],
    slaResponseHours: 4,
    status: 'Active' as AmcContract['status'],
  });

  const filtered = useMemo(() => {
    if (statusFilter === 'ALL') return scopedAmcs;
    return scopedAmcs.filter((a) => a.status === statusFilter);
  }, [scopedAmcs, statusFilter]);

  const totalAmcSpend = scopedAmcs.reduce((sum, a) => sum + a.annualValue, 0);
  const expiringCount = scopedAmcs.filter((a) => a.status === 'Expiring Soon').length;
  const expiredCount = scopedAmcs.filter((a) => a.status === 'Expired').length;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const vendor = scopedVendors.find((v) => v.id === form.vendorId) ?? scopedVendors[0];
    if (!vendor) return;
    saveAmc({
      ...form,
      vendorId: vendor.id,
      vendorName: vendor.name,
      serviceCategory: vendor.category,
    });
    setCreateOpen(false);
  };

  const handleRenewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewTarget) return;
    renewAmc(renewTarget.id, renewEndDate, Number(renewValue));
    setRenewTarget(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AMC Contract Management"
        subtitle={`Total Annual AMC Value ${formatINR(totalAmcSpend)} · ${expiringCount} Expiring Soon · ${expiredCount} Expired`}
        actions={
          capabilities.canManageAssetsAndAmc && (
            <PrimaryButton onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" />
              New AMC Contract
            </PrimaryButton>
          )
        }
      />

      {/* Expiry Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Contracts</p>
          <p className="text-2xl font-bold text-[#0B1F3A] mt-1 font-mono tabular-nums">{scopedAmcs.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Annualized AMC Budget</p>
          <p className="text-2xl font-bold text-[#0B1F3A] mt-1 font-mono tabular-nums">{formatINR(totalAmcSpend)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-amber-700 font-medium">Expiring Within 60 Days</p>
          <p className="text-2xl font-bold text-amber-700 mt-1 font-mono tabular-nums">{expiringCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-red-700 font-medium">Expired (Action Required)</p>
          <p className="text-2xl font-bold text-red-700 mt-1 font-mono tabular-nums">{expiredCount}</p>
        </div>
      </div>

      <SegmentedControl
        value={statusFilter}
        onChange={setStatusFilter}
        options={[
          { value: 'ALL', label: 'All Contracts', count: scopedAmcs.length },
          { value: 'Active', label: 'Active', count: scopedAmcs.filter((a) => a.status === 'Active').length },
          { value: 'Expiring Soon', label: 'Expiring Soon', count: expiringCount },
          { value: 'Expired', label: 'Expired', count: expiredCount },
          { value: 'Renewed', label: 'Renewed', count: scopedAmcs.filter((a) => a.status === 'Renewed').length },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState title="No AMC contracts in this view" description="Switch status filter or register a new Annual Maintenance Contract." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Contract</th>
                  <th className="py-3 px-4">Vendor & Scope</th>
                  <th className="py-3 px-4 text-right">Assets</th>
                  <th className="py-3 px-4">Validity & Expiry</th>
                  <th className="py-3 px-4 text-right">Annual Value</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((amc) => {
                  const days = daysUntil(amc.endDate);
                  return (
                    <tr key={amc.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#0B1F3A] whitespace-nowrap">
                        {amc.contractCode}
                        <div className="font-sans font-normal text-slate-500 mt-0.5">SLA {amc.slaResponseHours}h</div>
                      </td>
                      <td className="py-3.5 px-4 max-w-sm">
                        <div className="font-semibold text-slate-900">{amc.vendorName}</div>
                        <div className="text-xs text-teal-700 font-medium">{amc.serviceCategory}</div>
                        <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">{amc.coverageScope}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums">{amc.coveredAssetsCount}</td>
                      <td className="py-3.5 px-4 text-xs font-mono tabular-nums whitespace-nowrap">
                        <div>{formatDate(amc.startDate)} → {formatDate(amc.endDate)}</div>
                        <div className={days !== null && days <= 30 ? 'text-red-700 font-semibold' : 'text-slate-500'}>
                          {days !== null ? (days < 0 ? `${Math.abs(days)} days expired` : `${days} days remaining`) : '—'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">
                        {formatINR(amc.annualValue)}
                        <div className="text-[11px] font-sans font-normal text-slate-500">{amc.paymentFrequency}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText label={amc.status} tone={toneForStatus(amc.status)} />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {capabilities.canManageAssetsAndAmc && (
                          <button
                            type="button"
                            onClick={() => {
                              setRenewTarget(amc);
                              setRenewValue(amc.annualValue);
                              setRenewEndDate('2027-12-31');
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer whitespace-nowrap"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Renew
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Renew AMC Modal */}
      <Modal
        open={Boolean(renewTarget)}
        onClose={() => setRenewTarget(null)}
        title={renewTarget ? `Renew ${renewTarget.contractCode}` : ''}
        subtitle={renewTarget ? `${renewTarget.vendorName} · ${renewTarget.serviceCategory}` : ''}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleRenewSubmit} className="space-y-4">
          <div>
            <FieldLabel required>New Contract Expiry Date</FieldLabel>
            <input type="date" className={INPUT_CLS} required value={renewEndDate} onChange={(e) => setRenewEndDate(e.target.value)} />
          </div>
          <div>
            <FieldLabel required>Renewed Annual Contract Value (INR)</FieldLabel>
            <input type="number" className={INPUT_CLS} required value={renewValue} onChange={(e) => setRenewValue(Number(e.target.value))} />
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setRenewTarget(null)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Confirm AMC Renewal</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* New AMC Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Annual Maintenance Contract">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <FieldLabel required>Empaneled Vendor</FieldLabel>
              <select className={INPUT_CLS} value={form.vendorId} onChange={(e) => setForm({ ...form, vendorId: e.target.value })}>
                {scopedVendors.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.category})</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>Coverage Scope</FieldLabel>
              <input className={INPUT_CLS} required value={form.coverageScope} onChange={(e) => setForm({ ...form, coverageScope: e.target.value })} placeholder="Assets covered, OEM spares, visit cadence" />
            </div>
            <div>
              <FieldLabel>Start Date</FieldLabel>
              <input type="date" className={INPUT_CLS} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            </div>
            <div>
              <FieldLabel>End Date</FieldLabel>
              <input type="date" className={INPUT_CLS} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Annual Value (INR)</FieldLabel>
              <input type="number" className={INPUT_CLS} value={form.annualValue} onChange={(e) => setForm({ ...form, annualValue: Number(e.target.value) })} />
            </div>
            <div>
              <FieldLabel>Covered Assets Count</FieldLabel>
              <input type="number" min={1} className={INPUT_CLS} value={form.coveredAssetsCount} onChange={(e) => setForm({ ...form, coveredAssetsCount: Number(e.target.value) })} />
            </div>
            <div>
              <FieldLabel>Payment Frequency</FieldLabel>
              <select className={INPUT_CLS} value={form.paymentFrequency} onChange={(e) => setForm({ ...form, paymentFrequency: e.target.value as AmcContract['paymentFrequency'] })}>
                <option value="Monthly">Monthly</option>
                <option value="Quarterly">Quarterly</option>
                <option value="Semi-Annual">Semi-Annual</option>
                <option value="Annual">Annual</option>
              </select>
            </div>
            <div>
              <FieldLabel>SLA Response (Hours)</FieldLabel>
              <input type="number" min={1} className={INPUT_CLS} value={form.slaResponseHours} onChange={(e) => setForm({ ...form, slaResponseHours: Number(e.target.value) })} />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Save AMC Contract</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
