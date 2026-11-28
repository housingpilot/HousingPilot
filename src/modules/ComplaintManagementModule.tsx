import React, { useMemo, useState } from 'react';
import { AlertTriangle, MessageSquare, Paperclip, Plus, Search, Send, Trash2 } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { formatDate, isOverdue } from '../lib/formatters';
import {
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
} from '../types/models';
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

const CATEGORIES: ComplaintCategory[] = [
  'Electrical', 'Plumbing', 'Lift', 'CCTV', 'Security',
  'Housekeeping', 'Pest Control', 'Civil Maintenance', 'Parking', 'Other',
];

const PRIORITIES: ComplaintPriority[] = ['Low', 'Medium', 'High', 'Urgent'];
const STATUSES: ComplaintStatus[] = ['New', 'Assigned', 'In Progress', 'On Hold', 'Resolved', 'Closed'];

export function ComplaintManagementModule() {
  const {
    activeUser,
    capabilities,
    scopedComplaints,
    scopedVendors,
    scopedFlats,
    saveComplaint,
    updateComplaintStatus,
    addComplaintComment,
    deleteComplaint,
    requestConfirm,
  } = useSociety();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [onlyOverdue, setOnlyOverdue] = useState(false);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Complaint | null>(null);
  const [form, setForm] = useState({
    flatNumber: activeUser.flatNumber ?? scopedFlats[0]?.flatNumber ?? 'A-101',
    residentName: activeUser.name,
    category: 'Plumbing' as ComplaintCategory,
    priority: 'Medium' as ComplaintPriority,
    title: '',
    description: '',
    attachmentName: '',
    assignedStaff: 'Vikramaditya Naik (Facility Mgr)',
    assignedVendorId: '',
    dueDate: '2026-11-29',
    status: 'New' as ComplaintStatus,
  });

  // Scope complaints for Resident/Tenant or Vendor roles
  const roleScopedComplaints = useMemo(() => {
    if (capabilities.isResidentScoped && activeUser.flatNumber) {
      return scopedComplaints.filter((c) => c.flatNumber === activeUser.flatNumber);
    }
    if (capabilities.isVendorScoped && activeUser.vendorId) {
      return scopedComplaints.filter((c) => c.assignedVendorId === activeUser.vendorId);
    }
    return scopedComplaints;
  }, [scopedComplaints, capabilities.isResidentScoped, capabilities.isVendorScoped, activeUser.flatNumber, activeUser.vendorId]);

  const overdueCount = useMemo(
    () => roleScopedComplaints.filter((c) => isOverdue(c.dueDate, c.status)).length,
    [roleScopedComplaints]
  );

  const filtered = useMemo(() => {
    return roleScopedComplaints.filter((c) => {
      if (onlyOverdue && !isOverdue(c.dueDate, c.status)) return false;
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && c.priority !== priorityFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.complaintCode.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.flatNumber.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          c.residentName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [roleScopedComplaints, onlyOverdue, statusFilter, priorityFilter, search]);

  const activeDetail = useMemo(
    () => scopedComplaints.find((c) => c.id === detailId) ?? null,
    [scopedComplaints, detailId]
  );

  const openCreate = () => {
    setEditing(null);
    setForm({
      flatNumber: activeUser.flatNumber ?? scopedFlats[0]?.flatNumber ?? 'A-101',
      residentName: activeUser.name,
      category: 'Plumbing',
      priority: 'Medium',
      title: '',
      description: '',
      attachmentName: '',
      assignedStaff: 'Vikramaditya Naik (Facility Mgr)',
      assignedVendorId: '',
      dueDate: '2026-11-29',
      status: 'New',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Complaint) => {
    setEditing(c);
    setForm({
      flatNumber: c.flatNumber,
      residentName: c.residentName,
      category: c.category,
      priority: c.priority,
      title: c.title,
      description: c.description,
      attachmentName: c.attachmentName ?? '',
      assignedStaff: c.assignedStaff,
      assignedVendorId: c.assignedVendorId ?? '',
      dueDate: c.dueDate,
      status: c.status,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const vendor = scopedVendors.find((v) => v.id === form.assignedVendorId);
    saveComplaint({
      id: editing?.id,
      complaintCode: editing?.complaintCode,
      flatNumber: form.flatNumber,
      residentName: form.residentName,
      category: form.category,
      priority: form.priority,
      title: form.title.trim(),
      description: form.description.trim(),
      attachmentName: form.attachmentName.trim() || undefined,
      assignedStaff: form.assignedStaff,
      assignedVendorId: vendor?.id,
      assignedVendorName: vendor?.name,
      dueDate: form.dueDate,
      status: form.status,
      resolutionRemarks: editing?.resolutionRemarks,
    });
    setModalOpen(false);
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDetail || !commentText.trim()) return;
    addComplaintComment(activeDetail.id, commentText);
    setCommentText('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Complaint Management"
        subtitle={`${roleScopedComplaints.length} Tickets · ${roleScopedComplaints.filter((c) => c.status !== 'Resolved' && c.status !== 'Closed').length} Open · ${overdueCount} Overdue SLA`}
        actions={
          <>
            <button
              type="button"
              onClick={() => setOnlyOverdue((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                onlyOverdue
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-white text-red-700 border-red-200 hover:bg-red-50'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Overdue Only ({overdueCount})
            </button>
            <PrimaryButton onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Raise Complaint
            </PrimaryButton>
          </>
        }
      />

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${INPUT_CLS} pl-9`}
              placeholder="Search ticket ID, flat, title, or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="h-9 px-3 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="ALL">All Priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{p} Priority</option>
              ))}
            </select>
          </div>
        </div>
        <SegmentedControl
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'ALL', label: 'All', count: roleScopedComplaints.length },
            ...STATUSES.map((s) => ({
              value: s,
              label: s,
              count: roleScopedComplaints.filter((c) => c.status === s).length,
            })),
          ]}
        />
      </div>

      {/* Complaints Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No complaints match these filters"
          description="Try resetting status or overdue filters, or log a new maintenance ticket."
          action={<PrimaryButton onClick={openCreate}>Raise Complaint</PrimaryButton>}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Ticket</th>
                  <th className="py-3 px-4">Issue & Flat</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Assigned Staff / Vendor</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => {
                  const overdue = isOverdue(c.dueDate, c.status);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#0B1F3A] whitespace-nowrap">
                        {c.complaintCode}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setDetailId(c.id);
                            setResolutionNote(c.resolutionRemarks ?? '');
                          }}
                          className="font-semibold text-slate-900 hover:text-teal-700 text-left line-clamp-1 cursor-pointer"
                        >
                          {c.title}
                        </button>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Flat <span className="font-mono font-medium text-slate-700">{c.flatNumber}</span> · {c.residentName}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">{c.category}</td>
                      <td className="py-3.5 px-4">
                        <StatusText label={c.priority} tone={toneForStatus(c.priority)} showIcon={false} />
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div className="text-slate-800 font-medium">{c.assignedStaff}</div>
                        <div className="text-slate-500 truncate max-w-[180px]">
                          {c.assignedVendorName ?? 'In-house Staff'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono tabular-nums whitespace-nowrap">
                        <span className={overdue ? 'text-red-700 font-semibold' : 'text-slate-600'}>
                          {formatDate(c.dueDate)}
                        </span>
                        {overdue && <div className="text-[11px] font-sans text-red-600 font-semibold">Overdue</div>}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText label={c.status} tone={toneForStatus(c.status)} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setDetailId(c.id);
                              setResolutionNote(c.resolutionRemarks ?? '');
                            }}
                            className="text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                          >
                            Manage
                          </button>
                          {capabilities.canAssignComplaints && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEdit(c)}
                                className="text-xs text-slate-600 hover:text-[#0B1F3A] cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  requestConfirm({
                                    title: `Delete ${c.complaintCode}?`,
                                    description: 'This removes the ticket and its comment history from the demo workspace.',
                                    confirmLabel: 'Delete Ticket',
                                    destructive: true,
                                    onConfirm: () => deleteComplaint(c.id),
                                  })
                                }
                                className="text-slate-400 hover:text-red-600 cursor-pointer"
                                aria-label="Delete complaint"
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
        </div>
      )}

      {/* Ticket Detail, Status Workflow, Comments & Audit History Modal */}
      <Modal
        open={Boolean(activeDetail)}
        onClose={() => setDetailId(null)}
        title={activeDetail ? `${activeDetail.complaintCode} — ${activeDetail.title}` : ''}
        subtitle={
          activeDetail
            ? `Flat ${activeDetail.flatNumber} · ${activeDetail.residentName} · ${activeDetail.category} · Due ${formatDate(activeDetail.dueDate)}`
            : ''
        }
        maxWidth="max-w-3xl"
      >
        {activeDetail && (
          <div className="space-y-6">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusText label={`${activeDetail.status} · ${activeDetail.priority} Priority`} tone={toneForStatus(activeDetail.status)} />
                <span className="text-xs text-slate-500">
                  Vendor: <strong className="text-slate-800">{activeDetail.assignedVendorName ?? 'In-house team'}</strong>
                </span>
              </div>
              <p className="pt-1 leading-relaxed">{activeDetail.description}</p>
              {activeDetail.attachmentName && (
                <div className="pt-2 flex items-center gap-1.5 text-xs text-teal-700 font-medium">
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>Attachment: {activeDetail.attachmentName}</span>
                </div>
              )}
            </div>

            {/* Workflow Status Update */}
            {(capabilities.canAssignComplaints || capabilities.isVendorScoped) && (
              <div className="space-y-3 p-4 border border-slate-200 rounded-lg">
                <h3 className="text-xs font-bold text-[#0B1F3A]">Update Status & Resolution Remarks</h3>
                <div className="flex flex-wrap gap-1.5">
                  {STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateComplaintStatus(activeDetail.id, st, resolutionNote)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        activeDetail.status === st
                          ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div>
                  <FieldLabel>Resolution Remarks</FieldLabel>
                  <div className="flex gap-2">
                    <input
                      className={INPUT_CLS}
                      value={resolutionNote}
                      onChange={(e) => setResolutionNote(e.target.value)}
                      placeholder="Summarize root cause or fix performed..."
                    />
                    <SecondaryButton
                      onClick={() => updateComplaintStatus(activeDetail.id, activeDetail.status, resolutionNote)}
                    >
                      Save Note
                    </SecondaryButton>
                  </div>
                </div>
              </div>
            )}

            {/* Comments Thread */}
            <div>
              <h3 className="text-xs font-bold text-[#0B1F3A] flex items-center gap-1.5 mb-2.5">
                <MessageSquare className="w-3.5 h-3.5 text-teal-600" />
                Comments ({activeDetail.comments.length})
              </h3>
              <div className="space-y-2.5 mb-3">
                {activeDetail.comments.length === 0 ? (
                  <p className="text-xs text-slate-500">No comments yet.</p>
                ) : (
                  activeDetail.comments.map((cm) => (
                    <div key={cm.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                      <div className="flex items-center justify-between text-slate-500 mb-1">
                        <span className="font-semibold text-slate-900">
                          {cm.authorName} <span className="font-normal text-slate-500">({cm.authorRole})</span>
                        </span>
                        <span className="font-mono">{cm.timestamp}</span>
                      </div>
                      <p className="text-slate-700">{cm.message}</p>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={handlePostComment} className="flex gap-2">
                <input
                  className={INPUT_CLS}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Add an operational update or resident note..."
                />
                <PrimaryButton type="submit">
                  <Send className="w-3.5 h-3.5" />
                  Post
                </PrimaryButton>
              </form>
            </div>

            {/* Complaint History */}
            <div className="pt-4 border-t border-slate-200">
              <h3 className="text-xs font-bold text-[#0B1F3A] mb-2">Complaint Audit History</h3>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {activeDetail.history.map((h) => (
                  <li key={h.id} className="flex items-center justify-between gap-2">
                    <span>
                      <strong className="text-slate-800">{h.action}</strong> — {h.performedBy}
                    </span>
                    <span className="font-mono text-slate-400 shrink-0">{h.timestamp}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Complaint Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.complaintCode}` : 'Raise New Society Complaint'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Flat Number</FieldLabel>
              <select
                className={INPUT_CLS}
                disabled={capabilities.isResidentScoped && Boolean(activeUser.flatNumber)}
                value={form.flatNumber}
                onChange={(e) => setForm({ ...form, flatNumber: e.target.value })}
              >
                {scopedFlats.map((f) => (
                  <option key={f.id} value={f.flatNumber}>{f.flatNumber}</option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel required>Resident Name</FieldLabel>
              <input className={INPUT_CLS} required value={form.residentName} onChange={(e) => setForm({ ...form, residentName: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Category</FieldLabel>
              <select className={INPUT_CLS} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ComplaintCategory })}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel required>Priority</FieldLabel>
              <select className={INPUT_CLS} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as ComplaintPriority })}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>Subject / Summary</FieldLabel>
              <input className={INPUT_CLS} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Brief issue summary" />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>Detailed Description</FieldLabel>
              <textarea
                rows={3}
                required
                className={INPUT_CLS}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe location, symptoms, and preferred visit time..."
              />
            </div>
            {capabilities.canAssignComplaints && (
              <>
                <div>
                  <FieldLabel>Assigned Staff</FieldLabel>
                  <input className={INPUT_CLS} value={form.assignedStaff} onChange={(e) => setForm({ ...form, assignedStaff: e.target.value })} />
                </div>
                <div>
                  <FieldLabel>Assigned Vendor</FieldLabel>
                  <select className={INPUT_CLS} value={form.assignedVendorId} onChange={(e) => setForm({ ...form, assignedVendorId: e.target.value })}>
                    <option value="">In-house Staff Only</option>
                    {scopedVendors.map((v) => (
                      <option key={v.id} value={v.id}>{v.name} ({v.category})</option>
                    ))}
                  </select>
                </div>
              </>
            )}
            <div>
              <FieldLabel>Target SLA Due Date</FieldLabel>
              <input type="date" className={INPUT_CLS} value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Attachment Reference (Demo)</FieldLabel>
              <input className={INPUT_CLS} placeholder="e.g., photo_leakage.jpg" value={form.attachmentName} onChange={(e) => setForm({ ...form, attachmentName: e.target.value })} />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">{editing ? 'Update Complaint' : 'Submit Complaint'}</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
