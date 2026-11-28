import React, { useMemo, useState } from 'react';
import { Briefcase, ClipboardList, Plus, Search, Star, Trash2, Edit3 } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { daysUntil, formatDate, formatINR } from '../lib/formatters';
import { ComplaintPriority, Vendor, VendorCategory, WorkOrder } from '../types/models';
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

const VENDOR_CATEGORIES: VendorCategory[] = [
  'Lift Maintenance', 'CCTV AMC', 'Security Agency', 'Pest Control',
  'Housekeeping', 'Electrical', 'Plumbing', 'Fire Safety', 'Civil Maintenance',
];

export function VendorManagementModule() {
  const {
    activeUser,
    capabilities,
    scopedVendors,
    scopedWorkOrders,
    saveVendor,
    deleteVendor,
    addWorkOrder,
    updateWorkOrderStatus,
    requestConfirm,
  } = useSociety();

  const [tab, setTab] = useState<'directory' | 'work-orders' | 'performance'>('directory');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('ALL');

  const [vendorModal, setVendorModal] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const [vForm, setVForm] = useState({
    name: '',
    category: 'Lift Maintenance' as VendorCategory,
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    gstNumber: '',
    contractStartDate: '2026-04-01',
    contractEndDate: '2027-03-31',
    contractValue: 180000,
    status: 'Active' as Vendor['status'],
  });

  const [woModal, setWoModal] = useState(false);
  const [woForm, setWoForm] = useState({
    vendorId: scopedVendors[0]?.id ?? '',
    title: '',
    location: 'Block A',
    priority: 'Medium' as ComplaintPriority,
    scheduledDate: '2026-11-28',
    estimatedCost: 5000,
  });

  const roleVendors = useMemo(() => {
    if (capabilities.isVendorScoped && activeUser.vendorId) {
      return scopedVendors.filter((v) => v.id === activeUser.vendorId);
    }
    return scopedVendors;
  }, [scopedVendors, capabilities.isVendorScoped, activeUser.vendorId]);

  const roleWorkOrders = useMemo(() => {
    if (capabilities.isVendorScoped && activeUser.vendorId) {
      return scopedWorkOrders.filter((w) => w.vendorId === activeUser.vendorId);
    }
    return scopedWorkOrders;
  }, [scopedWorkOrders, capabilities.isVendorScoped, activeUser.vendorId]);

  const filteredVendors = useMemo(() => {
    return roleVendors.filter((v) => {
      if (catFilter !== 'ALL' && v.category !== catFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          v.name.toLowerCase().includes(q) ||
          v.category.toLowerCase().includes(q) ||
          v.contactPerson.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [roleVendors, catFilter, search]);

  const totalAnnualContract = roleVendors.reduce((sum, v) => sum + v.contractValue, 0);

  const openCreateVendor = () => {
    setEditingVendor(null);
    setVForm({
      name: '',
      category: 'Electrical',
      contactPerson: '',
      phone: '+91 98230 ',
      email: '',
      address: '',
      gstNumber: '',
      contractStartDate: '2026-11-26',
      contractEndDate: '2027-11-25',
      contractValue: 150000,
      status: 'Active',
    });
    setVendorModal(true);
  };

  const openEditVendor = (v: Vendor) => {
    setEditingVendor(v);
    setVForm({
      name: v.name,
      category: v.category,
      contactPerson: v.contactPerson,
      phone: v.phone,
      email: v.email,
      address: v.address,
      gstNumber: v.gstNumber,
      contractStartDate: v.contractStartDate,
      contractEndDate: v.contractEndDate,
      contractValue: v.contractValue,
      status: v.status,
    });
    setVendorModal(true);
  };

  const handleSaveVendor = (e: React.FormEvent) => {
    e.preventDefault();
    saveVendor({
      id: editingVendor?.id,
      vendorCode: editingVendor?.vendorCode,
      ...vForm,
      slaRating: editingVendor?.slaRating ?? 4.5,
      tasksCompleted: editingVendor?.tasksCompleted ?? 0,
      tasksTotal: editingVendor?.tasksTotal ?? 0,
    });
    setVendorModal(false);
  };

  const handleCreateWo = (e: React.FormEvent) => {
    e.preventDefault();
    const vendor = scopedVendors.find((v) => v.id === woForm.vendorId) ?? scopedVendors[0];
    if (!vendor) return;
    addWorkOrder({
      vendorId: vendor.id,
      vendorName: vendor.name,
      category: vendor.category,
      title: woForm.title.trim(),
      location: woForm.location.trim(),
      priority: woForm.priority,
      scheduledDate: woForm.scheduledDate,
      estimatedCost: Number(woForm.estimatedCost),
      status: 'Pending',
    });
    setWoModal(false);
    setWoForm({ ...woForm, title: '' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vendor Management"
        subtitle={`${roleVendors.length} Empaneled Service Agencies · Annual Contract Spend ${formatINR(totalAnnualContract)} · ${roleWorkOrders.length} Work Orders`}
        actions={
          capabilities.canManageVendors && (
            <>
              <SecondaryButton onClick={() => setWoModal(true)}>
                <ClipboardList className="w-4 h-4" />
                Issue Work Order
              </SecondaryButton>
              <PrimaryButton onClick={openCreateVendor}>
                <Plus className="w-4 h-4" />
                Add Vendor
              </PrimaryButton>
            </>
          )
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'directory', label: 'Vendor Directory & Contracts', count: roleVendors.length },
            { value: 'work-orders', label: 'Work Orders', count: roleWorkOrders.length },
            { value: 'performance', label: 'SLA Performance' },
          ]}
        />
      </div>

      {tab === 'directory' && (
        <>
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                className={`${INPUT_CLS} pl-9`}
                placeholder="Search vendor name, category, or contact person..."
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
              {VENDOR_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {filteredVendors.length === 0 ? (
            <EmptyState title="No vendors found" description="Adjust your category or search query." />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="py-3 px-4">Vendor</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Contact</th>
                      <th className="py-3 px-4">Contract Window</th>
                      <th className="py-3 px-4 text-right">Annual Value</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredVendors.map((v) => {
                      const days = daysUntil(v.contractEndDate);
                      return (
                        <tr key={v.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-[#0B1F3A]">{v.name}</div>
                            <div className="text-xs text-slate-500 font-mono">{v.vendorCode} · GST {v.gstNumber || 'N/A'}</div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">{v.category}</td>
                          <td className="py-3.5 px-4 text-xs">
                            <div className="font-medium text-slate-800">{v.contactPerson}</div>
                            <div className="font-mono text-slate-500">{v.phone}</div>
                          </td>
                          <td className="py-3.5 px-4 text-xs font-mono tabular-nums">
                            <div className="text-slate-700">{formatDate(v.contractStartDate)} → {formatDate(v.contractEndDate)}</div>
                            {days !== null && days <= 45 && (
                              <div className={days < 0 ? 'text-red-700 font-semibold' : 'text-amber-700 font-medium'}>
                                {days < 0 ? `Expired ${Math.abs(days)}d ago` : `Expires in ${days}d`}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                            {formatINR(v.contractValue)}
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusText label={v.status} tone={toneForStatus(v.status)} />
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {capabilities.canManageVendors && (
                              <div className="inline-flex items-center gap-2">
                                <button type="button" onClick={() => openEditVendor(v)} className="p-1 text-slate-500 hover:text-[#0B1F3A] cursor-pointer" aria-label="Edit vendor">
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    requestConfirm({
                                      title: `Remove ${v.name}?`,
                                      description: 'Removes this vendor from the active demo directory.',
                                      confirmLabel: 'Remove Vendor',
                                      destructive: true,
                                      onConfirm: () => deleteVendor(v.id),
                                    })
                                  }
                                  className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                                  aria-label="Delete vendor"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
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
        </>
      )}

      {tab === 'work-orders' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Work Order</th>
                  <th className="py-3 px-4">Task & Location</th>
                  <th className="py-3 px-4">Vendor</th>
                  <th className="py-3 px-4">Scheduled</th>
                  <th className="py-3 px-4 text-right">Est. Cost</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roleWorkOrders.map((wo) => (
                  <tr key={wo.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#0B1F3A]">
                      {wo.workOrderCode}
                      {wo.linkedComplaintCode && (
                        <div className="text-[11px] text-teal-700 font-normal">Ref: {wo.linkedComplaintCode}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{wo.title}</div>
                      <div className="text-xs text-slate-500">{wo.location} · {wo.priority} Priority</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700">{wo.vendorName}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums">{formatDate(wo.scheduledDate)}</td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold tabular-nums">{formatINR(wo.estimatedCost)}</td>
                    <td className="py-3.5 px-4">
                      <StatusText label={wo.status} tone={toneForStatus(wo.status)} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <select
                        value={wo.status}
                        onChange={(e) => updateWorkOrderStatus(wo.id, e.target.value as WorkOrder['status'])}
                        className="h-8 px-2 text-xs bg-white border border-slate-200 rounded-md cursor-pointer"
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                        <option value="Verified">Verified</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'performance' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roleVendors.map((v) => {
            const pct = v.tasksTotal > 0 ? Math.round((v.tasksCompleted / v.tasksTotal) * 100) : 100;
            return (
              <div key={v.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-teal-700 font-semibold">{v.category}</p>
                      <h3 className="text-sm font-bold text-[#0B1F3A] mt-0.5">{v.name}</h3>
                    </div>
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#0B1F3A] tabular-nums">
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      {v.slaRating.toFixed(1)}
                    </span>
                  </div>
                  <div className="mt-4">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-600">Task Completion Rate</span>
                      <span className="font-mono font-semibold tabular-nums">{v.tasksCompleted}/{v.tasksTotal} ({pct}%)</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-teal-600 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="flex items-center gap-1"><Briefcase className="w-3.5 h-3.5" /> {formatINR(v.contractValue)}/yr</span>
                  <StatusText label={v.status} tone={toneForStatus(v.status)} showIcon={false} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Vendor Modal */}
      <Modal open={vendorModal} onClose={() => setVendorModal(false)} title={editingVendor ? 'Edit Vendor' : 'Add Service Vendor'}>
        <form onSubmit={handleSaveVendor} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <FieldLabel required>Vendor Company Name</FieldLabel>
              <input className={INPUT_CLS} required value={vForm.name} onChange={(e) => setVForm({ ...vForm, name: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Category</FieldLabel>
              <select className={INPUT_CLS} value={vForm.category} onChange={(e) => setVForm({ ...vForm, category: e.target.value as VendorCategory })}>
                {VENDOR_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel required>Status</FieldLabel>
              <select className={INPUT_CLS} value={vForm.status} onChange={(e) => setVForm({ ...vForm, status: e.target.value as Vendor['status'] })}>
                <option value="Active">Active</option>
                <option value="Expiring Soon">Expiring Soon</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div>
              <FieldLabel required>Contact Person</FieldLabel>
              <input className={INPUT_CLS} required value={vForm.contactPerson} onChange={(e) => setVForm({ ...vForm, contactPerson: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Phone</FieldLabel>
              <input className={INPUT_CLS} required value={vForm.phone} onChange={(e) => setVForm({ ...vForm, phone: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Email</FieldLabel>
              <input type="email" className={INPUT_CLS} value={vForm.email} onChange={(e) => setVForm({ ...vForm, email: e.target.value })} />
            </div>
            <div>
              <FieldLabel>GST Number</FieldLabel>
              <input className={INPUT_CLS} value={vForm.gstNumber} onChange={(e) => setVForm({ ...vForm, gstNumber: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Office Address</FieldLabel>
              <input className={INPUT_CLS} value={vForm.address} onChange={(e) => setVForm({ ...vForm, address: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Contract Start</FieldLabel>
              <input type="date" className={INPUT_CLS} value={vForm.contractStartDate} onChange={(e) => setVForm({ ...vForm, contractStartDate: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Contract End</FieldLabel>
              <input type="date" className={INPUT_CLS} value={vForm.contractEndDate} onChange={(e) => setVForm({ ...vForm, contractEndDate: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Annual Contract Value (INR)</FieldLabel>
              <input type="number" className={INPUT_CLS} value={vForm.contractValue} onChange={(e) => setVForm({ ...vForm, contractValue: Number(e.target.value) })} />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setVendorModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">{editingVendor ? 'Save Vendor' : 'Add Vendor'}</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Issue Work Order Modal */}
      <Modal open={woModal} onClose={() => setWoModal(false)} title="Issue New Vendor Work Order">
        <form onSubmit={handleCreateWo} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <FieldLabel required>Vendor</FieldLabel>
              <select className={INPUT_CLS} value={woForm.vendorId} onChange={(e) => setWoForm({ ...woForm, vendorId: e.target.value })}>
                {scopedVendors.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.category})</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>Work Order Title</FieldLabel>
              <input className={INPUT_CLS} required value={woForm.title} onChange={(e) => setWoForm({ ...woForm, title: e.target.value })} placeholder="e.g., Replace pressure gauge on Pump Set 2" />
            </div>
            <div>
              <FieldLabel required>Location / Block</FieldLabel>
              <input className={INPUT_CLS} required value={woForm.location} onChange={(e) => setWoForm({ ...woForm, location: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Priority</FieldLabel>
              <select className={INPUT_CLS} value={woForm.priority} onChange={(e) => setWoForm({ ...woForm, priority: e.target.value as ComplaintPriority })}>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
            <div>
              <FieldLabel>Scheduled Date</FieldLabel>
              <input type="date" className={INPUT_CLS} value={woForm.scheduledDate} onChange={(e) => setWoForm({ ...woForm, scheduledDate: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Estimated Cost (INR)</FieldLabel>
              <input type="number" className={INPUT_CLS} value={woForm.estimatedCost} onChange={(e) => setWoForm({ ...woForm, estimatedCost: Number(e.target.value) })} />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setWoModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Issue Work Order</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
