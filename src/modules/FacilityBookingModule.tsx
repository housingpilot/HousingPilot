import React, { useState } from 'react';
import { CalendarCheck, CheckCircle2, Plus, XCircle } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { formatDate, formatINR } from '../lib/formatters';
import { FacilityType } from '../types/models';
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

const CLUBHOUSE_IMAGE = '/src/assets/images/facility_clubhouse_1795720938540.jpg';

const FACILITIES: Array<{ name: FacilityType; capacity: string; rate: number; description: string }> = [
  { name: 'Community Hall', capacity: '120 Guests', rate: 5000, description: 'Air-conditioned banquet hall with AV & pantry' },
  { name: 'Clubhouse Lounge', capacity: '40 Guests', rate: 2500, description: 'Indoor lounge & board games terrace' },
  { name: 'Swimming Pool', capacity: '20 Swimmers', rate: 500, description: 'Temperature-maintained pool guest pass slots' },
  { name: 'Badminton & Tennis Court', capacity: '4 Players', rate: 300, description: 'Floodlit synthetic indoor court' },
  { name: 'Terrace Garden Lawn', capacity: '100 Guests', rate: 6500, description: 'Open-air landscaped evening venue' },
];

const TIME_SLOTS = [
  '07:00 AM – 09:00 AM',
  '10:00 AM – 02:00 PM',
  '05:00 PM – 10:00 PM',
  '06:00 PM – 08:00 PM',
];

export function FacilityBookingModule() {
  const {
    activeUser,
    capabilities,
    scopedBookings,
    scopedFlats,
    addFacilityBooking,
    updateBookingStatus,
  } = useSociety();

  const [selectedFacility, setSelectedFacility] = useState<FacilityType>('Community Hall');
  const [checkDate, setCheckDate] = useState('2026-11-28');
  const [imgError, setImgError] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    facility: 'Community Hall' as FacilityType,
    flatNumber: activeUser.flatNumber ?? scopedFlats[0]?.flatNumber ?? 'A-101',
    residentName: activeUser.name,
    date: '2026-11-28',
    timeSlot: TIME_SLOTS[1],
    guestsCount: 30,
    purpose: '',
  });

  const isSlotTaken = (facility: FacilityType, date: string, slot: string) =>
    scopedBookings.find(
      (b) =>
        b.facility === facility &&
        b.date === date &&
        b.timeSlot === slot &&
        b.status !== 'Rejected' &&
        b.status !== 'Cancelled'
    );

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    setConflictMsg(null);
    const facMeta = FACILITIES.find((f) => f.name === form.facility);
    const res = addFacilityBooking({
      ...form,
      charges: facMeta?.rate ?? 1000,
      status: capabilities.canApproveFacilities ? 'Approved' : 'Pending',
    });
    if (!res.ok) {
      setConflictMsg(res.error ?? 'Selected slot is unavailable.');
      return;
    }
    setModalOpen(false);
    setForm({ ...form, purpose: '' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Facility Booking"
        subtitle="Community Hall, Clubhouse, Swimming Pool & Sports Courts · Automatic Double-Booking Prevention"
        actions={
          <PrimaryButton
            onClick={() => {
              setConflictMsg(null);
              setForm({
                ...form,
                facility: selectedFacility,
                date: checkDate,
              });
              setModalOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            Book Facility
          </PrimaryButton>
        }
      />

      {/* Facility Visual Banner & Live Slot Availability Checker */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 relative min-h-[220px] bg-[#0B1F3A]">
          {!imgError ? (
            <img
              src={CLUBHOUSE_IMAGE}
              alt="Residential community clubhouse and swimming pool deck"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-teal-300">
              <CalendarCheck className="w-10 h-10" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1F3A]/85 via-[#0B1F3A]/20 to-transparent flex flex-col justify-end p-5 text-white">
            <h2 className="text-lg font-bold">Amenities & Common Areas</h2>
            <p className="text-xs text-slate-200 mt-0.5">
              Select a venue and date to inspect real-time slot availability before booking.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="flex-1">
              <FieldLabel>Check Availability for Amenity</FieldLabel>
              <select
                className={INPUT_CLS}
                value={selectedFacility}
                onChange={(e) => setSelectedFacility(e.target.value as FacilityType)}
              >
                {FACILITIES.map((f) => (
                  <option key={f.name} value={f.name}>
                    {f.name} ({formatINR(f.rate)} · {f.capacity})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel>Date</FieldLabel>
              <input type="date" className={INPUT_CLS} value={checkDate} onChange={(e) => setCheckDate(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {TIME_SLOTS.map((slot) => {
              const taken = isSlotTaken(selectedFacility, checkDate, slot);
              return (
                <button
                  key={slot}
                  type="button"
                  disabled={Boolean(taken)}
                  onClick={() => {
                    setConflictMsg(null);
                    setForm({ ...form, facility: selectedFacility, date: checkDate, timeSlot: slot });
                    setModalOpen(true);
                  }}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    taken
                      ? 'bg-slate-50 border-slate-200 opacity-75 cursor-not-allowed'
                      : 'bg-white border-teal-200 hover:border-teal-600 hover:bg-teal-50/40 cursor-pointer'
                  }`}
                >
                  <div className="font-mono text-xs font-bold text-[#0B1F3A]">{slot}</div>
                  <div className={`text-xs mt-1 ${taken ? 'text-red-700 font-medium' : 'text-emerald-700 font-semibold'}`}>
                    {taken ? `Reserved · Flat ${taken.flatNumber} (${taken.status})` : 'Available — Click to Book'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Booking Register Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-bold text-[#0B1F3A]">Booking Calendar & Approval Queue</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-3 px-4">Booking ID</th>
                <th className="py-3 px-4">Facility & Slot</th>
                <th className="py-3 px-4">Flat & Resident</th>
                <th className="py-3 px-4">Purpose</th>
                <th className="py-3 px-4 text-right">Charges</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedBookings.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#0B1F3A]">{b.bookingCode}</td>
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-slate-900">{b.facility}</div>
                    <div className="text-xs font-mono text-slate-500">
                      {formatDate(b.date)} · {b.timeSlot}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <span className="font-mono font-bold text-[#0B1F3A]">{b.flatNumber}</span>
                    <span className="mx-1.5 text-slate-400">·</span>
                    <span>{b.residentName}</span>
                    <div className="text-slate-500">{b.guestsCount} guests</div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-700">{b.purpose}</td>
                  <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">{formatINR(b.charges)}</td>
                  <td className="py-3.5 px-4">
                    <StatusText label={b.status} tone={toneForStatus(b.status)} />
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    {capabilities.canApproveFacilities && b.status === 'Pending' && (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateBookingStatus(b.id, 'Approved')}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => updateBookingStatus(b.id, 'Rejected')}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    )}
                    {b.status === 'Approved' && (
                      <button
                        type="button"
                        onClick={() => updateBookingStatus(b.id, 'Cancelled')}
                        className="text-xs text-slate-500 hover:text-red-600 cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Booking Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Reserve Society Facility">
        <form onSubmit={handleBook} className="space-y-4">
          {conflictMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 font-medium">
              Conflict Prevention: {conflictMsg}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Facility</FieldLabel>
              <select className={INPUT_CLS} value={form.facility} onChange={(e) => setForm({ ...form, facility: e.target.value as FacilityType })}>
                {FACILITIES.map((f) => <option key={f.name} value={f.name}>{f.name} ({formatINR(f.rate)})</option>)}
              </select>
            </div>
            <div>
              <FieldLabel required>Booking Date</FieldLabel>
              <input type="date" className={INPUT_CLS} required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Time Slot</FieldLabel>
              <select className={INPUT_CLS} value={form.timeSlot} onChange={(e) => setForm({ ...form, timeSlot: e.target.value })}>
                {TIME_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel required>Flat Number</FieldLabel>
              <select
                className={INPUT_CLS}
                disabled={capabilities.isResidentScoped && Boolean(activeUser.flatNumber)}
                value={form.flatNumber}
                onChange={(e) => setForm({ ...form, flatNumber: e.target.value })}
              >
                {scopedFlats.map((f) => <option key={f.id} value={f.flatNumber}>{f.flatNumber}</option>)}
              </select>
            </div>
            <div>
              <FieldLabel required>Resident Name</FieldLabel>
              <input className={INPUT_CLS} required value={form.residentName} onChange={(e) => setForm({ ...form, residentName: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Expected Guests</FieldLabel>
              <input type="number" min={1} max={150} className={INPUT_CLS} value={form.guestsCount} onChange={(e) => setForm({ ...form, guestsCount: Number(e.target.value) })} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel required>Event / Purpose</FieldLabel>
              <input className={INPUT_CLS} required value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="e.g., Family gathering, Sports practice" />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Confirm Reservation</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
