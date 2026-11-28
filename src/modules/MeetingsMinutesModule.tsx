import React, { useState } from 'react';
import { CheckSquare, Copy, Plus, Square } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { copyToClipboard, formatDate, generateId } from '../lib/formatters';
import { SocietyMeeting } from '../types/models';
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

export function MeetingsMinutesModule() {
  const {
    activeUser,
    capabilities,
    scopedMeetings,
    saveMeeting,
    toggleMeetingActionItem,
    notify,
  } = useSociety();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    meetingType: 'Managing Committee' as SocietyMeeting['meetingType'],
    date: '2026-12-10',
    time: '11:00 AM',
    venue: 'Clubhouse Conference Room',
    chairperson: activeUser.name,
    agendaLines: 'Review monthly collection & overdue flats\nApprove AMC renewals\nReview open resident complaints',
    minutesSummary: '',
    resolutionLines: '',
    status: 'Scheduled' as SocietyMeeting['status'],
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    saveMeeting({
      title: form.title.trim(),
      meetingType: form.meetingType,
      date: form.date,
      time: form.time,
      venue: form.venue,
      chairperson: form.chairperson,
      attendees: ['Managing Committee Members', activeUser.name],
      agenda: form.agendaLines.split('\n').map((s) => s.trim()).filter(Boolean),
      minutesSummary: form.minutesSummary.trim() || 'Minutes to be recorded during session.',
      resolutions: form.resolutionLines.split('\n').map((s) => s.trim()).filter(Boolean),
      actionItems: [
        { id: generateId('ai'), task: 'Circulate approved minutes to all society members', owner: activeUser.name, dueDate: form.date, completed: false },
      ],
      status: form.status,
    });
    setModalOpen(false);
    setForm({ ...form, title: '', minutesSummary: '', resolutionLines: '' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Meetings & Minutes"
        subtitle="AGM, Special General Body & Managing Committee agendas, resolutions, and action trackers"
        actions={
          capabilities.canManageMeetings && (
            <PrimaryButton onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" />
              Schedule / Record Meeting
            </PrimaryButton>
          )
        }
      />

      <div className="space-y-5">
        {scopedMeetings.map((m) => (
          <div key={m.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <div className="text-xs font-mono text-slate-500">
                  {m.meetingCode} · {m.meetingType} · {formatDate(m.date)} at {m.time} · {m.venue}
                </div>
                <h2 className="text-lg font-bold text-[#0B1F3A] mt-1">{m.title}</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Chairperson: <strong className="text-slate-700">{m.chairperson}</strong> · Attendees: {m.attendees.join(', ')}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusText label={m.status} tone={toneForStatus(m.status)} />
                <SecondaryButton
                  onClick={async () => {
                    const summary = [
                      `${m.meetingCode}: ${m.title}`,
                      `Date: ${m.date} ${m.time} · Venue: ${m.venue}`,
                      `Agenda:\n${m.agenda.map((a, i) => `${i + 1}. ${a}`).join('\n')}`,
                      `Minutes:\n${m.minutesSummary}`,
                      m.resolutions.length ? `Resolutions:\n${m.resolutions.join('\n')}` : '',
                    ].join('\n\n');
                    await copyToClipboard(summary);
                    notify('success', 'Meeting minutes copied to clipboard');
                  }}
                >
                  <Copy className="w-3.5 h-3.5" /> Copy Minutes
                </SecondaryButton>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-sm">
              <div className="space-y-4">
                <div>
                  <h3 className="text-xs font-bold text-[#0B1F3A] mb-2">Agenda Items</h3>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-700">
                    {m.agenda.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ol>
                </div>

                <div>
                  <h3 className="text-xs font-bold text-[#0B1F3A] mb-1.5">Minutes Summary</h3>
                  <p className="text-slate-700 leading-relaxed">{m.minutesSummary}</p>
                </div>

                {m.resolutions.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold text-[#0B1F3A] mb-1.5">Passed Resolutions</h3>
                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {m.resolutions.map((res, idx) => (
                        <li key={idx} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">{res}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-bold text-[#0B1F3A] mb-2">Action Items Tracker ({m.actionItems.filter((a) => a.completed).length}/{m.actionItems.length})</h3>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {m.actionItems.map((ai) => (
                    <button
                      key={ai.id}
                      type="button"
                      onClick={() => toggleMeetingActionItem(m.id, ai.id)}
                      className="w-full text-left p-3.5 flex items-start gap-2.5 hover:bg-slate-50 cursor-pointer"
                    >
                      {ai.completed ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs font-medium ${ai.completed ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                          {ai.task}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Owner: {ai.owner} · Due <span className="font-mono">{formatDate(ai.dueDate)}</span>
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Schedule Meeting or Record Minutes">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <FieldLabel required>Meeting Title</FieldLabel>
              <input className={INPUT_CLS} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Meeting Type</FieldLabel>
              <select className={INPUT_CLS} value={form.meetingType} onChange={(e) => setForm({ ...form, meetingType: e.target.value as SocietyMeeting['meetingType'] })}>
                <option value="Managing Committee">Managing Committee</option>
                <option value="AGM">AGM</option>
                <option value="Special General Body">Special General Body</option>
                <option value="Facility Review">Facility Review</option>
              </select>
            </div>
            <div>
              <FieldLabel>Status</FieldLabel>
              <select className={INPUT_CLS} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as SocietyMeeting['status'] })}>
                <option value="Scheduled">Scheduled</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
            <div>
              <FieldLabel>Date</FieldLabel>
              <input type="date" className={INPUT_CLS} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Time</FieldLabel>
              <input className={INPUT_CLS} value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Venue</FieldLabel>
              <input className={INPUT_CLS} value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Agenda Items (one per line)</FieldLabel>
              <textarea rows={3} className={INPUT_CLS} value={form.agendaLines} onChange={(e) => setForm({ ...form, agendaLines: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Minutes Summary</FieldLabel>
              <textarea rows={3} className={INPUT_CLS} value={form.minutesSummary} onChange={(e) => setForm({ ...form, minutesSummary: e.target.value })} />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Save Meeting</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
