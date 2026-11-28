import React, { useMemo, useState } from 'react';
import { Copy, Download, Printer } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { copyToClipboard, exportToCsv, formatDate, formatINR, maskPhone } from '../lib/formatters';
import { PageHeader, PrimaryButton, SecondaryButton } from '../components/ui/Primitives';

type ReportId =
  | 'residents'
  | 'occupancy'
  | 'complaints'
  | 'vendors'
  | 'assets'
  | 'amc'
  | 'pm'
  | 'visitors'
  | 'collection'
  | 'expenditure'
  | 'bookings';

const REPORT_CATALOG: Array<{ id: ReportId; title: string; category: string }> = [
  { id: 'residents', title: 'Resident Directory Report', category: 'Community' },
  { id: 'occupancy', title: 'Flat Occupancy Report', category: 'Community' },
  { id: 'complaints', title: 'Complaints & SLA Report', category: 'Operations' },
  { id: 'vendors', title: 'Vendor Performance Report', category: 'Operations' },
  { id: 'assets', title: 'Asset Inventory Register', category: 'Infrastructure' },
  { id: 'amc', title: 'AMC Expiry & Renewal Report', category: 'Infrastructure' },
  { id: 'pm', title: 'Preventive Maintenance Log', category: 'Infrastructure' },
  { id: 'visitors', title: 'Visitor Gate Records', category: 'Security' },
  { id: 'collection', title: 'Maintenance Collection Report', category: 'Finance' },
  { id: 'expenditure', title: 'Society Expenditure Register', category: 'Finance' },
  { id: 'bookings', title: 'Facility Bookings Summary', category: 'Amenities' },
];

export function ReportsModule() {
  const {
    activeSociety,
    capabilities,
    scopedResidents,
    scopedFlats,
    scopedComplaints,
    scopedVendors,
    scopedAssets,
    scopedAmcs,
    scopedPMs,
    scopedVisitors,
    scopedInvoices,
    scopedTransactions,
    scopedBookings,
    notify,
  } = useSociety();

  const [activeReport, setActiveReport] = useState<ReportId>('occupancy');

  const reportData = useMemo((): {
    title: string;
    summary: string;
    headers: string[];
    rows: (string | number)[][];
  } => {
    switch (activeReport) {
      case 'residents':
        return {
          title: 'Resident Directory Report',
          summary: `${scopedResidents.length} active residents registered in ${activeSociety.name}`,
          headers: ['Flat', 'Resident Name', 'Status', 'Phone', 'Family', 'Move-In Date'],
          rows: scopedResidents.map((r) => [
            r.flatNumber,
            r.name,
            r.status,
            capabilities.canViewResidentPII ? r.phone : maskPhone(r.phone),
            r.familyMembers,
            formatDate(r.occupancyStartDate),
          ]),
        };
      case 'occupancy': {
        const occ = scopedFlats.filter((f) => f.occupancyStatus !== 'Vacant').length;
        return {
          title: 'Flat Occupancy Report',
          summary: `${occ}/${scopedFlats.length} occupied (${Math.round((occ / Math.max(1, scopedFlats.length)) * 100)}%)`,
          headers: ['Flat', 'Block', 'Config', 'Area (sq.ft)', 'Owner', 'Tenant', 'Status'],
          rows: scopedFlats.map((f) => [
            f.flatNumber, f.blockCode, f.configuration, f.areaSqFt, f.ownerName, f.currentTenantName ?? '—', f.occupancyStatus,
          ]),
        };
      }
      case 'complaints':
        return {
          title: 'Complaints & SLA Report',
          summary: `${scopedComplaints.length} total tickets · ${scopedComplaints.filter((c) => c.status !== 'Resolved' && c.status !== 'Closed').length} open`,
          headers: ['Code', 'Flat', 'Category', 'Priority', 'Title', 'Vendor', 'Due Date', 'Status'],
          rows: scopedComplaints.map((c) => [
            c.complaintCode, c.flatNumber, c.category, c.priority, c.title, c.assignedVendorName ?? 'In-house', formatDate(c.dueDate), c.status,
          ]),
        };
      case 'vendors':
        return {
          title: 'Vendor Performance Report',
          summary: `${scopedVendors.length} agencies · Total annual contract value ${formatINR(scopedVendors.reduce((s, v) => s + v.contractValue, 0))}`,
          headers: ['Code', 'Vendor Name', 'Category', 'SLA Rating', 'Tasks Done', 'Contract Value', 'Status'],
          rows: scopedVendors.map((v) => [
            v.vendorCode, v.name, v.category, `${v.slaRating}/5`, `${v.tasksCompleted}/${v.tasksTotal}`, formatINR(v.contractValue), v.status,
          ]),
        };
      case 'assets':
        return {
          title: 'Asset Inventory Register',
          summary: `${scopedAssets.length} tracked infrastructure assets across society blocks`,
          headers: ['Asset ID', 'Asset Name', 'Category', 'Location', 'Serial No.', 'AMC Expiry', 'Status'],
          rows: scopedAssets.map((a) => [
            a.assetCode, a.name, a.category, a.location, a.serialNumber, formatDate(a.amcExpiry), a.status,
          ]),
        };
      case 'amc':
        return {
          title: 'AMC Expiry & Renewal Report',
          summary: `${scopedAmcs.length} active/tracked contracts · Total annual commitment ${formatINR(scopedAmcs.reduce((s, a) => s + a.annualValue, 0))}`,
          headers: ['Contract', 'Service', 'Vendor', 'Assets', 'End Date', 'Annual Value', 'Status'],
          rows: scopedAmcs.map((a) => [
            a.contractCode, a.serviceCategory, a.vendorName, a.coveredAssetsCount, formatDate(a.endDate), formatINR(a.annualValue), a.status,
          ]),
        };
      case 'pm':
        return {
          title: 'Preventive Maintenance Compliance Log',
          summary: `${scopedPMs.length} recurring schedules · ${scopedPMs.filter((p) => p.status === 'Overdue').length} overdue`,
          headers: ['Code', 'Schedule', 'Frequency', 'Vendor', 'Next Due', 'Visits', 'Status'],
          rows: scopedPMs.map((p) => [
            p.scheduleCode, p.title, p.frequency, p.vendorName, formatDate(p.nextDueDate), p.visitsLogged, p.status,
          ]),
        };
      case 'visitors':
        return {
          title: 'Visitor Gate Records',
          summary: `${scopedVisitors.length} logged gate passes (${scopedVisitors.filter((v) => v.status === 'Inside').length} currently inside)`,
          headers: ['Pass Code', 'Visitor', 'Flat', 'Category', 'Vehicle', 'Entry', 'Exit', 'Status'],
          rows: scopedVisitors.map((v) => [
            v.passCode, v.visitorName, v.visitingFlat, v.category, v.vehicleNumber ?? '—', v.entryTime ?? 'Expected', v.exitTime ?? '—', v.status,
          ]),
        };
      case 'collection':
        return {
          title: 'Maintenance Collection Report',
          summary: `Collected ${formatINR(scopedInvoices.reduce((s, i) => s + i.amountPaid, 0))} of ${formatINR(scopedInvoices.reduce((s, i) => s + i.totalAmount, 0))} billed`,
          headers: ['Invoice', 'Flat', 'Resident', 'Month', 'Billed', 'Paid', 'Balance', 'Status'],
          rows: scopedInvoices.map((i) => [
            i.invoiceNumber, i.flatNumber, i.residentName, i.billingMonth, formatINR(i.totalAmount), formatINR(i.amountPaid), formatINR(i.totalAmount - i.amountPaid), i.status,
          ]),
        };
      case 'expenditure': {
        const exp = scopedTransactions.filter((t) => t.type === 'Expense');
        return {
          title: 'Society Expenditure Register',
          summary: `${exp.length} expense vouchers totaling ${formatINR(exp.reduce((s, t) => s + t.amount, 0))}`,
          headers: ['Voucher', 'Date', 'Category', 'Party', 'Account', 'Amount', 'Approved By'],
          rows: exp.map((t) => [
            t.voucherNumber, formatDate(t.date), t.category, t.partyName, t.accountName, formatINR(t.amount), t.approvedBy,
          ]),
        };
      }
      case 'bookings':
      default:
        return {
          title: 'Facility Bookings Summary',
          summary: `${scopedBookings.length} bookings · Total revenue ${formatINR(scopedBookings.reduce((s, b) => s + b.charges, 0))}`,
          headers: ['Code', 'Facility', 'Flat', 'Resident', 'Date', 'Slot', 'Charges', 'Status'],
          rows: scopedBookings.map((b) => [
            b.bookingCode, b.facility, b.flatNumber, b.residentName, formatDate(b.date), b.timeSlot, formatINR(b.charges), b.status,
          ]),
        };
    }
  }, [
    activeReport,
    activeSociety.name,
    capabilities.canViewResidentPII,
    scopedResidents,
    scopedFlats,
    scopedComplaints,
    scopedVendors,
    scopedAssets,
    scopedAmcs,
    scopedPMs,
    scopedVisitors,
    scopedInvoices,
    scopedTransactions,
    scopedBookings,
  ]);

  const handleExport = () => {
    exportToCsv(`housingpilot_${activeReport}_report.csv`, reportData.headers, reportData.rows);
    notify('success', `${reportData.title} exported`, `${reportData.rows.length} rows downloaded as CSV.`);
  };

  const handleCopy = async () => {
    const text = [
      `${activeSociety.name} — ${reportData.title}`,
      reportData.summary,
      '',
      reportData.headers.join('\t'),
      ...reportData.rows.slice(0, 25).map((r) => r.join('\t')),
    ].join('\n');
    await copyToClipboard(text);
    notify('success', 'Report table copied to clipboard');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Export Center"
        subtitle="11 export-ready operational, compliance, and financial reports scoped to the active society"
        actions={
          <div className="flex flex-wrap gap-2 no-print">
            <SecondaryButton onClick={handleCopy}>
              <Copy className="w-4 h-4" /> Copy Table
            </SecondaryButton>
            <SecondaryButton onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Print View
            </SecondaryButton>
            <PrimaryButton onClick={handleExport}>
              <Download className="w-4 h-4" /> Export CSV
            </PrimaryButton>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Report Selector Sidebar */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold text-[#0B1F3A]">
            Available Reports (11)
          </div>
          <div className="divide-y divide-slate-100">
            {REPORT_CATALOG.map((rep) => {
              const active = activeReport === rep.id;
              return (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => setActiveReport(rep.id)}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                    active ? 'bg-[#0B1F3A] text-white' : 'hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  <div className="text-xs font-semibold">{rep.title}</div>
                  <div className={`text-[11px] mt-0.5 ${active ? 'text-teal-300' : 'text-slate-500'}`}>
                    {rep.category}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Export-Ready Preview Sheet */}
        <div className="lg:col-span-9 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-mono text-teal-700">{activeSociety.name} · Generated 26 Nov 2026</p>
              <h2 className="text-lg font-bold text-[#0B1F3A] mt-0.5">{reportData.title}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{reportData.summary}</p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              {reportData.rows.length} rows
            </span>
          </div>
          <div className="overflow-x-auto max-h-[600px]">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600 sticky top-0">
                <tr>
                  {reportData.headers.map((h) => (
                    <th key={h} className="py-3 px-3.5 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.rows.slice(0, 60).map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {row.map((cell, ci) => (
                      <td key={ci} className="py-2.5 px-3.5 text-slate-700 tabular-nums whitespace-nowrap max-w-[240px] truncate">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {reportData.rows.length > 60 && (
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-xs text-slate-500">
              Previewing first 60 of {reportData.rows.length} rows. Click <strong>Export CSV</strong> for the complete dataset.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
