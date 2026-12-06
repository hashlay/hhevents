import React from 'react';
import { BookingRequest } from '../../types';
import { DEFAULT_AUTHORIZED_SIGNATURE } from '../../services/defaultSignature';
import {
  getBookingPhones,
  getBookingExtraCharges,
  getCachedReceiptTerms,
  getBookingTimingDisplay,
} from '../../services/bookingStorage';

export interface EventOrderReceiptProps {
  booking: BookingRequest;
  receiptNumber?: string;
  signatureUrl?: string;
  signatoryDesignation?: string;
  containerRef?: React.RefObject<HTMLDivElement | null>;
  className?: string;
  mode?: 'auto' | 'event_order' | 'bill';
}

// Pure number to Indian English words converter (Crores, Lakhs, Thousands, Hundreds)
export function numberToWordsIndian(num: number): string {
  const rounded = Math.round(num);
  if (rounded === 0) return 'Zero Rupees only';

  const a = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertLessThanThousand(n: number): string {
    let str = '';
    if (n >= 100) {
      str += a[Math.floor(n / 100)] + ' Hundred ';
      n %= 100;
    }
    if (n >= 20) {
      str += b[Math.floor(n / 10)] + ' ';
      n %= 10;
    }
    if (n > 0) {
      str += a[n] + ' ';
    }
    return str.trim();
  }

  let words = '';
  let n = rounded;
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const remainder = n;

  if (crore > 0) {
    words += convertLessThanThousand(crore) + ' Crore ';
  }
  if (lakh > 0) {
    words += convertLessThanThousand(lakh) + ' Lakh ';
  }
  if (thousand > 0) {
    words += convertLessThanThousand(thousand) + ' Thousand ';
  }
  if (remainder > 0) {
    words += convertLessThanThousand(remainder) + ' ';
  }

  return `${words.trim()} Rupees only`;
}

export const EventOrderReceipt: React.FC<EventOrderReceiptProps> = ({
  booking,
  receiptNumber,
  signatureUrl,
  signatoryDesignation = 'Authorized Signatory',
  containerRef,
  className = '',
  mode = 'auto',
}) => {
  const [receiptTerms, setReceiptTerms] = React.useState(() => getCachedReceiptTerms());

  React.useEffect(() => {
    const syncTerms = () => setReceiptTerms(getCachedReceiptTerms());
    syncTerms();
    window.addEventListener('hh_settings_updated', syncTerms);
    window.addEventListener('storage', syncTerms);
    return () => {
      window.removeEventListener('hh_settings_updated', syncTerms);
      window.removeEventListener('storage', syncTerms);
    };
  }, []);

  if (!booking) return null;

  // Mode resolution:
  // When booking status is COMPLETED, document renders in official "Bill" format (matching Image 3 template).
  // Otherwise, it renders as the confirmed "Event Order".
  const isCompleted = (booking.status || '').toUpperCase() === 'COMPLETED';
  const isBillMode = mode === 'bill' || (mode !== 'event_order' && isCompleted);

  // Default signature resolution (guaranteed fallback to authorized signature)
  const activeSignature =
    signatureUrl && signatureUrl.trim().length > 0 && signatureUrl !== '/authorized-signatory.png'
      ? signatureUrl
      : DEFAULT_AUTHORIZED_SIGNATURE;

  // Financial calculations
  const totalAmount =
    (booking as any).totalAmount !== undefined
      ? Number((booking as any).totalAmount)
      : (booking.totalEstimate || booking.estimatedAmount || 20000);
  const discountAmount = Number(booking.discountAmount) || 0;
  const extraChargeItems = getBookingExtraCharges(booking);
  const extraCharge =
    extraChargeItems.reduce((sum, item) => sum + item.amount, 0) ||
    Number(booking.extraCharge) ||
    0;
  const baseRent =
    Number(booking.originalAmount || booking.packagePrice) ||
    (totalAmount + discountAmount - extraCharge);
  const netHallAmount = Math.max(0, baseRent - discountAmount);

  const amountPaid =
    (booking as any).amountPaid !== undefined
      ? Number((booking as any).amountPaid)
      : booking.advancePaymentStatus === 'fully_paid'
      ? totalAmount
      : booking.advancePaymentStatus === 'advance_paid'
      ? Math.round(totalAmount * 0.25)
      : 0;
  const balanceDue =
    (booking as any).balanceDue !== undefined
      ? Number((booking as any).balanceDue)
      : Math.max(0, totalAmount - amountPaid);

  // Clean Order/Receipt reference number
  const rawIdNum = booking.id.replace(/\D/g, '');
  const orderNo = receiptNumber || rawIdNum.slice(-4) || rawIdNum.slice(-6) || '2026-0004';

  // Dates and session calculations
  const evDateRaw = booking.date || (booking as any).eventDate || '';
  let dayOfWeek = 'Friday';
  let evDateFormatted = '01-01-2027';
  let evDateSlashFormatted = '01/01/2027';
  let evDateShortHeader = '1-1-2027';

  if (evDateRaw) {
    const parts = evDateRaw.split('-');
    if (parts.length === 3) {
      evDateFormatted = `${parts[2]}-${parts[1]}-${parts[0]}`;
      evDateSlashFormatted = `${parts[2]}/${parts[1]}/${parts[0]}`;
      evDateShortHeader = `${parseInt(parts[2], 10)}-${parseInt(parts[1], 10)}-${parts[0]}`;
    }
    const dObj = new Date(`${evDateRaw}T00:00:00`);
    if (!isNaN(dObj.getTime())) {
      dayOfWeek = dObj.toLocaleDateString('en-IN', { weekday: 'long' });
    }
  }

  // Today's date in DD/MM/YYYY for bill header
  const today = new Date();
  const todaySlashFormatted = `${String(today.getDate()).padStart(2, '0')}/${String(
    today.getMonth() + 1
  ).padStart(2, '0')}/${today.getFullYear()}`;

  const bookedDateRaw = booking.submittedAt || new Date().toISOString();
  let bookedDateFormatted = todaySlashFormatted.replace(/\//g, '-');
  if (bookedDateRaw) {
    const d = new Date(bookedDateRaw);
    if (!isNaN(d.getTime())) {
      bookedDateFormatted = d
        .toLocaleDateString('en-IN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        })
        .replace(/\//g, '-');
    }
  }

  const sessionSlot = (booking.slot || (booking as any).timeSlot || 'day').toLowerCase();
  const sessionName = sessionSlot === 'evening' ? 'Night' : 'Day';
  const timingDisplay = getBookingTimingDisplay(booking);

  // Discount percentage label if available
  let discountPercentageStr = '';
  if (discountAmount > 0 && baseRent > 0) {
    const pct = Math.round((discountAmount / baseRent) * 100);
    discountPercentageStr = `(${pct}%)`;
  }

  // Extra charge fallback label
  const extraChargeLabel = extraChargeItems[0]?.label || booking.extraChargeReason?.trim() || 'Extra Charge';

  // Wing and Space description
  const hallCode = ((booking.hall || (booking as any).hallSelection || 'both') as string).toLowerCase();
  const wingLabel =
    hallCode === 'hall_2' || hallCode.includes('ladies')
      ? 'Hall 2 (Ladies Wing)'
      : hallCode === 'hall_1' || hallCode.includes('gents')
      ? 'Hall 1 (Gents Wing)'
      : 'Combined Campus (Gents & Ladies Wings)';

  const formatPackageForReceipt = () => {
    const raw = (booking.packageName || 'Convention Hall Booking').trim();
    // Clean up generic placeholder "(Hall 1 / Hall 2)"
    const cleanBase = raw.replace(/\s*\(Hall 1\s*\/\s*Hall 2\)/i, '').trim();

    if (hallCode === 'hall_2' || hallCode.includes('ladies')) {
      if (!cleanBase.toLowerCase().includes('ladies') && !cleanBase.toLowerCase().includes('hall 2')) {
        return `${cleanBase} — Hall 2 (Ladies Wing)`;
      }
      return cleanBase;
    }
    if (hallCode === 'hall_1' || hallCode.includes('gents')) {
      if (!cleanBase.toLowerCase().includes('gents') && !cleanBase.toLowerCase().includes('hall 1')) {
        return `${cleanBase} — Hall 1 (Gents Wing)`;
      }
      return cleanBase;
    }
    return cleanBase;
  };

  const receiptItemName = formatPackageForReceipt();

  return (
    <div
      ref={containerRef as any}
      id="printable-receipt"
      className={`bg-white p-7 border border-slate-300 rounded-sm shadow-md print:border-none print:shadow-none print:p-0 select-text w-[794px] min-w-[794px] max-w-[794px] mx-auto ${className}`}
      style={{
        fontFamily: 'Arial, Helvetica, sans-serif',
        width: '794px',
        minWidth: '794px',
        maxWidth: '794px',
      }}
    >
      {/* Top Banner (Solid Blue with Venue Coordinates) */}
      <div className="bg-[#0082a6] text-white text-center py-3.5 px-6">
        <h1 className="text-2xl font-bold tracking-wide">
          H H Events &amp; Conventions
        </h1>
        <p className="text-xs mt-0.5 opacity-95">Opposite Juma Masjid</p>
        <p className="text-xs opacity-95">Akkarangadi, Panemangalore,</p>
        <p className="text-[11.5px] opacity-95">
          Bantwal, Dakshina Kannada, Ph. no.: 9448151878 Email: hheventsconvention@gmail.com
        </p>
      </div>

      {/* Subheading: "Bill" (Completed) or "Event Order" (Confirmed) */}
      <div className="py-2.5 text-center">
        <h2 className="text-lg font-bold text-[#0082a6] tracking-wide uppercase">
          {isBillMode ? 'Bill' : 'Event Order'}
        </h2>
      </div>

      {/* Top Header Box (Bill To / Order From & Invoice Details / Order Details) */}
      <div className="border border-[#0082a6] text-xs">
        {/* Header Strip */}
        <div className="grid grid-cols-2 bg-[#0082a6] text-white font-bold py-1 px-3 text-[11.5px]">
          <div>{isBillMode ? 'Bill To' : 'Order From'}</div>
          <div className="text-right">{isBillMode ? 'Invoice Details' : 'Order Details'}</div>
        </div>

        {/* Content Details */}
        <div className="grid grid-cols-2 p-3 text-slate-800 leading-relaxed gap-2">
          <div>
            {(() => {
              const { primary: primaryPhone, secondary: secondaryPhone, hasDualPhones } = getBookingPhones(booking);
              return (
                <>
                  <div className="font-bold text-sm text-slate-900">
                    {evDateShortHeader} {booking.customerName}
                  </div>
                  {isBillMode && ((booking as any).address || (booking as any).place) && (
                    <div className="text-xs text-slate-700 mt-0.5">
                      {(booking as any).address || (booking as any).place}
                    </div>
                  )}
                  <div className="text-xs mt-1 text-slate-800">
                    Contact No. : <strong className="font-mono text-slate-900">{primaryPhone || booking.phone}</strong>
                  </div>
                  {hasDualPhones && (
                    <div className="text-xs mt-0.5 text-slate-800">
                      WhatsApp / Alt. : <strong className="font-mono text-slate-900">{secondaryPhone}</strong>
                    </div>
                  )}
                  {booking.email && booking.email !== 'desk@hhevents.in' && (
                    <div className="text-[11px] text-slate-500 font-mono mt-0.5">{booking.email}</div>
                  )}
                </>
              );
            })()}
          </div>

          <div className="text-right space-y-0.5 text-xs">
            {isBillMode ? (
              <>
                <div>
                  Invoice No. : <strong className="font-mono text-slate-900">{orderNo}</strong>
                </div>
                <div>
                  Date : <span className="font-mono text-slate-800">{todaySlashFormatted}</span>
                </div>
                <div>
                  Event day: <strong className="text-slate-900">{dayOfWeek}</strong>
                </div>
                <div>
                  Event Date: <span className="font-mono text-slate-800">{evDateSlashFormatted}</span>
                </div>
                <div>
                  Timings : <strong className="font-mono text-slate-900">{timingDisplay.timing}</strong>
                </div>
              </>
            ) : (
              <>
                <div>
                  Order No. : <strong className="font-mono text-slate-900">{orderNo}</strong>
                </div>
                <div>
                  Date : <span className="font-mono text-slate-800">{bookedDateFormatted}</span>
                </div>
                <div>
                  Event day: <strong className="text-slate-900">{dayOfWeek} {sessionName}</strong>
                </div>
                <div>
                  Event Date: <span className="font-mono text-slate-800">{evDateSlashFormatted}</span>
                </div>
                <div>
                  Timings : <strong className="font-mono text-slate-900">{timingDisplay.timing}</strong>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Itemized Table */}
      {isBillMode ? (
        /* Bill Table format matching Image 3 */
        <div className="border border-[#0082a6] border-t-0 text-xs overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0082a6] text-white text-[11px] font-bold">
                <th className="py-1 px-2 border-r border-[#0082a6]/40 text-center w-8">#</th>
                <th className="py-1 px-3 border-r border-[#0082a6]/40">Item name</th>
                <th className="py-1 px-2 border-r border-[#0082a6]/40 text-center w-16">Quantity</th>
                <th className="py-1 px-3 border-r border-[#0082a6]/40 text-right w-28">Price/ Unit</th>
                <th className="py-1 px-3 text-right w-28">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800 font-medium">
              <tr className="hover:bg-slate-50/50">
                <td className="py-2 px-2 border-r border-slate-200 text-center font-mono">1</td>
                <td className="py-2 px-3 border-r border-slate-200 text-slate-900">
                  <div className="font-bold">{receiptItemName}</div>
                  <div className="text-[11px] font-semibold text-[#0082a6] mt-0.5">
                    Wing / Space: {wingLabel}
                  </div>
                </td>
                <td className="py-2 px-2 border-r border-slate-200 text-center font-mono">1</td>
                <td className="py-2 px-3 border-r border-slate-200 text-right font-mono">
                  {baseRent.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
                <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                  {netHallAmount.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
              </tr>

              {extraChargeItems.map((item, idx) => (
                <tr key={item.id || idx} className="hover:bg-slate-50/50">
                  <td className="py-2 px-2 border-r border-slate-200 text-center font-mono">{idx + 2}</td>
                  <td className="py-2 px-3 border-r border-slate-200 font-bold text-slate-900">
                    {item.label}
                  </td>
                  <td className="py-2 px-2 border-r border-slate-200 text-center font-mono">1</td>
                  <td className="py-2 px-3 border-r border-slate-200 text-right font-mono">
                    {item.amount.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                    {item.amount.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        /* Event Order Table format with Discount column */
        <div className="border border-[#0082a6] border-t-0 text-xs overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0082a6] text-white text-[11px] font-bold">
                <th className="py-1 px-2 border-r border-[#0082a6]/40 text-center w-8">#</th>
                <th className="py-1 px-3 border-r border-[#0082a6]/40">Item name</th>
                <th className="py-1 px-2 border-r border-[#0082a6]/40 text-center w-16">Quantity</th>
                <th className="py-1 px-3 border-r border-[#0082a6]/40 text-right w-24">Price/ Unit</th>
                <th className="py-1 px-3 border-r border-[#0082a6]/40 text-right w-32">Discount</th>
                <th className="py-1 px-3 text-right w-24">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800 font-medium">
              <tr className="hover:bg-slate-50/50">
                <td className="py-2 px-2 border-r border-slate-200 text-center font-mono">1</td>
                <td className="py-2 px-3 border-r border-slate-200 text-slate-900">
                  <div className="font-bold">{receiptItemName}</div>
                  <div className="text-[11px] font-semibold text-[#0082a6] mt-0.5">
                    Wing / Space: {wingLabel}
                  </div>
                </td>
                <td className="py-2 px-2 border-r border-slate-200 text-center font-mono">1</td>
                <td className="py-2 px-3 border-r border-slate-200 text-right font-mono">
                  ₹ {baseRent.toFixed(2)}
                </td>
                <td className="py-2 px-3 border-r border-slate-200 text-right font-mono text-emerald-800 font-semibold">
                  {discountAmount > 0 ? (
                    <span>
                      ₹ {discountAmount.toFixed(2)} {discountPercentageStr}
                    </span>
                  ) : (
                    '₹ 0.00'
                  )}
                </td>
                <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                  ₹ {netHallAmount.toFixed(2)}
                </td>
              </tr>

              {extraChargeItems.map((item, idx) => (
                <tr key={item.id || idx} className="hover:bg-slate-50/50">
                  <td className="py-2 px-2 border-r border-slate-200 text-center font-mono">{idx + 2}</td>
                  <td className="py-2 px-3 border-r border-slate-200 font-bold text-slate-900">
                    {item.label}
                  </td>
                  <td className="py-2 px-2 border-r border-slate-200 text-center font-mono">1</td>
                  <td className="py-2 px-3 border-r border-slate-200 text-right font-mono">
                    ₹ {item.amount.toFixed(2)}
                  </td>
                  <td className="py-2 px-3 border-r border-slate-200 text-right font-mono">-</td>
                  <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                    ₹ {item.amount.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Lower Grid (Left: Words & Terms | Right: Amounts & Signatory) */}
      <div className="grid grid-cols-12 border border-[#0082a6] border-t-0 text-xs">
        {/* Left Column (7 cols) */}
        <div className="col-span-7 border-r border-[#0082a6] flex flex-col justify-between">
          <div>
            {/* Amount In Words */}
            <div className="bg-[#0082a6] text-white font-bold py-1 px-3 text-[11px]">
              {isBillMode ? 'Invoice Amount In Words' : 'Order Amount In Words'}
            </div>
            <div className="p-2.5 text-xs text-slate-800 font-medium">
              {numberToWordsIndian(totalAmount)}
            </div>

            {/* Description (Event Order mode) */}
            {!isBillMode && (
              <>
                <div className="bg-[#0082a6] text-white font-bold py-1 px-3 text-[11px]">
                  Description
                </div>
                <div className="p-2.5 text-xs text-slate-800 font-medium space-y-1">
                  <div>
                    <span className="text-slate-500 font-semibold">Event Session:</span>{' '}
                    <strong>{evDateShortHeader} {dayOfWeek} {sessionName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">Event Timings:</span>{' '}
                    <strong className="font-mono text-slate-900">{timingDisplay.timing}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">Reserved Space:</span>{' '}
                    <strong className="text-[#0082a6] font-bold">{wingLabel}</strong>
                  </div>
                  {(booking as any).notes &&
                    (booking as any).notes !== `${dayOfWeek} ${sessionName}` && (
                      <div className="text-slate-600 mt-0.5">
                        <span className="text-slate-500 font-semibold">Function Notes:</span> {(booking as any).notes}
                      </div>
                    )}
                </div>
              </>
            )}

            {/* Terms and Conditions — Mandatory on Event Orders, Optional Toggle on Official Bills */}
            {(!isBillMode || receiptTerms.showTermsOnBill) && (
              <>
                <div className="bg-[#0082a6] text-white font-bold py-1 px-3 text-[11px]">
                  Terms and Conditions :
                </div>
                <div className="p-2.5 text-[11px] leading-relaxed text-slate-800 space-y-1">
                  {(isBillMode ? receiptTerms.billTerms : receiptTerms.eventOrderTerms)
                    .split('\n')
                    .map((line, idx) => {
                      const trimmed = line.trim();
                      if (!trimmed) {
                        return <div key={idx} className="h-1" />;
                      }
                      const isPointHeading = /^\d+[).]/.test(trimmed);
                      return (
                        <div
                          key={idx}
                          className={isPointHeading ? 'font-bold text-slate-900' : 'text-slate-700'}
                        >
                          {line}
                        </div>
                      );
                    })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right Column (5 cols: Amounts & Signatory) */}
        <div className="col-span-5 flex flex-col justify-between">
          <div>
            <div className="bg-[#0082a6] text-white font-bold py-1 px-3 text-[11px]">
              Amounts
            </div>
            {isBillMode ? (
              /* Bill Amounts Breakdown */
              <table className="w-full text-xs">
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-1.5 px-3 text-slate-700">Sub Total</td>
                    <td className="py-1.5 px-3 text-right font-mono font-medium text-slate-900">
                      ₹{' '}
                      {baseRent.toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                  {extraChargeItems.map((item, idx) => (
                    <tr key={item.id || idx}>
                      <td className="py-1.5 px-3 text-slate-700">{item.label}</td>
                      <td className="py-1.5 px-3 text-right font-mono font-medium text-slate-900">
                        ₹{' '}
                        {item.amount.toLocaleString('en-IN', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50/70 font-bold">
                    <td className="py-2 px-3 text-slate-900">Total</td>
                    <td className="py-2 px-3 text-right font-mono text-slate-900 text-sm">
                      ₹{' '}
                      {totalAmount.toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3 text-slate-700">Received</td>
                    <td className="py-1.5 px-3 text-right font-mono font-medium text-emerald-700">
                      ₹{' '}
                      {amountPaid.toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                  <tr className="font-bold">
                    <td className="py-2 px-3 text-slate-900">Balance</td>
                    <td className="py-2 px-3 text-right font-mono text-slate-900 text-sm">
                      ₹{' '}
                      {balanceDue.toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                </tbody>
              </table>
            ) : (
              /* Event Order Amounts Breakdown */
              <table className="w-full text-xs">
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-1.5 px-3 text-slate-700">Sub Total</td>
                    <td className="py-1.5 px-3 text-right font-mono font-medium text-slate-900">
                      ₹ {totalAmount.toFixed(2)}
                    </td>
                  </tr>
                  <tr className="bg-slate-50/70 font-bold">
                    <td className="py-2 px-3 text-slate-900">Total</td>
                    <td className="py-2 px-3 text-right font-mono text-slate-900 text-sm">
                      ₹ {totalAmount.toFixed(2)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3 text-slate-700">Advance</td>
                    <td className="py-1.5 px-3 text-right font-mono font-medium text-emerald-700">
                      ₹ {amountPaid.toFixed(2)}
                    </td>
                  </tr>
                  <tr className="font-bold">
                    <td className="py-2 px-3 text-slate-900">Balance</td>
                    <td className="py-2 px-3 text-right font-mono text-slate-900 text-sm">
                      ₹ {balanceDue.toFixed(2)}
                    </td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>

          {/* Authorized Signatory Block (Bottom-Right) */}
          <div className="p-4 pt-6 text-right space-y-1">
            <div className="text-[11px] font-medium text-slate-700">
              For : H H Events &amp; Conventions
            </div>

            <div className="h-16 flex items-center justify-end my-1">
              {activeSignature ? (
                <img
                  src={activeSignature}
                  alt="Authorized Signatory"
                  className="max-h-14 max-w-[170px] object-contain mix-blend-multiply"
                />
              ) : (
                <div className="w-36 h-12 border border-slate-300 border-dashed rounded flex items-center justify-center text-[10px] text-slate-400 italic">
                  (Signature Stamp)
                </div>
              )}
            </div>

            <div className="text-xs font-bold text-slate-900">
              {signatoryDesignation || 'Authorized Signatory'}
            </div>
          </div>
        </div>
      </div>

      {/* Highlighted Website Footer Strip (Shown on both Event Order & Bill) */}
      <div className="border border-[#0082a6] border-t-0 bg-[#eef8fb] px-4 py-2 flex flex-col sm:flex-row items-center justify-between gap-1.5 text-center sm:text-left">
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-[#0082a6] shrink-0" />
          <span className="text-[11px] font-bold tracking-wide text-[#005f7a] uppercase">
            For Booking &amp; Updates Visit Our Website
          </span>
        </div>
        <a
          href="https://www.hheventsandconventions.in"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center px-3 py-1 rounded bg-[#0082a6] text-white font-mono text-[11.5px] font-bold tracking-wide shadow-2xs"
        >
          www.hheventsandconventions.in
        </a>
      </div>
    </div>
  );
};
