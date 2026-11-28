import React, { useMemo, useState } from 'react';
import { Car, Download, Lock, Plus, Search, Trash2, Edit3 } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { exportToCsv, formatDate, maskEmail, maskPhone } from '../lib/formatters';
import { Resident } from '../types/models';
import {
  EmptyState,
  FieldLabel,
  INPUT_CLS,
  Modal,
  PageHeader,
  Pagination,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
  StatusText,
  toneForStatus,
} from '../components/ui/Primitives';

export function ResidentDirectoryModule() {
  const {
    activeUser,
    capabilities,
    scopedResidents,
    scopedFlats,
    scopedBlocks,
    saveResident,
    deleteResident,
    requestConfirm,
    notify,
  } = useSociety();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Owner' | 'Tenant'>('ALL');
  const [blockFilter, setBlockFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'flat' | 'name' | 'date'>('flat');
  const [page, setPage] = useState(1);

  const [selectedResident, setSelectedResident] = useState<Resident | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    flatNumber: scopedFlats[0]?.flatNumber ?? 'A-101',
    name: '',
    status: 'Owner' as 'Owner' | 'Tenant',
    phone: '',
    email: '',
    familyMembers: 3,
    emergencyContactName: '',
    emergencyContactPhone: '',
    vehicleReg: '',
    vehicleModel: '',
    occupancyStartDate: '2026-11-01',
  });

  const canSeePiiFor = (res: Resident) =>
    capabilities.canViewResidentPII || (activeUser.flatNumber && activeUser.flatNumber === res.flatNumber);

  const filtered = useMemo(() => {
    const list = scopedResidents.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (blockFilter !== 'ALL' && r.blockCode !== blockFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchPublic =
          r.name.toLowerCase().includes(q) ||
          r.flatNumber.toLowerCase().includes(q) ||
          r.vehicles.some((v) => v.registrationNumber.toLowerCase().includes(q));
        const matchPii =
          canSeePiiFor(r) &&
          (r.phone.toLowerCase().includes(q) || r.email.toLowerCase().includes(q));
        return matchPublic || matchPii;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'date') return b.occupancyStartDate.localeCompare(a.occupancyStartDate);
      return a.flatNumber.localeCompare(b.flatNumber);
    });
  }, [scopedResidents, statusFilter, blockFilter, search, sortBy, activeUser.flatNumber, capabilities.canViewResidentPII]);

  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      flatNumber: scopedFlats[0]?.flatNumber ?? 'A-101',
      name: '',
      status: 'Owner',
      phone: '+91 9820',
      email: '',
      familyMembers: 2,
      emergencyContactName: '',
      emergencyContactPhone: '',
      vehicleReg: '',
      vehicleModel: '',
      occupancyStartDate: '2026-11-26',
    });
    setModalOpen(true);
  };

  const openEdit = (r: Resident) => {
    setEditingId(r.id);
    setForm({
      flatNumber: r.flatNumber,
      name: r.name,
      status: r.status,
      phone: r.phone,
      email: r.email,
      familyMembers: r.familyMembers,
      emergencyContactName: r.emergencyContactName,
      emergencyContactPhone: r.emergencyContactPhone,
      vehicleReg: r.vehicles[0]?.registrationNumber ?? '',
      vehicleModel: r.vehicles[0]?.model ?? '',
      occupancyStartDate: r.occupancyStartDate,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const matchedFlat = scopedFlats.find((f) => f.flatNumber === form.flatNumber);
    saveResident({
      id: editingId ?? undefined,
      flatId: matchedFlat?.id ?? 'flat-custom',
      flatNumber: form.flatNumber,
      blockCode: matchedFlat?.blockCode ?? form.flatNumber.split('-')[0],
      name: form.name.trim(),
      status: form.status,
      phone: form.phone.trim(),
      email: form.email.trim(),
      familyMembers: Number(form.familyMembers),
      familyNames: [form.name.trim()],
      emergencyContactName: form.emergencyContactName.trim() || 'Not specified',
      emergencyContactPhone: form.emergencyContactPhone.trim() || '—',
      vehicles: form.vehicleReg.trim()
        ? [
            {
              type: '4-Wheeler',
              registrationNumber: form.vehicleReg.toUpperCase().trim(),
              model: form.vehicleModel.trim() || 'Sedan / SUV',
              parkingSlot: matchedFlat?.parkingSlot ?? 'Assigned Bay',
            },
          ]
        : [],
      occupancyStartDate: form.occupancyStartDate,
      isActive: true,
    });
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    exportToCsv(
      'housingpilot_residents.csv',
      ['Flat', 'Name', 'Status', 'Phone', 'Email', 'Family Members', 'Vehicles', 'Start Date'],
      filtered.map((r) => [
        r.flatNumber,
        r.name,
        r.status,
        canSeePiiFor(r) ? r.phone : 'Restricted',
        canSeePiiFor(r) ? r.email : 'Restricted',
        r.familyMembers,
        r.vehicles.map((v) => v.registrationNumber).join('; '),
        r.occupancyStartDate,
      ])
    );
    notify('success', 'Resident directory exported', `${filtered.length} rows saved as CSV.`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resident Directory"
        subtitle={`${scopedResidents.length} Active Residents across ${scopedBlocks.length} blocks · Privacy-controlled directory`}
        actions={
          <>
            <SecondaryButton onClick={handleExportCsv}>
              <Download className="w-4 h-4" />
              Export CSV
            </SecondaryButton>
            {capabilities.canManageResidents && (
              <PrimaryButton onClick={openCreate}>
                <Plus className="w-4 h-4" />
                Add Resident
              </PrimaryButton>
            )}
          </>
        }
      />

      {/* Privacy Notice for Non-Admin Roles */}
      {!capabilities.canViewResidentPII && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-start gap-3 text-xs text-slate-700">
          <Lock className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-[#0B1F3A]">Resident Privacy Controls Active (Simulated RBAC): </span>
            As <strong>{activeUser.role}</strong>, personal phone numbers, email addresses, and emergency contacts of other flats are masked. Only your own unit{activeUser.flatNumber ? ` (${activeUser.flatNumber})` : ''} and authorized society officers can view full contact details.
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search resident name, flat number, or vehicle registration..."
            className={`${INPUT_CLS} pl-9`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedControl
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'All', count: scopedResidents.length },
              { value: 'Owner', label: 'Owners', count: scopedResidents.filter((r) => r.status === 'Owner').length },
              { value: 'Tenant', label: 'Tenants', count: scopedResidents.filter((r) => r.status === 'Tenant').length },
            ]}
          />
          <select
            className="h-9 px-3 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700"
            value={blockFilter}
            onChange={(e) => {
              setBlockFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Blocks</option>
            {scopedBlocks.map((b) => (
              <option key={b.id} value={b.code}>
                Block {b.code}
              </option>
            ))}
          </select>
          <select
            className="h-9 px-3 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'flat' | 'name' | 'date')}
          >
            <option value="flat">Sort: Flat No.</option>
            <option value="name">Sort: Name</option>
            <option value="date">Sort: Move-In Date</option>
          </select>
        </div>
      </div>

      {/* Directory Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No residents found"
          description="Adjust your block, status, or search filter to locate resident records."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Flat</th>
                  <th className="py-3 px-4">Resident</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4 text-right">Family</th>
                  <th className="py-3 px-4">Vehicles</th>
                  <th className="py-3 px-4">Since</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginated.map((r) => {
                  const showPii = canSeePiiFor(r);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-bold text-[#0B1F3A]">{r.flatNumber}</td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setSelectedResident(r)}
                          className="font-semibold text-slate-900 hover:text-teal-700 text-left cursor-pointer"
                        >
                          {r.name}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <StatusText label={r.status} tone={toneForStatus(r.status === 'Owner' ? 'Active' : 'Tenant Occupied')} showIcon={false} />
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-mono text-slate-800">{showPii ? r.phone : maskPhone(r.phone)}</div>
                        <div className="text-slate-500">{showPii ? r.email : maskEmail(r.email)}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">{r.familyMembers}</td>
                      <td className="py-3 px-4 text-xs font-mono text-slate-600">
                        {r.vehicles.length > 0 ? r.vehicles[0].registrationNumber : 'None'}
                        {r.vehicles.length > 1 && ` +${r.vehicles.length - 1}`}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600">
                        {formatDate(r.occupancyStartDate)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedResident(r)}
                            className="text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                          >
                            View
                          </button>
                          {capabilities.canManageResidents && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(r)}
                                className="p-1 text-slate-500 hover:text-[#0B1F3A] cursor-pointer"
                                aria-label="Edit resident"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  requestConfirm({
                                    title: `Remove ${r.name}?`,
                                    description: `This removes ${r.name} from Flat ${r.flatNumber} in the demo directory.`,
                                    confirmLabel: 'Remove Resident',
                                    destructive: true,
                                    onConfirm: () => deleteResident(r.id),
                                  })
                                }
                                className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                                aria-label="Delete resident"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Resident Detail Modal */}
      <Modal
        open={Boolean(selectedResident)}
        onClose={() => setSelectedResident(null)}
        title={selectedResident ? `${selectedResident.name} — Flat ${selectedResident.flatNumber}` : ''}
        subtitle={selectedResident ? `${selectedResident.status} · Occupancy since ${formatDate(selectedResident.occupancyStartDate)}` : ''}
      >
        {selectedResident && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <p className="text-xs text-slate-500">Contact Information</p>
                {canSeePiiFor(selectedResident) ? (
                  <div className="mt-1.5 space-y-1">
                    <p className="font-mono font-semibold text-slate-900">{selectedResident.phone}</p>
                    <p className="text-slate-700">{selectedResident.email}</p>
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs text-amber-700">Restricted to Admin, Committee & Facility Manager</p>
                )}
              </div>
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <p className="text-xs text-slate-500">Emergency Contact</p>
                {canSeePiiFor(selectedResident) ? (
                  <div className="mt-1.5 space-y-1">
                    <p className="font-semibold text-slate-900">{selectedResident.emergencyContactName}</p>
                    <p className="font-mono text-slate-700">{selectedResident.emergencyContactPhone}</p>
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs text-amber-700">Masked for privacy protection</p>
                )}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2">
                Household Members ({selectedResident.familyMembers})
              </h4>
              <p className="text-slate-800">{selectedResident.familyNames.join(', ')}</p>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2 flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5 text-teal-600" /> Registered Vehicles ({selectedResident.vehicles.length})
              </h4>
              {selectedResident.vehicles.length === 0 ? (
                <p className="text-xs text-slate-500">No vehicles registered for this flat.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {selectedResident.vehicles.map((v, i) => (
                    <div key={i} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-mono font-bold text-[#0B1F3A]">{v.registrationNumber}</span>
                        <span className="mx-2 text-slate-400">·</span>
                        <span className="text-slate-700">{v.model} ({v.type})</span>
                      </div>
                      <span className="font-mono text-slate-500">Slot {v.parkingSlot}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Resident Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Resident Profile' : 'Register New Resident'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Flat Number</FieldLabel>
              <select
                className={INPUT_CLS}
                value={form.flatNumber}
                onChange={(e) => setForm({ ...form, flatNumber: e.target.value })}
              >
                {scopedFlats.map((f) => (
                  <option key={f.id} value={f.flatNumber}>
                    {f.flatNumber} ({f.configuration})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel required>Resident Status</FieldLabel>
              <select
                className={INPUT_CLS}
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as 'Owner' | 'Tenant' })}
              >
                <option value="Owner">Owner</option>
                <option value="Tenant">Tenant</option>
              </select>
            </div>
            <div>
              <FieldLabel required>Full Name</FieldLabel>
              <input className={INPUT_CLS} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Mobile Number</FieldLabel>
              <input className={INPUT_CLS} required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Email</FieldLabel>
              <input type="email" className={INPUT_CLS} required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Family Members</FieldLabel>
              <input type="number" min={1} max={15} className={INPUT_CLS} value={form.familyMembers} onChange={(e) => setForm({ ...form, familyMembers: Number(e.target.value) })} />
            </div>
            <div>
              <FieldLabel>Emergency Contact Name</FieldLabel>
              <input className={INPUT_CLS} value={form.emergencyContactName} onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Emergency Contact Phone</FieldLabel>
              <input className={INPUT_CLS} value={form.emergencyContactPhone} onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Primary Vehicle Registration</FieldLabel>
              <input className={INPUT_CLS} placeholder="MH12 AB 1234" value={form.vehicleReg} onChange={(e) => setForm({ ...form, vehicleReg: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Occupancy Start Date</FieldLabel>
              <input type="date" className={INPUT_CLS} value={form.occupancyStartDate} onChange={(e) => setForm({ ...form, occupancyStartDate: e.target.value })} />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">{editingId ? 'Save Changes' : 'Add Resident'}</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
