import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  PhoneCall,
  Plus,
  ShieldCheck,
  Square,
  UserCheck,
} from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import {
  AccentButton,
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

const EMERGENCY_CONTACTS = [
  { label: 'Local Police Station (Baner)', phone: '100 / +91 20 2729 0100' },
  { label: 'Fire Brigade Control Room', phone: '101 / +91 20 2645 1707' },
  { label: 'Nearest 24x7 Ambulance (Jupiter Hosp.)', phone: '108 / +91 20 2799 2211' },
  { label: 'Apex Lift 24x7 Entrapment Rescue', phone: '+91 98230 10111' },
  { label: 'Chief Security Supervisor (Subhash Pawar)', phone: '+91 98201 20006' },
  { label: 'Facility Manager (Vikramaditya Naik)', phone: '+91 98201 20005' },
];

export function SecurityManagementModule() {
  const {
    activeSociety,
    activeUser,
    capabilities,
    scopedGuards,
    scopedIncidents,
    scopedHandovers,
    scopedPatrols,
    scopedVisitors,
    toggleGuardAttendance,
    togglePatrolCheckpoint,
    addSecurityIncident,
    resolveSecurityIncident,
    addShiftHandover,
    updateVisitorStatus,
    setActiveSection,
  } = useSociety();

  const [guardMode, setGuardMode] = useState<boolean>(capabilities.isGuardConsoleDefault);
  const [subTab, setSubTab] = useState<'roster' | 'incidents' | 'patrol' | 'handover'>('roster');

  const [incidentOpen, setIncidentOpen] = useState(false);
  const [incForm, setIncForm] = useState({
    location: 'Main Entrance Gate 1',
    severity: 'Medium' as 'Low' | 'Medium' | 'High',
    summary: '',
    actionTaken: '',
  });

  const [handoverOpen, setHandoverOpen] = useState(false);
  const [hoForm, setHoForm] = useState({
    fromShift: 'Morning (06:00–14:00)',
    toShift: 'Evening (14:00–22:00)',
    handedOverBy: activeUser.name,
    receivedBy: 'Dilip Gaikwad',
    keysVerified: true,
    walkieTalkiesCount: 4,
    notes: '',
  });

  const insideVisitors = scopedVisitors.filter((v) => v.status === 'Inside');
  const expectedVisitors = scopedVisitors.filter((v) => v.status === 'Expected');
  const patrolsDone = scopedPatrols.filter((p) => p.checked).length;

  const handleLogIncident = (e: React.FormEvent) => {
    e.preventDefault();
    if (!incForm.summary.trim()) return;
    addSecurityIncident({
      reportedAt: '2026-11-26 11:30',
      location: incForm.location,
      severity: incForm.severity,
      summary: incForm.summary.trim(),
      reportedBy: activeUser.name,
      actionTaken: incForm.actionTaken.trim() || 'Initial guard response logged',
      status: 'Open',
    });
    setIncidentOpen(false);
    setIncForm({ location: 'Main Entrance Gate 1', severity: 'Medium', summary: '', actionTaken: '' });
  };

  const handleLogHandover = (e: React.FormEvent) => {
    e.preventDefault();
    addShiftHandover({
      date: '2026-11-26',
      ...hoForm,
    });
    setHandoverOpen(false);
    setHoForm({ ...hoForm, notes: '' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={guardMode ? 'Security Guard Gate Console' : 'Security Management'}
        subtitle={
          guardMode
            ? `Simplified frontline guard interface · ${activeSociety.name} · Active Officer: ${activeUser.name}`
            : `Sentinel Shield Security Force · ${scopedGuards.filter((g) => g.attendanceStatus === 'On Duty').length}/${scopedGuards.length} Guards On Duty · ${patrolsDone}/${scopedPatrols.length} Patrols Verified`
        }
        actions={
          <>
            <SegmentedControl
              value={guardMode ? 'guard' : 'supervisor'}
              onChange={(v) => setGuardMode(v === 'guard')}
              options={[
                { value: 'supervisor', label: 'Supervisor View' },
                { value: 'guard', label: 'Simplified Guard Console' },
              ]}
            />
            <PrimaryButton onClick={() => setIncidentOpen(true)}>
              <Plus className="w-4 h-4" />
              Log Incident
            </PrimaryButton>
          </>
        }
      />

      {guardMode ? (
        /* Dedicated Simplified Security Guard Interface */
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Visitors Currently Inside</p>
              <p className="text-3xl font-bold text-[#0B1F3A] mt-1 font-mono tabular-nums">{insideVisitors.length}</p>
              <button
                type="button"
                onClick={() => setActiveSection('visitors')}
                className="mt-3 text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                Open Full Gate Register →
              </button>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Pre-Approved Expected Arrivals</p>
              <p className="text-3xl font-bold text-teal-700 mt-1 font-mono tabular-nums">{expectedVisitors.length}</p>
              <p className="mt-3 text-xs text-slate-500">Verify 6-digit pass code at Main Gate</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Shift Patrol Progress</p>
              <p className="text-3xl font-bold text-emerald-700 mt-1 font-mono tabular-nums">
                {patrolsDone}/{scopedPatrols.length}
              </p>
              <p className="mt-3 text-xs text-slate-500">Checkpoints verified this shift</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Quick Gate Check-In / Check-Out Queue */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-teal-600" /> Quick Gate Check-In & Check-Out
                </h2>
                <AccentButton onClick={() => setActiveSection('visitors')}>+ Walk-In Entry</AccentButton>
              </div>
              <div className="divide-y divide-slate-100">
                {[...expectedVisitors, ...insideVisitors].map((v) => (
                  <div key={v.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-teal-700">{v.passCode}</span>
                        <span className="font-semibold text-slate-900">{v.visitorName}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Flat <strong className="font-mono text-slate-800">{v.visitingFlat}</strong> · {v.category}
                        {v.vehicleNumber ? ` · ${v.vehicleNumber}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {v.status === 'Expected' ? (
                        <AccentButton onClick={() => updateVisitorStatus(v.id, 'checkin')}>Check In</AccentButton>
                      ) : (
                        <SecondaryButton onClick={() => updateVisitorStatus(v.id, 'checkout')}>Mark Exit</SecondaryButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Guard Patrol Checklist + Emergency Contacts */}
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#0B1F3A]">Patrol Round Checklist</h2>
                  <SecondaryButton onClick={() => setHandoverOpen(true)}>Log Handover</SecondaryButton>
                </div>
                <div className="divide-y divide-slate-100">
                  {scopedPatrols.map((pt) => (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => togglePatrolCheckpoint(pt.id)}
                      className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 cursor-pointer"
                    >
                      <div className="flex items-start gap-2.5">
                        {pt.checked ? (
                          <CheckSquare className="w-4.5 h-4.5 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4.5 h-4.5 text-slate-400 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <div className={`text-sm font-medium ${pt.checked ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                            {pt.checkpointName}
                          </div>
                          <div className="text-xs text-slate-500">{pt.zone} · Scheduled {pt.scheduledTime}</div>
                        </div>
                      </div>
                      {pt.checkedAt && <span className="font-mono text-xs text-emerald-700">{pt.checkedAt}</span>}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <h2 className="text-sm font-bold text-red-700 flex items-center gap-2 mb-3">
                  <PhoneCall className="w-4 h-4" /> Emergency Response Contacts
                </h2>
                <div className="divide-y divide-slate-100 text-xs">
                  {EMERGENCY_CONTACTS.map((ec) => (
                    <div key={ec.label} className="py-2 flex items-center justify-between gap-2">
                      <span className="text-slate-700 font-medium">{ec.label}</span>
                      <span className="font-mono font-semibold text-[#0B1F3A]">{ec.phone}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Full Security Supervisor Management Console */
        <div className="space-y-5">
          <SegmentedControl
            value={subTab}
            onChange={setSubTab}
            options={[
              { value: 'roster', label: 'Guards & Shift Roster', count: scopedGuards.length },
              { value: 'incidents', label: 'Incident Register', count: scopedIncidents.length },
              { value: 'patrol', label: 'Patrol Audit', count: scopedPatrols.length },
              { value: 'handover', label: 'Shift Handovers', count: scopedHandovers.length },
            ]}
          />

          {subTab === 'roster' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#0B1F3A]">Security Personnel Directory & Attendance</h3>
                    <p className="text-xs text-slate-500">Agency: Sentinel Shield Security Force · Supervisor: Subhash Pawar</p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="py-3 px-4">Guard</th>
                        <th className="py-3 px-4">Shift</th>
                        <th className="py-3 px-4">Assigned Post</th>
                        <th className="py-3 px-4">Attendance</th>
                        <th className="py-3 px-4 text-right">Toggle</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {scopedGuards.map((g) => (
                        <tr key={g.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-[#0B1F3A]">{g.name}</div>
                            <div className="text-xs font-mono text-slate-500">{g.employeeCode} · {g.phone}</div>
                          </td>
                          <td className="py-3.5 px-4 text-xs font-mono text-slate-700">{g.shift}</td>
                          <td className="py-3.5 px-4 text-xs text-slate-700">{g.assignedPost}</td>
                          <td className="py-3.5 px-4">
                            <StatusText label={g.attendanceStatus} tone={toneForStatus(g.attendanceStatus)} />
                            {g.checkedInAt && g.attendanceStatus === 'On Duty' && (
                              <div className="text-[11px] font-mono text-slate-500">In {g.checkedInAt}</div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => toggleGuardAttendance(g.id)}
                              className="text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                            >
                              {g.attendanceStatus === 'On Duty' ? 'Check Out' : 'Check In'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5">
                <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2 mb-3">
                  <ShieldCheck className="w-4 h-4 text-teal-600" /> Emergency Helpline Directory
                </h3>
                <div className="divide-y divide-slate-100 text-xs">
                  {EMERGENCY_CONTACTS.map((ec) => (
                    <div key={ec.label} className="py-2.5">
                      <div className="font-medium text-slate-800">{ec.label}</div>
                      <div className="font-mono text-teal-700 mt-0.5">{ec.phone}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {subTab === 'incidents' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="py-3 px-4">Code & Time</th>
                      <th className="py-3 px-4">Location & Summary</th>
                      <th className="py-3 px-4">Severity</th>
                      <th className="py-3 px-4">Action Taken</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Resolve</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {scopedIncidents.map((inc) => (
                      <tr key={inc.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 font-mono text-xs">
                          <div className="font-semibold text-[#0B1F3A]">{inc.incidentCode}</div>
                          <div className="text-slate-500">{inc.reportedAt}</div>
                        </td>
                        <td className="py-3.5 px-4 max-w-sm">
                          <div className="font-semibold text-slate-900">{inc.location}</div>
                          <div className="text-xs text-slate-600 mt-0.5">{inc.summary}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">Reported by {inc.reportedBy}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusText label={inc.severity} tone={toneForStatus(inc.severity)} showIcon={false} />
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs">{inc.actionTaken}</td>
                        <td className="py-3.5 px-4">
                          <StatusText label={inc.status} tone={toneForStatus(inc.status)} />
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {inc.status !== 'Resolved' && (
                            <button
                              type="button"
                              onClick={() => resolveSecurityIncident(inc.id, 'Verified & closed by Security Supervisor.')}
                              className="text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                            >
                              Mark Resolved
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subTab === 'patrol' && (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {scopedPatrols.map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => togglePatrolCheckpoint(pt.id)}
                  className="w-full text-left px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    {pt.checked ? (
                      <CheckSquare className="w-5 h-5 text-emerald-600 shrink-0" />
                    ) : (
                      <Square className="w-5 h-5 text-slate-400 shrink-0" />
                    )}
                    <div>
                      <p className="text-sm font-semibold text-[#0B1F3A]">{pt.checkpointName}</p>
                      <p className="text-xs text-slate-500">Zone: {pt.zone} · Scheduled {pt.scheduledTime}</p>
                    </div>
                  </div>
                  <div className="text-right text-xs font-mono">
                    {pt.checked ? (
                      <span className="text-emerald-700 font-semibold">Verified {pt.checkedAt} ({pt.checkedBy})</span>
                    ) : (
                      <span className="text-amber-700">Pending Round</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}

          {subTab === 'handover' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <SecondaryButton onClick={() => setHandoverOpen(true)}>
                  <Plus className="w-4 h-4" /> Record Shift Handover
                </SecondaryButton>
              </div>
              <div className="space-y-3">
                {scopedHandovers.map((ho) => (
                  <div key={ho.id} className="bg-white border border-slate-200 rounded-xl p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 text-xs">
                      <span className="font-mono font-semibold text-[#0B1F3A]">
                        {ho.date} · {ho.fromShift} → {ho.toShift}
                      </span>
                      <span className="text-emerald-700 font-semibold">
                        Keys Verified: {ho.keysVerified ? 'Yes' : 'Pending'} · {ho.walkieTalkiesCount} Walkie-Talkies
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-slate-700">{ho.notes}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      Handed over by <strong>{ho.handedOverBy}</strong> · Received by <strong>{ho.receivedBy}</strong>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Log Incident Modal */}
      <Modal open={incidentOpen} onClose={() => setIncidentOpen(false)} title="Log Security Incident">
        <form onSubmit={handleLogIncident} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Location</FieldLabel>
              <input className={INPUT_CLS} required value={incForm.location} onChange={(e) => setIncForm({ ...incForm, location: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Severity</FieldLabel>
              <select className={INPUT_CLS} value={incForm.severity} onChange={(e) => setIncForm({ ...incForm, severity: e.target.value as 'Low' | 'Medium' | 'High' })}>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>Incident Summary</FieldLabel>
              <textarea rows={3} required className={INPUT_CLS} value={incForm.summary} onChange={(e) => setIncForm({ ...incForm, summary: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Immediate Action Taken</FieldLabel>
              <input className={INPUT_CLS} value={incForm.actionTaken} onChange={(e) => setIncForm({ ...incForm, actionTaken: e.target.value })} />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setIncidentOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">
              <AlertTriangle className="w-4 h-4" /> Submit Incident
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Shift Handover Modal */}
      <Modal open={handoverOpen} onClose={() => setHandoverOpen(false)} title="Record Security Shift Handover">
        <form onSubmit={handleLogHandover} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel>Outgoing Shift</FieldLabel>
              <input className={INPUT_CLS} value={hoForm.fromShift} onChange={(e) => setHoForm({ ...hoForm, fromShift: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Incoming Shift</FieldLabel>
              <input className={INPUT_CLS} value={hoForm.toShift} onChange={(e) => setHoForm({ ...hoForm, toShift: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Handed Over By</FieldLabel>
              <input className={INPUT_CLS} value={hoForm.handedOverBy} onChange={(e) => setHoForm({ ...hoForm, handedOverBy: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Received By</FieldLabel>
              <input className={INPUT_CLS} value={hoForm.receivedBy} onChange={(e) => setHoForm({ ...hoForm, receivedBy: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>Handover Briefing Notes</FieldLabel>
              <textarea rows={3} required className={INPUT_CLS} value={hoForm.notes} onChange={(e) => setHoForm({ ...hoForm, notes: e.target.value })} placeholder="Key status, pending contractor visits, camera alerts..." />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setHandoverOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Save Handover</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
