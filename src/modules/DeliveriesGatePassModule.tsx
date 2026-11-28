import React, { useMemo, useState } from 'react';
import {
  Baby,
  CheckCircle2,
  Copy,
  Package,
  Plus,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { GatePassKind } from '../types/models';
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

const PASS_TYPES: GatePassKind[] = [
  'Leave at Gate',
  'Parcel Desk',
  'Material Gate Pass',
  'Child Exit Approval',
];

const DELIVERY_PARTNERS = ['Amazon', 'Flipkart', 'Swiggy', 'Zomato', 'Blinkit', 'Zepto', 'BigBasket', 'BlueDart / Courier'];

export function DeliveriesGatePassModule() {
  const {
    activeUser,
    capabilities,
    scopedParcelsAndPasses,
    scopedFlats,
    addParcelOrPass,
    updateParcelOrPassStatus,
    notify,
  } = useSociety();

  const [typeFilter, setTypeFilter] = useState<'ALL' | GatePassKind>('ALL');
  const [search, setSearch] = useState('');
  const [modalType, setModalType] = useState<GatePassKind | null>(null);

  const [form, setForm] = useState({
    flatNumber: activeUser.flatNumber ?? scopedFlats[0]?.flatNumber ?? 'A-101',
    partnerOrPerson: 'Amazon',
    itemSummary: '',
    gateName: 'Main Gate 1',
    rackSlot: 'Shelf A-01',
    validDate: new Date().toISOString().slice(0, 10),
  });

  const roleScoped = useMemo(() => {
    if (capabilities.isResidentScoped && activeUser.flatNumber) {
      return scopedParcelsAndPasses.filter((p) => p.flatNumber === activeUser.flatNumber);
    }
    return scopedParcelsAndPasses;
  }, [scopedParcelsAndPasses, capabilities.isResidentScoped, activeUser.flatNumber]);

  const filtered = useMemo(() => {
    return roleScoped.filter((item) => {
      if (typeFilter !== 'ALL' && item.passType !== typeFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.passCode.toLowerCase().includes(q) ||
          item.flatNumber.toLowerCase().includes(q) ||
          item.partnerOrPerson.toLowerCase().includes(q) ||
          item.itemSummary.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [roleScoped, typeFilter, search]);

  const openModal = (kind: GatePassKind) => {
    setForm({
      flatNumber: activeUser.flatNumber ?? scopedFlats[0]?.flatNumber ?? 'A-101',
      partnerOrPerson: kind === 'Leave at Gate' || kind === 'Parcel Desk' ? 'Amazon' : '',
      itemSummary: '',
      gateName: 'Main Gate 1',
      rackSlot: kind === 'Parcel Desk' ? 'Shelf A-01' : '',
      validDate: new Date().toISOString().slice(0, 10),
    });
    setModalType(kind);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalType) return;

    const initialStatus =
      modalType === 'Parcel Desk'
        ? 'At Gate'
        : modalType === 'Child Exit Approval'
          ? 'Pending Parent Approval'
          : 'Pre-Approved';

    addParcelOrPass({
      passType: modalType,
      flatNumber: form.flatNumber.trim().toUpperCase() || 'A-101',
      residentName: activeUser.name,
      partnerOrPerson: form.partnerOrPerson.trim() || 'Courier Partner',
      itemSummary: form.itemSummary.trim() || `${modalType} entry`,
      gateName: form.gateName,
      rackSlot: modalType === 'Parcel Desk' ? form.rackSlot.trim() : undefined,
      validDate: form.validDate,
      status: initialStatus,
      handledBy: activeUser.name,
    });

    setModalType(null);
  };

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    notify('info', 'Pass Code Copied', `Share ${code} at the gate desk.`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Parcels, Deliveries & Gate Passes"
        subtitle="Leave-at-Gate Pre-Approvals · Parcel Desk OTP Pickup · Material Move-In/Out Passes · Child Security Exit"
        actions={
          <>
            <AccentButton onClick={() => openModal('Leave at Gate')}>
              <Package className="w-4 h-4" /> Leave at Gate
            </AccentButton>
            <PrimaryButton onClick={() => openModal('Material Gate Pass')}>
              <Plus className="w-4 h-4" /> New Gate Pass
            </PrimaryButton>
          </>
        }
      />

      {/* Quick Action Cards (MyGate-Style Smart Gate Shortcuts) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => openModal('Leave at Gate')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 rounded-2xl p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-[#0A192F] dark:text-white">Leave at Gate</span>
            <Package className="w-4 h-4 text-teal-600" />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Pre-approve Amazon, Swiggy, Blinkit & Zepto drops at security desk.
          </p>
        </button>

        <button
          type="button"
          onClick={() => openModal('Parcel Desk')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 rounded-2xl p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-[#0A192F] dark:text-white">Log Parcel at Gate</span>
            <Package className="w-4 h-4 text-amber-600" />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Assign shelf slot & generate 4-digit OTP for resident pickup.
          </p>
        </button>

        <button
          type="button"
          onClick={() => openModal('Material Gate Pass')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 rounded-2xl p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-[#0A192F] dark:text-white">Material / Shifting Pass</span>
            <Truck className="w-4 h-4 text-navy-700 dark:text-teal-400" />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Authorize furniture, appliances, or move-in/move-out items.
          </p>
        </button>

        <button
          type="button"
          onClick={() => openModal('Child Exit Approval')}
          className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-orange-500 rounded-2xl p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-[#0A192F] dark:text-white">Child Exit Security</span>
            <Baby className="w-4 h-4 text-orange-600" />
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Require instant parent confirmation before child leaves gate.
          </p>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            className={`${INPUT_CLS} pl-9`}
            placeholder="Search OTP pass code, flat, courier partner, or item..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <SegmentedControl
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { value: 'ALL', label: 'All Passes', count: roleScoped.length },
            ...PASS_TYPES.map((t) => ({
              value: t,
              label: t,
              count: roleScoped.filter((p) => p.passType === t).length,
            })),
          ]}
        />
      </div>

      {/* Records Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No parcels or gate passes logged"
          description="Create a Leave-at-Gate delivery instruction, log a parcel at the security desk, issue a material gate pass, or request child exit approval."
          action={
            <AccentButton onClick={() => openModal('Leave at Gate')}>
              <Package className="w-4 h-4" /> Create First Delivery / Gate Pass
            </AccentButton>
          }
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-4">OTP / Pass Code</th>
                  <th className="py-3 px-4">Pass Type</th>
                  <th className="py-3 px-4">Flat & Partner / Person</th>
                  <th className="py-3 px-4">Details & Gate</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => copyCode(item.passCode)}
                        className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                      >
                        <span>{item.passCode}</span>
                        <Copy className="w-3 h-3" />
                      </button>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.validDate}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-[#0A192F] dark:text-white whitespace-nowrap">
                      {item.passType}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <span className="font-mono font-bold text-[#0A192F] dark:text-white">{item.flatNumber}</span>
                      <span className="mx-1.5 text-slate-400">·</span>
                      <span className="text-slate-700 dark:text-slate-200 font-medium">{item.partnerOrPerson}</span>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5">{item.residentName}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                      <div>{item.itemSummary}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.gateName}{item.rackSlot ? ` · ${item.rackSlot}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusText label={item.status} tone={toneForStatus(item.status)} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {(item.status === 'Pending Parent Approval' || item.status === 'Pre-Approved') && (
                          <button
                            type="button"
                            onClick={() => updateParcelOrPassStatus(item.id, 'Approved')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </button>
                        )}
                        {(item.status === 'At Gate' || item.status === 'Approved') && (
                          <button
                            type="button"
                            onClick={() => updateParcelOrPassStatus(item.id, 'Collected')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Mark Collected
                          </button>
                        )}
                        {item.status !== 'Collected' && item.status !== 'Completed' && item.status !== 'Rejected' && (
                          <button
                            type="button"
                            onClick={() => updateParcelOrPassStatus(item.id, 'Rejected')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Deny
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

      {/* Creation Modal */}
      <Modal
        open={Boolean(modalType)}
        onClose={() => setModalType(null)}
        title={modalType ? `New ${modalType}` : 'New Pass'}
        subtitle="Generates an instant verifiable OTP / Gate Pass code stored in Cloud Firestore"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Flat Number</FieldLabel>
              {scopedFlats.length > 0 ? (
                <select
                  className={INPUT_CLS}
                  value={form.flatNumber}
                  onChange={(e) => setForm({ ...form, flatNumber: e.target.value })}
                >
                  {scopedFlats.map((f) => (
                    <option key={f.id} value={f.flatNumber}>{f.flatNumber}</option>
                  ))}
                </select>
              ) : (
                <input
                  className={INPUT_CLS}
                  required
                  value={form.flatNumber}
                  onChange={(e) => setForm({ ...form, flatNumber: e.target.value })}
                  placeholder="A-101"
                />
              )}
            </div>

            <div>
              <FieldLabel required>
                {modalType === 'Child Exit Approval'
                  ? 'Child Name'
                  : modalType === 'Material Gate Pass'
                    ? 'Carrier / Mover Name'
                    : 'Delivery Partner'}
              </FieldLabel>
              {modalType === 'Leave at Gate' || modalType === 'Parcel Desk' ? (
                <select
                  className={INPUT_CLS}
                  value={form.partnerOrPerson}
                  onChange={(e) => setForm({ ...form, partnerOrPerson: e.target.value })}
                >
                  {DELIVERY_PARTNERS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              ) : (
                <input
                  className={INPUT_CLS}
                  required
                  value={form.partnerOrPerson}
                  onChange={(e) => setForm({ ...form, partnerOrPerson: e.target.value })}
                  placeholder={modalType === 'Child Exit Approval' ? 'e.g., Aarav Sharma' : 'e.g., Porter / UrbanClap'}
                />
              )}
            </div>

            <div>
              <FieldLabel required>Gate Location</FieldLabel>
              <select
                className={INPUT_CLS}
                value={form.gateName}
                onChange={(e) => setForm({ ...form, gateName: e.target.value })}
              >
                <option value="Main Gate 1">Main Gate 1</option>
                <option value="Delivery Gate 2">Delivery Gate 2</option>
                <option value="Clubhouse Gate">Clubhouse Gate</option>
              </select>
            </div>

            <div>
              <FieldLabel required>Valid Date</FieldLabel>
              <input
                type="date"
                className={INPUT_CLS}
                required
                value={form.validDate}
                onChange={(e) => setForm({ ...form, validDate: e.target.value })}
              />
            </div>

            {modalType === 'Parcel Desk' && (
              <div>
                <FieldLabel>Guard Shelf / Rack Slot</FieldLabel>
                <input
                  className={INPUT_CLS}
                  value={form.rackSlot}
                  onChange={(e) => setForm({ ...form, rackSlot: e.target.value })}
                  placeholder="Shelf A-04"
                />
              </div>
            )}

            <div className={modalType === 'Parcel Desk' ? '' : 'sm:col-span-2'}>
              <FieldLabel required>Item / Instruction Summary</FieldLabel>
              <input
                className={INPUT_CLS}
                required
                value={form.itemSummary}
                onChange={(e) => setForm({ ...form, itemSummary: e.target.value })}
                placeholder={
                  modalType === 'Child Exit Approval'
                    ? 'Going to tuition class with grandmother'
                    : modalType === 'Material Gate Pass'
                      ? '2 cartons & washing machine moving out'
                      : 'Prepaid parcel — please hold at Main Gate desk'
                }
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setModalType(null)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Generate OTP & Save Pass</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
