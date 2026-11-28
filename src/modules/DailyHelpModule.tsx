import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  LogIn,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { DailyHelpCategory } from '../types/models';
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

const DAILY_HELP_CATEGORIES: DailyHelpCategory[] = [
  'Maid',
  'Cook',
  'Driver',
  'Nanny / Babysitter',
  'Car Cleaner',
  'Milkman',
  'Newspaper',
  'Gardener',
  'Ironing / Laundry',
  'Tuition Teacher',
];

export function DailyHelpModule() {
  const {
    activeUser,
    capabilities,
    scopedDailyHelp,
    scopedFlats,
    saveDailyHelp,
    toggleDailyHelpEntry,
    assignFlatToDailyHelp,
    rateDailyHelp,
    deleteDailyHelp,
    requestConfirm,
  } = useSociety();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [presenceFilter, setPresenceFilter] = useState<'ALL' | 'Inside' | 'Outside'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    name: '',
    category: 'Maid' as DailyHelpCategory,
    phone: '+91 ',
    assignedFlatsText: activeUser.flatNumber ?? '',
    idProofType: 'Aadhaar' as 'Aadhaar' | 'Voter ID' | 'Driving License' | 'Police Clearance',
    policeVerified: true,
    monthlySalaryNote: '',
  });

  const canManageStaff =
    capabilities.canManageSecurity ||
    activeUser.role === 'Security Guard' ||
    activeUser.role === 'Platform Super Admin';

  const filtered = useMemo(() => {
    return scopedDailyHelp.filter((s) => {
      if (presenceFilter !== 'ALL' && s.insideStatus !== presenceFilter) return false;
      if (catFilter !== 'ALL' && s.category !== catFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.passCode.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.assignedFlats.some((f) => f.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [scopedDailyHelp, presenceFilter, catFilter, search]);

  const insideCount = scopedDailyHelp.filter((s) => s.insideStatus === 'Inside').length;
  const verifiedCount = scopedDailyHelp.filter((s) => s.policeVerified).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const flats = form.assignedFlatsText
      .split(',')
      .map((f) => f.trim().toUpperCase())
      .filter(Boolean);

    saveDailyHelp({
      name: form.name.trim(),
      category: form.category,
      phone: form.phone.trim(),
      assignedFlats: flats,
      idProofType: form.idProofType,
      policeVerified: form.policeVerified,
      rating: 5,
      ratingCount: 0,
      insideStatus: 'Outside',
      attendanceDaysThisMonth: 0,
      monthlySalaryNote: form.monthlySalaryNote.trim() || undefined,
      status: 'Active',
    });

    setForm({
      name: '',
      category: 'Maid',
      phone: '+91 ',
      assignedFlatsText: activeUser.flatNumber ?? '',
      idProofType: 'Aadhaar',
      policeVerified: true,
      monthlySalaryNote: '',
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Help & Domestic Staff"
        subtitle={`${insideCount} Inside Campus Now · ${verifiedCount} Verified Profiles · Live Gate Attendance & Passcodes`}
        actions={
          canManageStaff ? (
            <PrimaryButton onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" /> Register Daily Help
            </PrimaryButton>
          ) : undefined
        }
      />

      {/* Compact Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Staff Registered</div>
          <div className="mt-1.5 text-2xl font-bold text-[#0A192F] dark:text-white tabular-nums font-display">
            {scopedDailyHelp.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Across {DAILY_HELP_CATEGORIES.length} service categories</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Inside Campus Now</div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums font-display">
            {insideCount}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Real-time gate check-in</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Police / ID Verified</div>
          <div className="mt-1.5 text-2xl font-bold text-teal-700 dark:text-teal-400 tabular-nums font-display">
            {verifiedCount}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {scopedDailyHelp.length > 0 ? Math.round((verifiedCount / scopedDailyHelp.length) * 100) : 0}% verification rate
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Monthly Gate Entries</div>
          <div className="mt-1.5 text-2xl font-bold text-[#0A192F] dark:text-white tabular-nums font-display">
            {scopedDailyHelp.reduce((sum, s) => sum + (s.attendanceDaysThisMonth || 0), 0)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Logged via 6-digit passcodes</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${INPUT_CLS} pl-9`}
              placeholder="Search staff name, 6-digit gate passcode, or flat..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="h-10 px-3 text-xs font-medium bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
          >
            <option value="ALL">All Categories</option>
            {DAILY_HELP_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <SegmentedControl
          value={presenceFilter}
          onChange={setPresenceFilter}
          options={[
            { value: 'ALL', label: 'All Daily Help', count: scopedDailyHelp.length },
            { value: 'Inside', label: 'Inside Campus', count: insideCount },
            { value: 'Outside', label: 'Outside', count: scopedDailyHelp.length - insideCount },
          ]}
        />
      </div>

      {/* Staff Directory Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No daily help profiles registered yet"
          description="Register maids, cooks, drivers, nannies, milkmen, and car cleaners to issue 6-digit gate passcodes and track daily attendance."
          action={
            canManageStaff ? (
              <PrimaryButton onClick={() => setModalOpen(true)}>
                <Plus className="w-4 h-4" /> Register First Daily Help
              </PrimaryButton>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((staff) => {
            const myFlat = activeUser.flatNumber || scopedFlats[0]?.flatNumber || '';
            const worksInMyFlat = myFlat ? staff.assignedFlats.includes(myFlat.toUpperCase()) : false;

            return (
              <div
                key={staff.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-bold text-[#0A192F] dark:text-white truncate">
                        {staff.name}
                      </h3>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-teal-700 dark:text-teal-400">{staff.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                          Pass {staff.passCode}
                        </span>
                      </div>
                    </div>
                    <StatusText
                      label={staff.insideStatus}
                      tone={staff.insideStatus === 'Inside' ? 'positive' : 'neutral'}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs border-y border-slate-100 dark:border-slate-800 py-3">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Attendance</span>
                      <span className="font-mono tabular-nums font-semibold text-[#0A192F] dark:text-white">
                        {staff.attendanceDaysThisMonth} days this month
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Verification</span>
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                        {staff.policeVerified ? (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Verified ({staff.idProofType})
                          </>
                        ) : (
                          <span>Pending ({staff.idProofType})</span>
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Last Entry / Exit</span>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        In {staff.lastEntryTime || '—'} · Out {staff.lastExitTime || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Resident Rating</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-amber-600 dark:text-amber-400">
                        <Star className="w-3.5 h-3.5 fill-current" /> {staff.rating.toFixed(1)} ({staff.ratingCount})
                      </span>
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="text-slate-500 dark:text-slate-400">Assigned Flats: </span>
                    <span className="font-mono">
                      {staff.assignedFlats.length > 0 ? staff.assignedFlats.join(', ') : 'Available for hire'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2">
                    {canManageStaff && (
                      <AccentButton
                        onClick={() => toggleDailyHelpEntry(staff.id)}
                        className="!px-3 !py-1.5 !min-h-[36px] !text-xs"
                      >
                        {staff.insideStatus === 'Inside' ? (
                          <>
                            <LogOut className="w-3.5 h-3.5" /> Mark Exit
                          </>
                        ) : (
                          <>
                            <LogIn className="w-3.5 h-3.5" /> Check In
                          </>
                        )}
                      </AccentButton>
                    )}

                    {myFlat && (
                      <SecondaryButton
                        onClick={() => assignFlatToDailyHelp(staff.id, myFlat)}
                        className="!px-3 !py-1.5 !min-h-[36px] !text-xs"
                      >
                        {worksInMyFlat ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> My Flat ({myFlat})
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3.5 h-3.5" /> Add to {myFlat}
                          </>
                        )}
                      </SecondaryButton>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => rateDailyHelp(staff.id, 5)}
                      title="Give 5-star resident rating"
                      className="px-2 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-md cursor-pointer"
                    >
                      Rate 5★
                    </button>
                    {capabilities.canManageSecurity && (
                      <button
                        type="button"
                        onClick={() =>
                          requestConfirm({
                            title: `Remove ${staff.name}?`,
                            description: 'This removes their gate passcode and daily help record from Cloud Firestore.',
                            confirmLabel: 'Remove Profile',
                            destructive: true,
                            onConfirm: () => deleteDailyHelp(staff.id),
                          })
                        }
                        aria-label={`Delete ${staff.name}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Register Staff Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Register Daily Help / Domestic Staff"
        subtitle="Generates a unique 6-digit gate passcode for attendance & campus entry"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Full Name</FieldLabel>
              <input
                className={INPUT_CLS}
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Sunita Devi"
              />
            </div>
            <div>
              <FieldLabel required>Service Category</FieldLabel>
              <select
                className={INPUT_CLS}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as DailyHelpCategory })}
              >
                {DAILY_HELP_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel required>Mobile Number</FieldLabel>
              <input
                className={INPUT_CLS}
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 9876543210"
              />
            </div>
            <div>
              <FieldLabel required>ID Proof Type</FieldLabel>
              <select
                className={INPUT_CLS}
                value={form.idProofType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    idProofType: e.target.value as typeof form.idProofType,
                  })
                }
              >
                <option value="Aadhaar">Aadhaar Card</option>
                <option value="Police Clearance">Police Clearance Certificate</option>
                <option value="Voter ID">Voter ID</option>
                <option value="Driving License">Driving License</option>
              </select>
            </div>
            <div>
              <FieldLabel>Assigned Flats (comma separated)</FieldLabel>
              <input
                className={INPUT_CLS}
                value={form.assignedFlatsText}
                onChange={(e) => setForm({ ...form, assignedFlatsText: e.target.value })}
                placeholder="A-101, A-204, B-302"
              />
            </div>
            <div>
              <FieldLabel>Monthly Wage / Shift Note (Optional)</FieldLabel>
              <input
                className={INPUT_CLS}
                value={form.monthlySalaryNote}
                onChange={(e) => setForm({ ...form, monthlySalaryNote: e.target.value })}
                placeholder="Morning 7 AM – 11 AM"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={form.policeVerified}
              onChange={(e) => setForm({ ...form, policeVerified: e.target.checked })}
              className="w-4 h-4 accent-teal-600 rounded"
            />
            <span>Police / KYC document verified at society gate office</span>
          </label>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Issue 6-Digit Gate Pass</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
