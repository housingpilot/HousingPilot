import React, { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Plus, Square, CheckSquare } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { formatDate, generateId } from '../lib/formatters';
import { MaintenanceFrequency, PreventiveMaintenance } from '../types/models';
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

const FREQUENCIES: MaintenanceFrequency[] = ['Weekly', 'Monthly', 'Quarterly', 'Annual'];

export function PreventiveMaintenanceModule() {
  const {
    capabilities,
    scopedPMs,
    scopedVendors,
    togglePmChecklistItem,
    completePmVisit,
    addPmSchedule,
  } = useSociety();

  const [freqFilter, setFreqFilter] = useState<string>('ALL');
  const [activePmId, setActivePmId] = useState<string | null>(null);
  const [evidenceNote, setEvidenceNote] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    assetCategory: 'Lift',
    assetName: '',
    blockScope: 'Blocks A–E',
    frequency: 'Monthly' as MaintenanceFrequency,
    vendorId: scopedVendors[0]?.id ?? '',
    nextDueDate: '2026-12-05',
    checklistLines: 'Inspect mechanical operation\nVerify safety interlocks\nLog technician sign-off',
  });

  const filtered = useMemo(() => {
    if (freqFilter === 'ALL') return scopedPMs;
    return scopedPMs.filter((p) => p.frequency === freqFilter);
  }, [scopedPMs, freqFilter]);

  const activePm: PreventiveMaintenance | null = useMemo(
    () => scopedPMs.find((p) => p.id === activePmId) ?? null,
    [scopedPMs, activePmId]
  );

  const overdueCount = scopedPMs.filter((p) => p.status === 'Overdue').length;

  const handleCompleteVisit = () => {
    if (!activePm) return;
    completePmVisit(activePm.id, evidenceNote);
    setEvidenceNote('');
    setActivePmId(null);
  };

  const handleAddSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const vendor = scopedVendors.find((v) => v.id === form.vendorId) ?? scopedVendors[0];
    if (!vendor) return;
    const checklist = form.checklistLines
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((task) => ({ id: generateId('ck'), task, completed: false }));

    addPmSchedule({
      title: form.title.trim(),
      assetCategory: form.assetCategory,
      assetName: form.assetName.trim() || form.assetCategory,
      blockScope: form.blockScope.trim(),
      frequency: form.frequency,
      vendorId: vendor.id,
      vendorName: vendor.name,
      nextDueDate: form.nextDueDate,
      status: 'Scheduled',
      checklist,
    });
    setCreateOpen(false);
    setForm({ ...form, title: '', assetName: '' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Preventive Maintenance"
        subtitle={`${scopedPMs.length} Recurring Schedules · ${overdueCount} Overdue Reminders · Interactive Inspection Checklists`}
        actions={
          capabilities.canManageAssetsAndAmc && (
            <PrimaryButton onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" />
              New PM Schedule
            </PrimaryButton>
          )
        }
      />

      <SegmentedControl
        value={freqFilter}
        onChange={setFreqFilter}
        options={[
          { value: 'ALL', label: 'All Frequencies', count: scopedPMs.length },
          ...FREQUENCIES.map((f) => ({
            value: f,
            label: f,
            count: scopedPMs.filter((p) => p.frequency === f).length,
          })),
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState title="No maintenance schedules found" description="Create a recurring maintenance activity to track checklists and vendor visits." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((pm) => {
            const done = pm.checklist.filter((c) => c.completed).length;
            const total = pm.checklist.length;
            const pct = total > 0 ? Math.round((done / total) * 100) : 0;
            return (
              <div
                key={pm.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-teal-500/50 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 font-mono">
                        {pm.scheduleCode} · {pm.frequency} · {pm.assetCategory}
                      </div>
                      <h3 className="text-base font-bold text-[#0B1F3A] mt-1">{pm.title}</h3>
                      <p className="text-xs text-slate-600 mt-1">
                        {pm.assetName} · {pm.blockScope}
                      </p>
                    </div>
                    <StatusText label={pm.status} tone={toneForStatus(pm.status)} />
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs pt-3 border-t border-slate-100">
                    <div>
                      <span className="text-slate-500">Assigned Vendor</span>
                      <p className="font-medium text-slate-800 truncate mt-0.5">{pm.vendorName}</p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <span className="text-slate-500 font-sans">Next Due Date</span>
                      <p className={`mt-0.5 font-semibold ${pm.status === 'Overdue' ? 'text-red-700' : 'text-[#0B1F3A]'}`}>
                        {formatDate(pm.nextDueDate)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-slate-600">Checklist Progress ({pm.visitsLogged} visits logged)</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-800">{done}/{total} ({pct}%)</span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-teal-600 rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <span className="text-xs text-slate-500">
                    Last completed: <span className="font-mono">{formatDate(pm.lastCompletedDate)}</span>
                  </span>
                  <SecondaryButton
                    onClick={() => {
                      setActivePmId(pm.id);
                      setEvidenceNote(pm.evidenceNote ?? '');
                    }}
                  >
                    <ClipboardCheck className="w-4 h-4 text-teal-700" />
                    Open Checklist
                  </SecondaryButton>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Interactive Checklist & Visit Completion Modal */}
      <Modal
        open={Boolean(activePm)}
        onClose={() => setActivePmId(null)}
        title={activePm ? `${activePm.scheduleCode} — Inspection Checklist` : ''}
        subtitle={activePm ? `${activePm.title} · Vendor: ${activePm.vendorName}` : ''}
        maxWidth="max-w-2xl"
      >
        {activePm && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
              <span>Frequency: <strong className="text-[#0B1F3A]">{activePm.frequency}</strong> · Scope: {activePm.blockScope}</span>
              <StatusText label={activePm.status} tone={toneForStatus(activePm.status)} />
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {activePm.checklist.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => togglePmChecklistItem(activePm.id, item.id)}
                  className="w-full text-left px-4 py-3.5 flex items-start gap-3 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  {item.completed ? (
                    <CheckSquare className="w-4.5 h-4.5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4.5 h-4.5 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <span className={`text-sm ${item.completed ? 'line-through text-slate-500' : 'text-slate-800'}`}>
                    {item.task}
                  </span>
                </button>
              ))}
            </div>

            <div>
              <FieldLabel>Visit Evidence / Technician Remarks & Attachment Ref</FieldLabel>
              <textarea
                rows={2}
                className={INPUT_CLS}
                value={evidenceNote}
                onChange={(e) => setEvidenceNote(e.target.value)}
                placeholder="Enter test readings, technician name, or evidence filename (e.g., lift_service_slip_nov.pdf)..."
              />
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <SecondaryButton onClick={() => setActivePmId(null)}>Close</SecondaryButton>
              <AccentButton onClick={handleCompleteVisit}>
                <CheckCircle2 className="w-4 h-4" />
                Mark Visit Completed
              </AccentButton>
            </div>
          </div>
        )}
      </Modal>

      {/* Add New PM Schedule Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Preventive Maintenance Schedule">
        <form onSubmit={handleAddSchedule} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <FieldLabel required>Schedule Title</FieldLabel>
              <input className={INPUT_CLS} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., Monthly Lift Safety & ARD Audit" />
            </div>
            <div>
              <FieldLabel>Asset Category</FieldLabel>
              <input className={INPUT_CLS} value={form.assetCategory} onChange={(e) => setForm({ ...form, assetCategory: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Frequency</FieldLabel>
              <select className={INPUT_CLS} value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value as MaintenanceFrequency })}>
                {FREQUENCIES.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel>Target Asset(s)</FieldLabel>
              <input className={INPUT_CLS} value={form.assetName} onChange={(e) => setForm({ ...form, assetName: e.target.value })} placeholder="e.g., All 10 Elevators" />
            </div>
            <div>
              <FieldLabel>Block / Area Scope</FieldLabel>
              <input className={INPUT_CLS} value={form.blockScope} onChange={(e) => setForm({ ...form, blockScope: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Assigned Vendor</FieldLabel>
              <select className={INPUT_CLS} value={form.vendorId} onChange={(e) => setForm({ ...form, vendorId: e.target.value })}>
                {scopedVendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel>Next Due Date</FieldLabel>
              <input type="date" className={INPUT_CLS} value={form.nextDueDate} onChange={(e) => setForm({ ...form, nextDueDate: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Checklist Items (one task per line)</FieldLabel>
              <textarea rows={4} className={INPUT_CLS} value={form.checklistLines} onChange={(e) => setForm({ ...form, checklistLines: e.target.value })} />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Create Schedule</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
