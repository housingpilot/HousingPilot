import React, { useMemo, useState } from 'react';
import { History, Plus, Search } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { formatDate, generateId } from '../lib/formatters';
import { Flat, FlatOccupancyStatus } from '../types/models';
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

export function BlocksFlatsModule() {
  const { scopedBlocks, scopedFlats, capabilities, saveFlat, addBlock } = useSociety();

  const [selectedBlockCode, setSelectedBlockCode] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [activeFlat, setActiveFlat] = useState<Flat | null>(null);
  const [flatForm, setFlatForm] = useState<Flat | null>(null);
  const [newHistoryName, setNewHistoryName] = useState('');
  const [newHistoryType, setNewHistoryType] = useState<'Owner' | 'Tenant'>('Tenant');
  const [newHistoryDate, setNewHistoryDate] = useState('2026-11-26');
  const [newHistoryNote, setNewHistoryNote] = useState('');

  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [blockForm, setBlockForm] = useState({
    name: '',
    code: '',
    floors: 5,
    flatsPerFloor: 4,
    liftCount: 2,
    supervisorName: 'Mahesh Sawant',
  });

  const filteredFlats = useMemo(() => {
    return scopedFlats.filter((f) => {
      if (selectedBlockCode !== 'ALL' && f.blockCode !== selectedBlockCode) return false;
      if (statusFilter !== 'ALL' && f.occupancyStatus !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          f.flatNumber.toLowerCase().includes(q) ||
          f.ownerName.toLowerCase().includes(q) ||
          (f.currentTenantName?.toLowerCase().includes(q) ?? false) ||
          f.parkingSlot.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [scopedFlats, selectedBlockCode, statusFilter, search]);

  const blocksToRender = useMemo(() => {
    return selectedBlockCode === 'ALL'
      ? scopedBlocks
      : scopedBlocks.filter((b) => b.code === selectedBlockCode);
  }, [scopedBlocks, selectedBlockCode]);

  const pageSize = 15;
  const totalPages = Math.max(1, Math.ceil(filteredFlats.length / pageSize));
  const paginatedFlats = filteredFlats.slice((page - 1) * pageSize, page * pageSize);

  const openFlatModal = (flat: Flat) => {
    setActiveFlat(flat);
    setFlatForm({ ...flat });
    setNewHistoryName('');
    setNewHistoryNote('');
  };

  const handleSaveFlat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!flatForm) return;
    saveFlat(flatForm);
    setActiveFlat(null);
    setFlatForm(null);
  };

  const handleAddHistory = () => {
    if (!flatForm || !newHistoryName.trim()) return;
    const updated: Flat = {
      ...flatForm,
      occupancyHistory: [
        {
          id: generateId('oh'),
          occupantName: newHistoryName.trim(),
          occupantType: newHistoryType,
          startDate: newHistoryDate,
          notes: newHistoryNote.trim() || 'Recorded via Blocks & Flats register',
        },
        ...flatForm.occupancyHistory,
      ],
    };
    setFlatForm(updated);
    saveFlat(updated);
    setNewHistoryName('');
    setNewHistoryNote('');
  };

  const handleCreateBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockForm.name.trim() || !blockForm.code.trim()) return;
    addBlock({
      ...blockForm,
      code: blockForm.code.toUpperCase().trim(),
    });
    setBlockModalOpen(false);
    setBlockForm({ name: '', code: '', floors: 5, flatsPerFloor: 4, liftCount: 2, supervisorName: 'Mahesh Sawant' });
  };

  const ownerOccupiedCount = scopedFlats.filter((f) => f.occupancyStatus === 'Owner Occupied').length;
  const tenantOccupiedCount = scopedFlats.filter((f) => f.occupancyStatus === 'Tenant Occupied').length;
  const vacantCount = scopedFlats.filter((f) => f.occupancyStatus === 'Vacant').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Blocks & Flats Inventory"
        subtitle={`${scopedBlocks.length} Residential Blocks · ${scopedFlats.length} Flats (${ownerOccupiedCount} Owner Occupied · ${tenantOccupiedCount} Tenant Occupied · ${vacantCount} Vacant)`}
        actions={
          <>
            <SegmentedControl
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: 'grid', label: 'Floor Matrix' },
                { value: 'table', label: 'Table View' },
              ]}
            />
            {capabilities.canManageFlats && (
              <PrimaryButton onClick={() => setBlockModalOpen(true)}>
                <Plus className="w-4 h-4" />
                Add Block
              </PrimaryButton>
            )}
          </>
        }
      />

      {/* Block Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {scopedBlocks.map((block) => {
          const bFlats = scopedFlats.filter((f) => f.blockId === block.id);
          const occ = bFlats.filter((f) => f.occupancyStatus !== 'Vacant').length;
          const active = selectedBlockCode === block.code;
          return (
            <button
              key={block.id}
              type="button"
              onClick={() => {
                setSelectedBlockCode(active ? 'ALL' : block.code);
                setPage(1);
              }}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                  : 'bg-white text-slate-900 border-slate-200 hover:border-teal-500'
              }`}
            >
              <div className="text-sm font-bold truncate">{block.name}</div>
              <div className={`text-xs mt-1 tabular-nums ${active ? 'text-teal-200' : 'text-slate-500'}`}>
                {block.floors} Floors · {bFlats.length} Flats · {block.liftCount} Lifts
              </div>
              <div className={`text-xs mt-2 font-mono tabular-nums ${active ? 'text-white' : 'text-teal-700 font-semibold'}`}>
                {occ}/{bFlats.length} Occupied
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search flat number, owner, tenant, or parking slot..."
            className={`${INPUT_CLS} pl-9`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'All Flats', count: scopedFlats.length },
              { value: 'Owner Occupied', label: 'Owner', count: ownerOccupiedCount },
              { value: 'Tenant Occupied', label: 'Tenant', count: tenantOccupiedCount },
              { value: 'Vacant', label: 'Vacant', count: vacantCount },
            ]}
          />
        </div>
      </div>

      {/* Floor-by-Floor Visual Matrix OR Table View */}
      {filteredFlats.length === 0 ? (
        <EmptyState
          title="No flats match your filters"
          description="Try clearing the search query or selecting a different block or occupancy status."
          action={
            <SecondaryButton
              onClick={() => {
                setSearch('');
                setSelectedBlockCode('ALL');
                setStatusFilter('ALL');
              }}
            >
              Reset Filters
            </SecondaryButton>
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="space-y-5">
          {blocksToRender.map((block) => {
            const bFlats = filteredFlats.filter((f) => f.blockId === block.id);
            if (bFlats.length === 0) return null;
            const floors = Array.from(new Set(bFlats.map((f) => f.floor))).sort((a, b) => b - a);
            return (
              <div key={block.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#0B1F3A]">{block.name}</h3>
                    <p className="text-xs text-slate-500">
                      Supervisor: {block.supervisorName} · {block.floors} Floors · {block.liftCount} Elevators
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-600">
                    <span className="font-medium text-emerald-700">Owner Occupied</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-amber-700">Tenant Occupied</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-500">Vacant</span>
                  </div>
                </div>
                <div className="p-4 space-y-2.5">
                  {floors.map((floor) => {
                    const rowFlats = bFlats
                      .filter((f) => f.floor === floor)
                      .sort((a, b) => a.flatNumber.localeCompare(b.flatNumber));
                    return (
                      <div key={floor} className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                        <div className="w-20 shrink-0 text-xs font-mono font-semibold text-slate-500">
                          Floor {floor}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-1">
                          {rowFlats.map((flat) => {
                            const borderClass =
                              flat.occupancyStatus === 'Owner Occupied'
                                ? 'border-emerald-200 bg-emerald-50/40 hover:border-emerald-400'
                                : flat.occupancyStatus === 'Tenant Occupied'
                                  ? 'border-amber-200 bg-amber-50/40 hover:border-amber-400'
                                  : 'border-slate-200 bg-slate-50/80 hover:border-slate-400';
                            return (
                              <button
                                key={flat.id}
                                type="button"
                                onClick={() => openFlatModal(flat)}
                                className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${borderClass}`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-mono text-sm font-bold text-[#0B1F3A]">
                                    {flat.flatNumber}
                                  </span>
                                  <span className="text-[11px] text-slate-500 font-mono">
                                    {flat.configuration}
                                  </span>
                                </div>
                                <div className="text-xs font-medium text-slate-800 truncate mt-1">
                                  {flat.occupancyStatus === 'Tenant Occupied'
                                    ? flat.currentTenantName
                                    : flat.occupancyStatus === 'Vacant'
                                      ? 'Vacant Unit'
                                      : flat.ownerName}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                  {flat.occupancyStatus} · {flat.parkingSlot}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Flat</th>
                  <th className="py-3 px-4">Type & Area</th>
                  <th className="py-3 px-4">Owner</th>
                  <th className="py-3 px-4">Current Tenant</th>
                  <th className="py-3 px-4">Occupancy</th>
                  <th className="py-3 px-4">Parking</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedFlats.map((flat) => (
                  <tr key={flat.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-bold text-[#0B1F3A]">{flat.flatNumber}</td>
                    <td className="py-3 px-4 text-slate-700 tabular-nums">
                      {flat.configuration} · {flat.areaSqFt} sq.ft
                    </td>
                    <td className="py-3 px-4 text-slate-800">{flat.ownerName}</td>
                    <td className="py-3 px-4 text-slate-600">{flat.currentTenantName ?? '—'}</td>
                    <td className="py-3 px-4">
                      <StatusText label={flat.occupancyStatus} tone={toneForStatus(flat.occupancyStatus)} />
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{flat.parkingSlot}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openFlatModal(flat)}
                        className="text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                      >
                        Inspect / Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={filteredFlats.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Flat Detail & Historical Occupancy Modal */}
      <Modal
        open={Boolean(activeFlat && flatForm)}
        onClose={() => {
          setActiveFlat(null);
          setFlatForm(null);
        }}
        title={flatForm ? `Flat ${flatForm.flatNumber} — Unit Record & Occupancy History` : ''}
        subtitle={flatForm ? `Block ${flatForm.blockCode} · Floor ${flatForm.floor} · ${flatForm.configuration} (${flatForm.areaSqFt} sq.ft)` : ''}
        maxWidth="max-w-3xl"
      >
        {flatForm && (
          <div className="space-y-6">
            <form onSubmit={handleSaveFlat} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <FieldLabel required>Ownership Name</FieldLabel>
                  <input
                    className={INPUT_CLS}
                    disabled={!capabilities.canManageFlats}
                    value={flatForm.ownerName}
                    onChange={(e) => setFlatForm({ ...flatForm, ownerName: e.target.value })}
                  />
                </div>
                <div>
                  <FieldLabel required>Occupancy Status</FieldLabel>
                  <select
                    className={INPUT_CLS}
                    disabled={!capabilities.canManageFlats}
                    value={flatForm.occupancyStatus}
                    onChange={(e) =>
                      setFlatForm({
                        ...flatForm,
                        occupancyStatus: e.target.value as FlatOccupancyStatus,
                      })
                    }
                  >
                    <option value="Owner Occupied">Owner Occupied</option>
                    <option value="Tenant Occupied">Tenant Occupied</option>
                    <option value="Vacant">Vacant</option>
                  </select>
                </div>
                {flatForm.occupancyStatus === 'Tenant Occupied' && (
                  <div>
                    <FieldLabel>Current Tenant Name</FieldLabel>
                    <input
                      className={INPUT_CLS}
                      disabled={!capabilities.canManageFlats}
                      value={flatForm.currentTenantName ?? ''}
                      onChange={(e) => setFlatForm({ ...flatForm, currentTenantName: e.target.value })}
                    />
                  </div>
                )}
                <div>
                  <FieldLabel>Parking Slot</FieldLabel>
                  <input
                    className={INPUT_CLS}
                    disabled={!capabilities.canManageFlats}
                    value={flatForm.parkingSlot}
                    onChange={(e) => setFlatForm({ ...flatForm, parkingSlot: e.target.value })}
                  />
                </div>
                <div>
                  <FieldLabel>Intercom Extension</FieldLabel>
                  <input
                    className={INPUT_CLS}
                    disabled={!capabilities.canManageFlats}
                    value={flatForm.intercomExt}
                    onChange={(e) => setFlatForm({ ...flatForm, intercomExt: e.target.value })}
                  />
                </div>
                <div>
                  <FieldLabel>Area (sq.ft)</FieldLabel>
                  <input
                    type="number"
                    className={INPUT_CLS}
                    disabled={!capabilities.canManageFlats}
                    value={flatForm.areaSqFt}
                    onChange={(e) => setFlatForm({ ...flatForm, areaSqFt: Number(e.target.value) })}
                  />
                </div>
              </div>
              {capabilities.canManageFlats && (
                <div className="flex justify-end">
                  <PrimaryButton type="submit">Save Flat Details</PrimaryButton>
                </div>
              )}
            </form>

            {/* Historical Occupancy Records */}
            <div className="pt-5 border-t border-slate-200">
              <div className="flex items-center gap-2 mb-3">
                <History className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-bold text-[#0B1F3A]">Historical Occupancy Records</h3>
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {flatForm.occupancyHistory.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500">No historical occupancy entries logged yet.</p>
                ) : (
                  flatForm.occupancyHistory.map((h) => (
                    <div key={h.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-semibold text-slate-900">{h.occupantName}</span>
                        <span className="mx-1.5 text-slate-400">·</span>
                        <span className="text-teal-700 font-medium">{h.occupantType}</span>
                        {h.notes && <p className="text-slate-500 mt-0.5">{h.notes}</p>}
                      </div>
                      <div className="font-mono text-slate-600 tabular-nums shrink-0">
                        {formatDate(h.startDate)} → {h.endDate ? formatDate(h.endDate) : 'Present'}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {capabilities.canManageFlats && (
                <div className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                  <p className="text-xs font-semibold text-[#0B1F3A]">Log New Occupancy Event</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      className={INPUT_CLS}
                      placeholder="Occupant full name"
                      value={newHistoryName}
                      onChange={(e) => setNewHistoryName(e.target.value)}
                    />
                    <select
                      className={INPUT_CLS}
                      value={newHistoryType}
                      onChange={(e) => setNewHistoryType(e.target.value as 'Owner' | 'Tenant')}
                    >
                      <option value="Tenant">Tenant</option>
                      <option value="Owner">Owner</option>
                    </select>
                    <input
                      type="date"
                      className={INPUT_CLS}
                      value={newHistoryDate}
                      onChange={(e) => setNewHistoryDate(e.target.value)}
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      className={INPUT_CLS}
                      placeholder="Agreement reference / handover notes"
                      value={newHistoryNote}
                      onChange={(e) => setNewHistoryNote(e.target.value)}
                    />
                    <SecondaryButton onClick={handleAddHistory}>Add Record</SecondaryButton>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Add Block Modal */}
      <Modal
        open={blockModalOpen}
        onClose={() => setBlockModalOpen(false)}
        title="Add New Residential Block"
        subtitle="Automatically generates floor-wise flat inventory for the active society"
      >
        <form onSubmit={handleCreateBlock} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Block Name</FieldLabel>
              <input
                className={INPUT_CLS}
                required
                placeholder="e.g., Block F — Magnolia"
                value={blockForm.name}
                onChange={(e) => setBlockForm({ ...blockForm, name: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel required>Short Code</FieldLabel>
              <input
                className={INPUT_CLS}
                required
                maxLength={3}
                placeholder="e.g., F"
                value={blockForm.code}
                onChange={(e) => setBlockForm({ ...blockForm, code: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel>Number of Floors</FieldLabel>
              <input
                type="number"
                min={1}
                max={30}
                className={INPUT_CLS}
                value={blockForm.floors}
                onChange={(e) => setBlockForm({ ...blockForm, floors: Number(e.target.value) })}
              />
            </div>
            <div>
              <FieldLabel>Flats Per Floor</FieldLabel>
              <input
                type="number"
                min={1}
                max={12}
                className={INPUT_CLS}
                value={blockForm.flatsPerFloor}
                onChange={(e) => setBlockForm({ ...blockForm, flatsPerFloor: Number(e.target.value) })}
              />
            </div>
            <div>
              <FieldLabel>Elevators</FieldLabel>
              <input
                type="number"
                min={1}
                className={INPUT_CLS}
                value={blockForm.liftCount}
                onChange={(e) => setBlockForm({ ...blockForm, liftCount: Number(e.target.value) })}
              />
            </div>
            <div>
              <FieldLabel>Block Supervisor</FieldLabel>
              <input
                className={INPUT_CLS}
                value={blockForm.supervisorName}
                onChange={(e) => setBlockForm({ ...blockForm, supervisorName: e.target.value })}
              />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setBlockModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Create Block & Units</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
