import React, { useMemo, useState } from 'react';
import { LogIn, LogOut, Plus, Search, ShieldCheck } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { VisitorCategory } from '../types/models';
import {
  AccentButton,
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

const VISITOR_CATEGORIES: VisitorCategory[] = [
  'Guest', 'Delivery', 'Service Provider', 'Cab', 'Contractor',
];

export function VisitorManagementModule() {
  const {
    activeUser,
    capabilities,
    scopedVisitors,
    scopedFlats,
    scopedGuards,
    addVisitor,
    updateVisitorStatus,
  } = useSociety();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Inside' | 'Expected' | 'Exited'>('ALL');
  const [catFilter, setCatFilter] = useState<string>('ALL');

  const [modalMode, setModalMode] = useState<'preapprove' | 'entry' | null>(null);
  const [form, setForm] = useState({
    visitorName: '',
    phone: '+91 ',
    visitingFlat: activeUser.flatNumber ?? scopedFlats[0]?.flatNumber ?? 'A-101',
    category: 'Guest' as VisitorCategory,
    vehicleNumber: '',
    purpose: '',
    gateName: 'Main Gate 1',
  });

  const roleScoped = useMemo(() => {
    if (capabilities.isResidentScoped && activeUser.flatNumber) {
      return scopedVisitors.filter((v) => v.visitingFlat === activeUser.flatNumber);
    }
    return scopedVisitors;
  }, [scopedVisitors, capabilities.isResidentScoped, activeUser.flatNumber]);

  const filtered = useMemo(() => {
    return roleScoped.filter((v) => {
      if (statusFilter !== 'ALL' && v.status !== statusFilter) return false;
      if (catFilter !== 'ALL' && v.category !== catFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          v.visitorName.toLowerCase().includes(q) ||
          v.visitingFlat.toLowerCase().includes(q) ||
          v.passCode.toLowerCase().includes(q) ||
          (v.vehicleNumber?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [roleScoped, statusFilter, catFilter, search]);

  const openModal = (mode: 'preapprove' | 'entry') => {
    setForm({
      visitorName: '',
      phone: '+91 98',
      visitingFlat: activeUser.flatNumber ?? scopedFlats[0]?.flatNumber ?? 'A-101',
      category: mode === 'preapprove' ? 'Guest' : 'Delivery',
      vehicleNumber: '',
      purpose: '',
      gateName: 'Main Gate 1',
    });
    setModalMode(mode);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalMode) return;
    const isPre = modalMode === 'preapprove';
    addVisitor({
      visitorName: form.visitorName.trim(),
      phone: form.phone.trim(),
      visitingFlat: form.visitingFlat,
      category: form.category,
      vehicleNumber: form.vehicleNumber.trim().toUpperCase() || undefined,
      entryTime: isPre ? undefined : '2026-11-26 11:30',
      residentApproval: isPre ? 'Pre-Approved' : 'Pending',
      guardName: scopedGuards[0]?.name ?? activeUser.name,
      gateName: form.gateName,
      purpose: form.purpose.trim() || `${form.category} visit`,
      status: isPre ? 'Expected' : 'Inside',
    });
    setModalMode(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Visitor Management"
        subtitle={`${roleScoped.filter((v) => v.status === 'Inside').length} Inside Campus · ${roleScoped.filter((v) => v.status === 'Expected').length} Pre-Approved Expected · Real-time Gate Log`}
        actions={
          <>
            <AccentButton onClick={() => openModal('preapprove')}>
              <ShieldCheck className="w-4 h-4" />
              Pre-Approve Visitor
            </AccentButton>
            {!capabilities.isResidentScoped && (
              <PrimaryButton onClick={() => openModal('entry')}>
                <Plus className="w-4 h-4" />
                Log Gate Entry
              </PrimaryButton>
            )}
          </>
        }
      />

      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${INPUT_CLS} pl-9`}
              placeholder="Search visitor name, gate pass, flat, or vehicle..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="h-10 px-3 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
          >
            <option value="ALL">All Categories</option>
            {VISITOR_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <SegmentedControl
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'ALL', label: 'All Visitors', count: roleScoped.length },
            { value: 'Inside', label: 'Inside Now', count: roleScoped.filter((v) => v.status === 'Inside').length },
            { value: 'Expected', label: 'Pre-Approved / Expected', count: roleScoped.filter((v) => v.status === 'Expected').length },
            { value: 'Exited', label: 'Exited', count: roleScoped.filter((v) => v.status === 'Exited').length },
          ]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No visitor records match" description="Try another category or pre-approve an incoming guest." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Gate Pass</th>
                  <th className="py-3 px-4">Visitor & Contact</th>
                  <th className="py-3 px-4">Flat & Category</th>
                  <th className="py-3 px-4">Entry / Exit</th>
                  <th className="py-3 px-4">Resident Approval</th>
                  <th className="py-3 px-4">Gate Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-teal-700 whitespace-nowrap">
                      {v.passCode}
                      <div className="font-sans font-normal text-slate-500">{v.gateName}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#0B1F3A]">{v.visitorName}</div>
                      <div className="text-xs font-mono text-slate-500">
                        {v.phone}{v.vehicleNumber ? ` · ${v.vehicleNumber}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <span className="font-mono font-bold text-[#0B1F3A]">{v.visitingFlat}</span>
                      <span className="mx-1.5 text-slate-400">·</span>
                      <span className="text-slate-700">{v.category}</span>
                      <div className="text-slate-500 mt-0.5">{v.purpose}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      <div>In: {v.entryTime ?? 'Expected'}</div>
                      <div>Out: {v.exitTime ?? '—'}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusText label={v.residentApproval} tone={toneForStatus(v.residentApproval)} showIcon={false} />
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusText label={v.status} tone={toneForStatus(v.status)} />
                      <div className="text-[11px] text-slate-500 mt-0.5">Guard: {v.guardName}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {v.residentApproval === 'Pending' && (
                          <button
                            type="button"
                            onClick={() => updateVisitorStatus(v.id, 'approve')}
                            className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {v.status === 'Expected' && !capabilities.isResidentScoped && (
                          <button
                            type="button"
                            onClick={() => updateVisitorStatus(v.id, 'checkin')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                          >
                            <LogIn className="w-3.5 h-3.5" /> Check In
                          </button>
                        )}
                        {v.status === 'Inside' && !capabilities.isResidentScoped && (
                          <button
                            type="button"
                            onClick={() => updateVisitorStatus(v.id, 'checkout')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1F3A] hover:underline cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" /> Exit
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(modalMode)}
        onClose={() => setModalMode(null)}
        title={modalMode === 'preapprove' ? 'Pre-Approve Incoming Visitor' : 'Log Walk-In Gate Entry'}
        subtitle="Generates a 6-digit demo gate pass code automatically"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Visitor Full Name</FieldLabel>
              <input className={INPUT_CLS} required value={form.visitorName} onChange={(e) => setForm({ ...form, visitorName: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Mobile Number</FieldLabel>
              <input className={INPUT_CLS} required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Visiting Flat</FieldLabel>
              <select
                className={INPUT_CLS}
                disabled={capabilities.isResidentScoped && Boolean(activeUser.flatNumber)}
                value={form.visitingFlat}
                onChange={(e) => setForm({ ...form, visitingFlat: e.target.value })}
              >
                {scopedFlats.map((f) => <option key={f.id} value={f.flatNumber}>{f.flatNumber}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel required>Category</FieldLabel>
              <select className={INPUT_CLS} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as VisitorCategory })}>
                {VISITOR_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel>Vehicle Number (Optional)</FieldLabel>
              <input className={INPUT_CLS} placeholder="MH12 AB 4321" value={form.vehicleNumber} onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Gate</FieldLabel>
              <select className={INPUT_CLS} value={form.gateName} onChange={(e) => setForm({ ...form, gateName: e.target.value })}>
                <option value="Main Gate 1">Main Gate 1</option>
                <option value="Delivery Gate 2">Delivery Gate 2</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Purpose / Notes</FieldLabel>
              <input className={INPUT_CLS} value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="e.g., Family dinner visit, Appliance repair" />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setModalMode(null)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">
              {modalMode === 'preapprove' ? 'Generate Pre-Approval Pass' : 'Check In Visitor'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
