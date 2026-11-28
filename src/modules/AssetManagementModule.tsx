import React, { useMemo, useState } from 'react';
import { FileText, Plus, Search, Trash2, Wrench } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { formatDate, formatINR } from '../lib/formatters';
import { Asset, AssetCategory, AssetStatus } from '../types/models';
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

const ASSET_CATEGORIES: AssetCategory[] = [
  'Lift', 'CCTV Camera', 'NVR', 'Generator', 'Water Pump',
  'Fire Extinguisher', 'Fire Alarm', 'Electrical Panel', 'STP', 'Water Treatment Plant',
];

const ASSET_STATUSES: AssetStatus[] = [
  'Operational', 'Under Maintenance', 'Needs Inspection', 'Out of Service',
];

export function AssetManagementModule() {
  const {
    capabilities,
    scopedAssets,
    scopedVendors,
    saveAsset,
    deleteAsset,
    addAssetMaintenanceLog,
    requestConfirm,
  } = useSociety();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);

  const [detailAssetId, setDetailAssetId] = useState<string | null>(null);
  const [logSummary, setLogSummary] = useState('');
  const [logType, setLogType] = useState<'Preventive' | 'Breakdown' | 'Inspection'>('Preventive');
  const [logCost, setLogCost] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Asset | null>(null);
  const [form, setForm] = useState({
    name: '',
    category: 'Lift' as AssetCategory,
    blockCode: 'Common',
    location: '',
    manufacturer: '',
    model: '',
    serialNumber: '',
    installationDate: '2024-01-10',
    warrantyExpiry: '2027-01-10',
    amcVendorId: '',
    amcExpiry: '2027-03-31',
    status: 'Operational' as AssetStatus,
  });

  const filtered = useMemo(() => {
    return scopedAssets.filter((a) => {
      if (categoryFilter !== 'ALL' && a.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          a.assetCode.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.serialNumber.toLowerCase().includes(q) ||
          a.location.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [scopedAssets, categoryFilter, statusFilter, search]);

  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const activeAsset = useMemo(
    () => scopedAssets.find((a) => a.id === detailAssetId) ?? null,
    [scopedAssets, detailAssetId]
  );

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      category: 'Water Pump',
      blockCode: 'Common',
      location: '',
      manufacturer: '',
      model: '',
      serialNumber: '',
      installationDate: '2026-01-15',
      warrantyExpiry: '2029-01-15',
      amcVendorId: scopedVendors[0]?.id ?? '',
      amcExpiry: '2027-03-31',
      status: 'Operational',
    });
    setModalOpen(true);
  };

  const openEdit = (a: Asset) => {
    setEditing(a);
    setForm({
      name: a.name,
      category: a.category,
      blockCode: a.blockCode,
      location: a.location,
      manufacturer: a.manufacturer,
      model: a.model,
      serialNumber: a.serialNumber,
      installationDate: a.installationDate,
      warrantyExpiry: a.warrantyExpiry,
      amcVendorId: a.amcVendorId ?? '',
      amcExpiry: a.amcExpiry ?? '',
      status: a.status,
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const v = scopedVendors.find((x) => x.id === form.amcVendorId);
    saveAsset({
      id: editing?.id,
      assetCode: editing?.assetCode,
      ...form,
      amcVendorId: v?.id,
      amcVendorName: v?.name,
    });
    setModalOpen(false);
  };

  const handleAddLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAsset || !logSummary.trim()) return;
    addAssetMaintenanceLog(activeAsset.id, {
      type: logType,
      performedBy: activeAsset.amcVendorName ?? 'Facility Team',
      summary: logSummary.trim(),
      cost: Number(logCost),
    });
    setLogSummary('');
    setLogCost(0);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Asset Register & Equipment"
        subtitle={`${scopedAssets.length} Society Infrastructure Assets across ${ASSET_CATEGORIES.length} engineering categories`}
        actions={
          capabilities.canManageAssetsAndAmc && (
            <PrimaryButton onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Register Asset
            </PrimaryButton>
          )
        }
      />

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${INPUT_CLS} pl-9`}
              placeholder="Search asset ID, name, serial number, or location..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            className="h-10 px-3 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Asset Categories</option>
            {ASSET_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <SegmentedControl
          value={statusFilter}
          onChange={(v) => {
            setStatusFilter(v);
            setPage(1);
          }}
          options={[
            { value: 'ALL', label: 'All Statuses', count: scopedAssets.length },
            ...ASSET_STATUSES.map((s) => ({
              value: s,
              label: s,
              count: scopedAssets.filter((a) => a.status === s).length,
            })),
          ]}
        />
      </div>

      {/* Assets Table */}
      {filtered.length === 0 ? (
        <EmptyState title="No assets matched" description="Clear filters or register a new society infrastructure asset." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Asset ID</th>
                  <th className="py-3 px-4">Asset Name & Model</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Block & Location</th>
                  <th className="py-3 px-4">AMC Vendor & Expiry</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginated.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0B1F3A] whitespace-nowrap">
                      {a.assetCode}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => setDetailAssetId(a.id)}
                        className="font-semibold text-slate-900 hover:text-teal-700 text-left cursor-pointer"
                      >
                        {a.name}
                      </button>
                      <div className="text-xs text-slate-500">
                        {a.manufacturer} · {a.model} · <span className="font-mono">{a.serialNumber}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">{a.category}</td>
                    <td className="py-3 px-4 text-xs">
                      <span className="font-semibold text-slate-800">{a.blockCode}</span>
                      <div className="text-slate-500">{a.location}</div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="text-slate-800 truncate max-w-[180px]">{a.amcVendorName ?? 'No AMC'}</div>
                      <div className="font-mono text-slate-500 tabular-nums">
                        {a.amcExpiry ? `Exp ${formatDate(a.amcExpiry)}` : '—'}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <StatusText label={a.status} tone={toneForStatus(a.status)} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setDetailAssetId(a.id)}
                          className="text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                        >
                          Details
                        </button>
                        {capabilities.canManageAssetsAndAmc && (
                          <>
                            <button type="button" onClick={() => openEdit(a)} className="text-xs text-slate-600 hover:text-[#0B1F3A] cursor-pointer">
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                requestConfirm({
                                  title: `Delete ${a.assetCode}?`,
                                  description: `Remove ${a.name} from the asset register?`,
                                  confirmLabel: 'Delete Asset',
                                  destructive: true,
                                  onConfirm: () => deleteAsset(a.id),
                                })
                              }
                              className="text-slate-400 hover:text-red-600 cursor-pointer"
                              aria-label="Delete asset"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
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

      {/* Asset Details, Documents & Maintenance History Modal */}
      <Modal
        open={Boolean(activeAsset)}
        onClose={() => setDetailAssetId(null)}
        title={activeAsset ? `${activeAsset.assetCode} — ${activeAsset.name}` : ''}
        subtitle={activeAsset ? `${activeAsset.category} · ${activeAsset.manufacturer} ${activeAsset.model}` : ''}
        maxWidth="max-w-3xl"
      >
        {activeAsset && (
          <div className="space-y-6 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs">
              <div>
                <p className="text-slate-500">Serial Number</p>
                <p className="font-mono font-semibold text-[#0B1F3A] mt-0.5">{activeAsset.serialNumber}</p>
              </div>
              <div>
                <p className="text-slate-500">Installed</p>
                <p className="font-mono font-semibold text-slate-800 mt-0.5">{formatDate(activeAsset.installationDate)}</p>
              </div>
              <div>
                <p className="text-slate-500">Warranty Expiry</p>
                <p className="font-mono font-semibold text-slate-800 mt-0.5">{formatDate(activeAsset.warrantyExpiry)}</p>
              </div>
              <div>
                <p className="text-slate-500">AMC Expiry</p>
                <p className="font-mono font-semibold text-teal-700 mt-0.5">{formatDate(activeAsset.amcExpiry)}</p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold text-[#0B1F3A] flex items-center gap-1.5 mb-2">
                <FileText className="w-3.5 h-3.5 text-teal-600" /> Technical Documents & Certificates
              </h4>
              <div className="flex flex-wrap gap-3 text-xs">
                {activeAsset.documents.map((doc) => (
                  <span key={doc} className="text-teal-700 underline underline-offset-2">{doc}</span>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold text-[#0B1F3A] flex items-center gap-1.5 mb-2.5">
                <Wrench className="w-3.5 h-3.5 text-teal-600" /> Maintenance History ({activeAsset.maintenanceHistory.length})
              </h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {activeAsset.maintenanceHistory.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500">No service records logged yet.</p>
                ) : (
                  activeAsset.maintenanceHistory.map((m) => (
                    <div key={m.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-semibold text-[#0B1F3A]">{m.type}</span>
                        <span className="mx-1.5 text-slate-400">·</span>
                        <span className="text-slate-700">{m.performedBy}</span>
                        <p className="text-slate-600 mt-0.5">{m.summary}</p>
                      </div>
                      <div className="font-mono tabular-nums text-right shrink-0">
                        <div className="text-slate-600">{formatDate(m.date)}</div>
                        <div className="font-semibold text-slate-900">{m.cost > 0 ? formatINR(m.cost) : 'Covered in AMC'}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {capabilities.canManageAssetsAndAmc && (
                <form onSubmit={handleAddLog} className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                  <p className="text-xs font-semibold text-[#0B1F3A]">Log Maintenance Entry</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <select className={INPUT_CLS} value={logType} onChange={(e) => setLogType(e.target.value as 'Preventive' | 'Breakdown' | 'Inspection')}>
                      <option value="Preventive">Preventive</option>
                      <option value="Breakdown">Breakdown</option>
                      <option value="Inspection">Inspection</option>
                    </select>
                    <input type="number" min={0} className={INPUT_CLS} placeholder="Cost INR (0 if AMC)" value={logCost} onChange={(e) => setLogCost(Number(e.target.value))} />
                    <PrimaryButton type="submit">Log Service</PrimaryButton>
                  </div>
                  <input
                    className={INPUT_CLS}
                    placeholder="Service summary, readings, or parts replaced..."
                    value={logSummary}
                    onChange={(e) => setLogSummary(e.target.value)}
                  />
                </form>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Register / Edit Asset Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.assetCode}` : 'Register Infrastructure Asset'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <FieldLabel required>Asset Name</FieldLabel>
              <input className={INPUT_CLS} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Category</FieldLabel>
              <select className={INPUT_CLS} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as AssetCategory })}>
                {ASSET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel required>Status</FieldLabel>
              <select className={INPUT_CLS} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AssetStatus })}>
                {ASSET_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel>Block / Zone</FieldLabel>
              <input className={INPUT_CLS} value={form.blockCode} onChange={(e) => setForm({ ...form, blockCode: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Exact Location</FieldLabel>
              <input className={INPUT_CLS} required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Manufacturer</FieldLabel>
              <input className={INPUT_CLS} value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Model</FieldLabel>
              <input className={INPUT_CLS} value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Serial Number</FieldLabel>
              <input className={INPUT_CLS} value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Installation Date</FieldLabel>
              <input type="date" className={INPUT_CLS} value={form.installationDate} onChange={(e) => setForm({ ...form, installationDate: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Warranty Expiry</FieldLabel>
              <input type="date" className={INPUT_CLS} value={form.warrantyExpiry} onChange={(e) => setForm({ ...form, warrantyExpiry: e.target.value })} />
            </div>
            <div>
              <FieldLabel>AMC Vendor</FieldLabel>
              <select className={INPUT_CLS} value={form.amcVendorId} onChange={(e) => setForm({ ...form, amcVendorId: e.target.value })}>
                <option value="">None</option>
                {scopedVendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel>AMC Expiry Date</FieldLabel>
              <input type="date" className={INPUT_CLS} value={form.amcExpiry} onChange={(e) => setForm({ ...form, amcExpiry: e.target.value })} />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">{editing ? 'Save Asset' : 'Register Asset'}</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
