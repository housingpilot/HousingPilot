import React, { useState } from 'react';
import { Copy, Pin, Plus, Trash2 } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { copyToClipboard, formatDate } from '../lib/formatters';
import { Announcement } from '../types/models';
import {
  FieldLabel,
  INPUT_CLS,
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  StatusText,
  toneForStatus,
} from '../components/ui/Primitives';

export function AnnouncementsModule() {
  const {
    activeUser,
    capabilities,
    scopedAnnouncements,
    saveAnnouncement,
    deleteAnnouncement,
    requestConfirm,
    notify,
  } = useSociety();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'General' as Announcement['category'],
    priority: 'Normal' as Announcement['priority'],
    audience: 'All Residents' as Announcement['audience'],
    content: '',
    pinned: false,
  });

  const sorted = [...scopedAnnouncements].sort((a, b) => Number(b.pinned) - Number(a.pinned));

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) return;
    saveAnnouncement({
      ...form,
      publishedBy: `${activeUser.name} (${activeUser.role})`,
      publishedDate: '2026-11-26',
    });
    setModalOpen(false);
    setForm({ title: '', category: 'General', priority: 'Normal', audience: 'All Residents', content: '', pinned: false });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements & Circulars"
        subtitle="Official society notices, maintenance advisories, and event updates"
        actions={
          capabilities.canPublishAnnouncements && (
            <PrimaryButton onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" />
              Publish Notice
            </PrimaryButton>
          )
        }
      />

      <div className="space-y-4">
        {sorted.map((ann) => (
          <article key={ann.id} className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  {ann.pinned && (
                    <span className="inline-flex items-center gap-1 font-semibold text-teal-700">
                      <Pin className="w-3 h-3" /> Pinned
                    </span>
                  )}
                  {ann.pinned && <span aria-hidden="true">·</span>}
                  <span>{ann.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>Audience: {ann.audience}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{formatDate(ann.publishedDate)}</span>
                </div>
                <h2 className="text-base font-bold text-[#0B1F3A] mt-1.5">{ann.title}</h2>
              </div>
              <StatusText label={ann.priority} tone={toneForStatus(ann.priority)} />
            </div>

            <p className="mt-3 text-sm text-slate-700 leading-relaxed whitespace-pre-line">{ann.content}</p>

            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>Published by <strong className="text-slate-700">{ann.publishedBy}</strong></span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    await copyToClipboard(`${ann.title}\n\n${ann.content}\n— ${ann.publishedBy}`);
                    notify('success', 'Notice text copied');
                  }}
                  className="inline-flex items-center gap-1 font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
                {capabilities.canPublishAnnouncements && (
                  <button
                    type="button"
                    onClick={() =>
                      requestConfirm({
                        title: 'Delete Announcement?',
                        description: `Remove "${ann.title}" from the society notice board?`,
                        confirmLabel: 'Delete Notice',
                        destructive: true,
                        onConfirm: () => deleteAnnouncement(ann.id),
                      })
                    }
                    className="inline-flex items-center gap-1 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Publish Society Announcement">
        <form onSubmit={handlePublish} className="space-y-4">
          <div>
            <FieldLabel required>Notice Title</FieldLabel>
            <input className={INPUT_CLS} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <FieldLabel>Category</FieldLabel>
              <select className={INPUT_CLS} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Announcement['category'] })}>
                <option value="General">General</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Financial">Financial</option>
                <option value="Security">Security</option>
                <option value="Event">Event</option>
              </select>
            </div>
            <div>
              <FieldLabel>Priority</FieldLabel>
              <select className={INPUT_CLS} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Announcement['priority'] })}>
                <option value="Normal">Normal</option>
                <option value="Important">Important</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
            <div>
              <FieldLabel>Target Audience</FieldLabel>
              <select className={INPUT_CLS} value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value as Announcement['audience'] })}>
                <option value="All Residents">All Residents</option>
                <option value="Owners Only">Owners Only</option>
                <option value="Tenants Only">Tenants Only</option>
                <option value="Committee & Staff">Committee & Staff</option>
              </select>
            </div>
          </div>
          <div>
            <FieldLabel required>Circular Content</FieldLabel>
            <textarea rows={4} required className={INPUT_CLS} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} className="rounded border-slate-300" />
            Pin this notice to the top of the resident notice board
          </label>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Publish Announcement</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
