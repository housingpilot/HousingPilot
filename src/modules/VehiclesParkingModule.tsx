import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Car,
  Plus,
  Search,
  Trash2,
  Zap,
} from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { SocietyVehicle } from '../types/models';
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

export function VehiclesParkingModule() {
  const {
    activeUser,
    capabilities,
    scopedVehicles,
    scopedFlats,
    saveVehicle,
    flagWrongParking,
    deleteVehicle,
    requestConfirm,
  } = useSociety();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'EV' | '4-Wheeler' | '2-Wheeler'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [alertTarget, setAlertTarget] = useState<SocietyVehicle | null>(null);
  const [alertNote, setAlertNote] = useState('');

  const [form, setForm] = useState({
    registrationNumber: '',
    vehicleType: '4-Wheeler' as SocietyVehicle['vehicleType'],
    makeModel: '',
    color: 'Silver',
    flatNumber: activeUser.flatNumber ?? scopedFlats[0]?.flatNumber ?? 'A-101',
    ownerName: activeUser.name,
    parkingSlot: 'B1-101',
    rfidTagCode: '',
    evChargingEnabled: false,
    stickerStatus: 'Issued' as SocietyVehicle['stickerStatus'],
  });

  const canManageVehicles =
    capabilities.canManageSecurity ||
    capabilities.canManageFlats ||
    activeUser.role === 'Security Guard' ||
    activeUser.role === 'Platform Super Admin';

  const filtered = useMemo(() => {
    return scopedVehicles.filter((v) => {
      if (typeFilter === 'EV' && !v.vehicleType.startsWith('EV') && !v.evChargingEnabled) return false;
      if (typeFilter === '4-Wheeler' && v.vehicleType !== '4-Wheeler' && v.vehicleType !== 'EV 4-Wheeler') return false;
      if (typeFilter === '2-Wheeler' && v.vehicleType !== '2-Wheeler' && v.vehicleType !== 'EV 2-Wheeler') return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          v.registrationNumber.toLowerCase().includes(q) ||
          v.flatNumber.toLowerCase().includes(q) ||
          v.parkingSlot.toLowerCase().includes(q) ||
          v.makeModel.toLowerCase().includes(q) ||
          v.rfidTagCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [scopedVehicles, typeFilter, search]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveVehicle({
      registrationNumber: form.registrationNumber.trim().toUpperCase(),
      vehicleType: form.vehicleType,
      makeModel: form.makeModel.trim(),
      color: form.color.trim(),
      flatNumber: form.flatNumber.trim().toUpperCase(),
      ownerName: form.ownerName.trim(),
      parkingSlot: form.parkingSlot.trim().toUpperCase(),
      rfidTagCode: form.rfidTagCode.trim().toUpperCase() || `RFID-${Math.floor(10000 + Math.random() * 90000)}`,
      evChargingEnabled: form.evChargingEnabled || form.vehicleType.startsWith('EV'),
      stickerStatus: form.stickerStatus,
      wrongParkingAlertsCount: 0,
    });
    setModalOpen(false);
    setForm((prev) => ({ ...prev, registrationNumber: '', makeModel: '', rfidTagCode: '' }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vehicles & Smart Parking"
        subtitle="FASTag / RFID Boom Barrier Decals · EV Charging Bays · Privacy-Safe Wrong-Parking Lookup & Alert"
        actions={
          canManageVehicles ? (
            <PrimaryButton onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" /> Register Vehicle
            </PrimaryButton>
          ) : undefined
        }
      />

      {/* Parking KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Registered Vehicles</div>
          <div className="mt-1.5 text-2xl font-bold text-[#0A192F] dark:text-white tabular-nums font-display">
            {scopedVehicles.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Linked to resident flats</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">RFID / Stickers Active</div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums font-display">
            {scopedVehicles.filter((v) => v.stickerStatus === 'Issued').length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Boom barrier automated entry</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">EV Charging Enabled</div>
          <div className="mt-1.5 text-2xl font-bold text-teal-700 dark:text-teal-400 tabular-nums font-display">
            {scopedVehicles.filter((v) => v.evChargingEnabled || v.vehicleType.startsWith('EV')).length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Metered EV bay access</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Wrong-Parking Alerts</div>
          <div className="mt-1.5 text-2xl font-bold text-amber-700 dark:text-amber-400 tabular-nums font-display">
            {scopedVehicles.reduce((s, v) => s + (v.wrongParkingAlertsCount || 0), 0)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">No resident phone exposed</div>
        </div>
      </div>

      {/* Wrong Parking Instant Search & Filter */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-lg">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${INPUT_CLS} pl-9`}
              placeholder="Vehicle lookup: enter plate number (e.g. KA01MJ4821), parking slot, or RFID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <SegmentedControl
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'ALL', label: 'All Vehicles', count: scopedVehicles.length },
              {
                value: '4-Wheeler',
                label: 'Cars',
                count: scopedVehicles.filter((v) => v.vehicleType.includes('4-Wheeler')).length,
              },
              {
                value: '2-Wheeler',
                label: 'Two-Wheelers',
                count: scopedVehicles.filter((v) => v.vehicleType.includes('2-Wheeler')).length,
              },
              {
                value: 'EV',
                label: 'EV Bays',
                count: scopedVehicles.filter((v) => v.evChargingEnabled || v.vehicleType.startsWith('EV')).length,
              },
            ]}
          />
        </div>
      </div>

      {/* Vehicle Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No vehicles registered yet"
          description="Add resident 4-wheelers, 2-wheelers, and EVs with RFID decal codes and assigned parking bays to enable instant wrong-parking alerts."
          action={
            canManageVehicles ? (
              <PrimaryButton onClick={() => setModalOpen(true)}>
                <Plus className="w-4 h-4" /> Register First Vehicle
              </PrimaryButton>
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-4">Registration Plate</th>
                  <th className="py-3 px-4">Vehicle & Type</th>
                  <th className="py-3 px-4">Flat & Owner</th>
                  <th className="py-3 px-4">Slot & RFID</th>
                  <th className="py-3 px-4">Sticker Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono text-sm font-bold text-[#0A192F] dark:text-white">
                        {v.registrationNumber}
                      </div>
                      {v.wrongParkingAlertsCount > 0 && (
                        <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                          {v.wrongParkingAlertsCount} alert(s) · {v.lastAlertNote}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <Car className="w-3.5 h-3.5 text-slate-400" />
                        <span>{v.makeModel}</span>
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                        <span>{v.vehicleType}</span>
                        <span>·</span>
                        <span>{v.color}</span>
                        {v.evChargingEnabled && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5 text-teal-700 dark:text-teal-400 font-semibold">
                              <Zap className="w-3 h-3" /> EV Charger
                            </span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <span className="font-mono font-bold text-[#0A192F] dark:text-white">{v.flatNumber}</span>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5">{v.ownerName}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono tabular-nums">
                      <div className="font-semibold text-teal-700 dark:text-teal-400">Slot {v.parkingSlot}</div>
                      <div className="text-slate-500 dark:text-slate-400">{v.rfidTagCode}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusText label={v.stickerStatus} tone={toneForStatus(v.stickerStatus === 'Issued' ? 'Active' : v.stickerStatus)} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setAlertTarget(v);
                            setAlertNote('Blocking driveway / parked in incorrect slot');
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" /> Wrong Parking
                        </button>
                        {capabilities.canManageSecurity && (
                          <button
                            type="button"
                            onClick={() =>
                              requestConfirm({
                                title: `Remove ${v.registrationNumber}?`,
                                description: 'Revokes RFID access and removes this vehicle from Firestore.',
                                confirmLabel: 'Remove Vehicle',
                                destructive: true,
                                onConfirm: () => deleteVehicle(v.id),
                              })
                            }
                            aria-label={`Delete ${v.registrationNumber}`}
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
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

      {/* Register Vehicle Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Register Resident Vehicle & RFID Sticker"
        subtitle="Privacy-safe directory — phone numbers are never stored in public vehicle lookup records"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Registration Number</FieldLabel>
              <input
                className={INPUT_CLS}
                required
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                placeholder="KA01MJ4821"
              />
            </div>
            <div>
              <FieldLabel required>Vehicle Type</FieldLabel>
              <select
                className={INPUT_CLS}
                value={form.vehicleType}
                onChange={(e) => setForm({ ...form, vehicleType: e.target.value as SocietyVehicle['vehicleType'] })}
              >
                <option value="4-Wheeler">4-Wheeler</option>
                <option value="2-Wheeler">2-Wheeler</option>
                <option value="EV 4-Wheeler">EV 4-Wheeler</option>
                <option value="EV 2-Wheeler">EV 2-Wheeler</option>
              </select>
            </div>
            <div>
              <FieldLabel required>Make & Model</FieldLabel>
              <input
                className={INPUT_CLS}
                required
                value={form.makeModel}
                onChange={(e) => setForm({ ...form, makeModel: e.target.value })}
                placeholder="Hyundai Creta / Ather 450X"
              />
            </div>
            <div>
              <FieldLabel required>Color</FieldLabel>
              <input
                className={INPUT_CLS}
                required
                value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
              />
            </div>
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
                />
              )}
            </div>
            <div>
              <FieldLabel required>Owner / Resident Name</FieldLabel>
              <input
                className={INPUT_CLS}
                required
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel required>Parking Slot</FieldLabel>
              <input
                className={INPUT_CLS}
                required
                value={form.parkingSlot}
                onChange={(e) => setForm({ ...form, parkingSlot: e.target.value })}
                placeholder="B1-104"
              />
            </div>
            <div>
              <FieldLabel>FASTag / RFID Code (Auto if blank)</FieldLabel>
              <input
                className={INPUT_CLS}
                value={form.rfidTagCode}
                onChange={(e) => setForm({ ...form, rfidTagCode: e.target.value })}
                placeholder="RFID-84219"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.evChargingEnabled}
              onChange={(e) => setForm({ ...form, evChargingEnabled: e.target.checked })}
              className="w-4 h-4 accent-teal-600 rounded"
            />
            <span>Enable EV Charging Bay allocation for this parking slot</span>
          </label>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Save Vehicle</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Wrong Parking Alert Modal */}
      <Modal
        open={Boolean(alertTarget)}
        onClose={() => setAlertTarget(null)}
        title={`Send Wrong-Parking Alert — ${alertTarget?.registrationNumber ?? ''}`}
        subtitle={`Notifies Flat ${alertTarget?.flatNumber ?? ''} and Security Desk privately`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <FieldLabel required>Location / Issue Note</FieldLabel>
            <input
              className={INPUT_CLS}
              value={alertNote}
              onChange={(e) => setAlertNote(e.target.value)}
              placeholder="Parked in visitor bay / blocking Slot B1-102"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <SecondaryButton onClick={() => setAlertTarget(null)}>Cancel</SecondaryButton>
            <AccentButton
              onClick={() => {
                if (alertTarget) {
                  flagWrongParking(alertTarget.id, alertNote);
                  setAlertTarget(null);
                }
              }}
            >
              Send Privacy-Safe Alert
            </AccentButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}
