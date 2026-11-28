import React, { useMemo, useState } from 'react';
import { Copy, CreditCard, FileSpreadsheet, Printer, Receipt } from 'lucide-react';
import { useSociety } from '../context/SocietyContext';
import { apiRequest } from '../lib/apiClient';
import { copyToClipboard, exportToCsv, formatDate, formatINR } from '../lib/formatters';
import { MaintenanceInvoice } from '../types/models';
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

export function MaintenanceBillingModule() {
  const {
    activeSociety,
    activeUser,
    capabilities,
    scopedInvoices,
    generateMonthlyInvoices,
    recordInvoicePayment,
    notify,
  } = useSociety();

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [genModal, setGenModal] = useState(false);
  const [genForm, setGenForm] = useState({
    billingMonth: 'December 2026',
    dueDate: '2026-12-15',
    baseRatePerSqFt: 3.4,
    sinkingFund: 750,
    waterCharge: 600,
    parkingCharge: 400,
  });

  const [payTarget, setPayTarget] = useState<MaintenanceInvoice | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payMode, setPayMode] = useState<NonNullable<MaintenanceInvoice['paymentMode']>>('UPI');
  const [creatingOrder, setCreatingOrder] = useState(false);

  const [receiptTarget, setReceiptTarget] = useState<MaintenanceInvoice | null>(null);

  const roleScoped = useMemo(() => {
    if (capabilities.isResidentScoped && activeUser.flatNumber) {
      return scopedInvoices.filter((i) => i.flatNumber === activeUser.flatNumber);
    }
    return scopedInvoices;
  }, [scopedInvoices, capabilities.isResidentScoped, activeUser.flatNumber]);

  const filtered = useMemo(() => {
    if (statusFilter === 'ALL') return roleScoped;
    return roleScoped.filter((i) => i.status === statusFilter);
  }, [roleScoped, statusFilter]);

  const totalBilled = roleScoped.reduce((s, i) => s + i.totalAmount, 0);
  const totalCollected = roleScoped.reduce((s, i) => s + i.amountPaid, 0);
  const totalOutstanding = Math.max(0, totalBilled - totalCollected);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    generateMonthlyInvoices(
      genForm.billingMonth,
      genForm.dueDate,
      Number(genForm.baseRatePerSqFt),
      Number(genForm.sinkingFund),
      Number(genForm.waterCharge),
      Number(genForm.parkingCharge)
    );
    setGenModal(false);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget || payAmount <= 0) return;
    recordInvoicePayment(payTarget.id, Number(payAmount), payMode);
    setPayTarget(null);
  };

  const handleCopyReceipt = async (inv: MaintenanceInvoice) => {
    const text = [
      `${activeSociety.name} — Maintenance Payment Receipt (DEMO)`,
      `Receipt No: ${inv.receiptNumber ?? 'PENDING'}`,
      `Invoice: ${inv.invoiceNumber} · Billing Month: ${inv.billingMonth}`,
      `Flat: ${inv.flatNumber} · Resident: ${inv.residentName}`,
      `Total Billed: ${formatINR(inv.totalAmount)} · Paid: ${formatINR(inv.amountPaid)}`,
      `Mode: ${inv.paymentMode ?? 'N/A'} · Paid Date: ${formatDate(inv.paidDate)}`,
    ].join('\n');
    await copyToClipboard(text);
    notify('success', 'Receipt copied to clipboard');
  };

  const handleInitiateRazorpayOrder = async (inv: MaintenanceInvoice, balance: number) => {
    setCreatingOrder(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        order: { id: string; amountInr: number; mode: string; linkedAccountId?: string };
      }>('/api/payments/orders', {
        method: 'POST',
        body: {
          domain: 'society_resident_payment',
          societyId: activeSociety.id,
          amountInr: balance,
          referenceId: inv.invoiceNumber,
          notes: { flatNumber: inv.flatNumber, billingMonth: inv.billingMonth },
        },
      });
      notify(
        'success',
        `Razorpay Order Created (${res.order.mode.toUpperCase()})`,
        `Order ${res.order.id} for ${formatINR(res.order.amountInr)} routed to society merchant account. Complete checkout & HMAC verification to mark Paid.`
      );
    } catch (err) {
      notify(
        'error',
        'Razorpay Order Blocked',
        err instanceof Error ? err.message : 'Configure Razorpay credentials & society payment account first.'
      );
    } finally {
      setCreatingOrder(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Maintenance Billing"
        subtitle={`Billing Cycle Day ${activeSociety.billingCycleDay} · Late Fee ${activeSociety.defaultLateFeePercent}% · Razorpay Society Settlement & Ledger`}
        actions={
          <>
            <SecondaryButton
              onClick={() => {
                exportToCsv(
                  'housingpilot_invoices.csv',
                  ['Invoice No', 'Flat', 'Resident', 'Month', 'Total', 'Paid', 'Balance', 'Due Date', 'Status'],
                  filtered.map((i) => [
                    i.invoiceNumber, i.flatNumber, i.residentName, i.billingMonth,
                    i.totalAmount, i.amountPaid, i.totalAmount - i.amountPaid, i.dueDate, i.status,
                  ])
                );
                notify('success', 'Billing register exported as CSV');
              }}
            >
              <FileSpreadsheet className="w-4 h-4" />
              Export CSV
            </SecondaryButton>
            {capabilities.canManageBilling && (
              <PrimaryButton onClick={() => setGenModal(true)}>
                <Receipt className="w-4 h-4" />
                Generate Monthly Bills
              </PrimaryButton>
            )}
          </>
        }
      />

      {/* Billing Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Billed ({roleScoped.length} Invoices)</p>
          <p className="text-2xl font-bold text-[#0B1F3A] mt-1 font-mono tabular-nums">{formatINR(totalBilled)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-emerald-700 font-medium">Collected to Date</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1 font-mono tabular-nums">{formatINR(totalCollected)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-amber-700 font-medium">Outstanding Balance</p>
          <p className="text-2xl font-bold text-amber-700 mt-1 font-mono tabular-nums">{formatINR(totalOutstanding)}</p>
        </div>
      </div>

      <SegmentedControl
        value={statusFilter}
        onChange={setStatusFilter}
        options={[
          { value: 'ALL', label: 'All Invoices', count: roleScoped.length },
          { value: 'Paid', label: 'Paid', count: roleScoped.filter((i) => i.status === 'Paid').length },
          { value: 'Pending', label: 'Pending', count: roleScoped.filter((i) => i.status === 'Pending').length },
          { value: 'Overdue', label: 'Overdue', count: roleScoped.filter((i) => i.status === 'Overdue').length },
          { value: 'Partial', label: 'Partial', count: roleScoped.filter((i) => i.status === 'Partial').length },
        ]}
      />

      {filtered.length === 0 ? (
        <EmptyState title="No invoices in this status" description="Generate monthly invoices or change the active status filter." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Invoice & Cycle</th>
                  <th className="py-3 px-4">Flat & Resident</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Balance</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((inv) => {
                  const balance = Math.max(0, inv.totalAmount - inv.amountPaid);
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono text-xs whitespace-nowrap">
                        <div className="font-bold text-[#0B1F3A]">{inv.invoiceNumber}</div>
                        <div className="font-sans text-slate-500">{inv.billingMonth}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-mono font-bold text-[#0B1F3A]">{inv.flatNumber}</span>
                        <span className="mx-1.5 text-slate-400">·</span>
                        <span className="text-slate-800">{inv.residentName}</span>
                        {inv.lateFee > 0 && (
                          <div className="text-[11px] text-red-600">Includes {formatINR(inv.lateFee)} late fee</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums">{formatINR(inv.totalAmount)}</td>
                      <td className="py-3.5 px-4 text-right font-mono text-emerald-700 tabular-nums">{formatINR(inv.amountPaid)}</td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">{formatINR(balance)}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">{formatDate(inv.dueDate)}</td>
                      <td className="py-3.5 px-4">
                        <StatusText label={inv.status} tone={toneForStatus(inv.status)} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setReceiptTarget(inv)}
                            className="text-xs font-semibold text-slate-600 hover:text-[#0B1F3A] cursor-pointer"
                          >
                            {inv.status === 'Paid' ? 'Receipt' : 'View Bill'}
                          </button>
                          {balance > 0 && (
                            <>
                              <button
                                type="button"
                                disabled={creatingOrder}
                                onClick={() => handleInitiateRazorpayOrder(inv, balance)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1F3A] hover:text-teal-700 cursor-pointer disabled:opacity-50"
                              >
                                <CreditCard className="w-3.5 h-3.5" /> Pay via Razorpay
                              </button>
                              {capabilities.canManageBilling && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPayTarget(inv);
                                    setPayAmount(balance);
                                  }}
                                  className="text-xs font-semibold text-teal-700 hover:text-teal-900 cursor-pointer"
                                >
                                  Record Offline
                                </button>
                              )}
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

      {/* Generate Monthly Maintenance Batch Modal */}
      <Modal
        open={genModal}
        onClose={() => setGenModal(false)}
        title="Generate Monthly Maintenance Invoices"
        subtitle="Configurable charge heads applied across all flats in the active society"
      >
        <form onSubmit={handleGenerate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FieldLabel required>Billing Month</FieldLabel>
              <input className={INPUT_CLS} required value={genForm.billingMonth} onChange={(e) => setGenForm({ ...genForm, billingMonth: e.target.value })} />
            </div>
            <div>
              <FieldLabel required>Due Date</FieldLabel>
              <input type="date" className={INPUT_CLS} required value={genForm.dueDate} onChange={(e) => setGenForm({ ...genForm, dueDate: e.target.value })} />
            </div>
            <div>
              <FieldLabel>Base Maintenance Rate (₹ / sq.ft)</FieldLabel>
              <input type="number" step="0.1" className={INPUT_CLS} value={genForm.baseRatePerSqFt} onChange={(e) => setGenForm({ ...genForm, baseRatePerSqFt: Number(e.target.value) })} />
            </div>
            <div>
              <FieldLabel>Sinking Fund Charge (₹ / flat)</FieldLabel>
              <input type="number" className={INPUT_CLS} value={genForm.sinkingFund} onChange={(e) => setGenForm({ ...genForm, sinkingFund: Number(e.target.value) })} />
            </div>
            <div>
              <FieldLabel>Water & STP Utility Share (₹)</FieldLabel>
              <input type="number" className={INPUT_CLS} value={genForm.waterCharge} onChange={(e) => setGenForm({ ...genForm, waterCharge: Number(e.target.value) })} />
            </div>
            <div>
              <FieldLabel>Parking Maintenance (₹)</FieldLabel>
              <input type="number" className={INPUT_CLS} value={genForm.parkingCharge} onChange={(e) => setGenForm({ ...genForm, parkingCharge: Number(e.target.value) })} />
            </div>
          </div>
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
            <SecondaryButton onClick={() => setGenModal(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Generate Flat-Wise Invoices</PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Record Offline Settlement Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={payTarget ? `Record Offline Settlement — ${payTarget.invoiceNumber}` : ''}
        subtitle="Accountant / Admin manual entry for verified bank, UPI, cheque, or cash receipts."
        maxWidth="max-w-lg"
      >
        {payTarget && (
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs flex justify-between">
              <span>Flat <strong className="font-mono">{payTarget.flatNumber}</strong> ({payTarget.residentName})</span>
              <span className="font-mono font-bold text-[#0B1F3A]">
                Balance: {formatINR(payTarget.totalAmount - payTarget.amountPaid)}
              </span>
            </div>
            <div>
              <FieldLabel required>Payment Amount (INR)</FieldLabel>
              <input
                type="number"
                min={1}
                max={payTarget.totalAmount - payTarget.amountPaid}
                className={INPUT_CLS}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(Number(e.target.value))}
              />
            </div>
            <div>
              <FieldLabel>Settlement Mode</FieldLabel>
              <select
                className={INPUT_CLS}
                value={payMode}
                onChange={(e) => setPayMode(e.target.value as NonNullable<MaintenanceInvoice['paymentMode']>)}
              >
                <option value="UPI">UPI (Direct Society Bank)</option>
                <option value="NEFT / IMPS">NEFT / IMPS</option>
                <option value="Cheque">Cheque</option>
                <option value="Cash">Cash</option>
              </select>
            </div>
            <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
              <SecondaryButton onClick={() => setPayTarget(null)}>Cancel</SecondaryButton>
              <AccentButton type="submit">Record Payment & Issue Receipt</AccentButton>
            </div>
          </form>
        )}
      </Modal>

      {/* Invoice / Receipt View Modal */}
      <Modal
        open={Boolean(receiptTarget)}
        onClose={() => setReceiptTarget(null)}
        title={receiptTarget ? `${receiptTarget.status === 'Paid' ? 'Payment Receipt' : 'Maintenance Invoice'} · ${receiptTarget.invoiceNumber}` : ''}
        maxWidth="max-w-xl"
      >
        {receiptTarget && (
          <div className="space-y-5 text-sm">
            <div className="flex items-start justify-between pb-4 border-b border-slate-200">
              <div>
                <h3 className="font-bold text-[#0B1F3A] text-base">{activeSociety.name}</h3>
                <p className="text-xs text-slate-500">{activeSociety.address}, {activeSociety.city}</p>
                <p className="text-xs font-mono text-slate-500 mt-0.5">Reg: {activeSociety.registrationNumber}</p>
              </div>
              <div className="text-right font-mono text-xs">
                <div className="font-bold text-[#0B1F3A]">{receiptTarget.receiptNumber ?? receiptTarget.invoiceNumber}</div>
                <div className="text-slate-500">{receiptTarget.billingMonth}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-500">Billed To</span>
                <p className="font-semibold text-slate-900 mt-0.5">{receiptTarget.residentName}</p>
                <p className="font-mono text-slate-600">Flat {receiptTarget.flatNumber}</p>
              </div>
              <div className="text-right">
                <span className="text-slate-500">Status & Due Date</span>
                <div className="mt-0.5"><StatusText label={receiptTarget.status} tone={toneForStatus(receiptTarget.status)} /></div>
                <p className="font-mono text-slate-600 mt-0.5">Due {formatDate(receiptTarget.dueDate)}</p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3.5 text-left">Charge Head</th>
                    <th className="py-2.5 px-3.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {receiptTarget.chargeHeads.map((ch, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-3.5 text-slate-700">{ch.label}</td>
                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums">{formatINR(ch.amount)}</td>
                    </tr>
                  ))}
                  {receiptTarget.additionalCharges > 0 && (
                    <tr>
                      <td className="py-2.5 px-3.5 text-slate-700">Additional Charges</td>
                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums">{formatINR(receiptTarget.additionalCharges)}</td>
                    </tr>
                  )}
                  {receiptTarget.lateFee > 0 && (
                    <tr>
                      <td className="py-2.5 px-3.5 text-red-700">Late Payment Fee</td>
                      <td className="py-2.5 px-3.5 text-right font-mono text-red-700 tabular-nums">{formatINR(receiptTarget.lateFee)}</td>
                    </tr>
                  )}
                  <tr className="bg-slate-50 font-bold text-[#0B1F3A]">
                    <td className="py-2.5 px-3.5">Total Amount</td>
                    <td className="py-2.5 px-3.5 text-right font-mono tabular-nums">{formatINR(receiptTarget.totalAmount)}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3.5 text-emerald-700 font-semibold">Amount Paid ({receiptTarget.paymentMode ?? 'Unpaid'})</td>
                    <td className="py-2.5 px-3.5 text-right font-mono font-semibold text-emerald-700 tabular-nums">{formatINR(receiptTarget.amountPaid)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton onClick={() => handleCopyReceipt(receiptTarget)}>
                <Copy className="w-3.5 h-3.5" /> Copy Text
              </SecondaryButton>
              <PrimaryButton onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" /> Print Receipt
              </PrimaryButton>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
