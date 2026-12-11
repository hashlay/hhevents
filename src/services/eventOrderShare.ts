import html2canvas from 'html2canvas';
import { BookingRequest } from '../types';
import { renderReceiptToBlob } from './receiptCanvasRenderer';
import { DEFAULT_AUTHORIZED_SIGNATURE } from './defaultSignature';
import {
  getBookingPhones,
  getBookingExtraCharges,
  getBookingTimingDisplay,
  getCancellationFinancials,
  SETTINGS_LOCAL_CACHE_KEY,
  DEFAULT_EVENT_ORDER_TERMS,
  DEFAULT_BILL_TERMS,
  getCachedReceiptTerms,
} from './bookingStorage';

export { DEFAULT_EVENT_ORDER_TERMS, DEFAULT_BILL_TERMS, getCachedReceiptTerms, getCancellationFinancials };

export const SETTINGS_CACHE_KEY = SETTINGS_LOCAL_CACHE_KEY;

export const DEFAULT_EVENT_ORDER_CAPTION_TEMPLATE = `Dear Customer ({customerName}),

Your event booking has been confirmed.

Please find your Event Order attached for your reference.

📋 Booking Ref: {bookingId}
🎪 Package: {packageName} — {spaceLabel}
📅 Event Date: {eventDate} {dayOfWeek} ({sessionLabel})
💰 Agreed Tariff / Package Price: ₹{grossRent}{discountLine}{extraChargeLine}
💵 Net Payable Rent: ₹{totalAmount}
👑 Advance Received: ₹{amountPaid}
💳 Balance Due: ₹{balanceDueText}

📄 View / Verify Event Order Online:
{orderLink}

Regards,
H H Events & Conventions
Opposite Juma Masjid, Akkarangadi, Panemangalore, Bantwal-574231
Ph: 9448151878`;

export const DEFAULT_BILL_CAPTION_TEMPLATE = `Dear Customer ({customerName}),

Your event invoice bill has been generated.

Please find your Invoice Bill attached for your reference.

📋 Invoice Ref: {bookingId}
🎪 Package: {packageName} — {spaceLabel}
📅 Event Date: {eventDate} {dayOfWeek} ({sessionLabel})
💰 Agreed Tariff / Package Price: ₹{grossRent}{discountLine}{extraChargeLine}
💵 Total Bill Amount: ₹{totalAmount}
👑 Total Paid: ₹{amountPaid}
💳 Balance Due: ₹{balanceDueText}

📄 View / Download Tax Invoice Online:
{orderLink}

Thanks for doing business with us.
Regards,
H H Events & Conventions
Opposite Juma Masjid, Akkarangadi, Panemangalore, Bantwal-574231
Ph: 9448151878`;

export const DEFAULT_CANCELLED_CAPTION_TEMPLATE = `Dear Customer ({customerName}),

Your booking ({bookingId}) for {packageName} — {spaceLabel} on {eventDate} {dayOfWeek} ({sessionLabel}) has been cancelled.

Please find your official Cancellation Receipt attached for your records.

📋 Cancellation Ref: {bookingId}
📅 Cancelled Event Date: {eventDate} {dayOfWeek} ({sessionLabel})
👑 Advance Paid: ₹{amountPaid}
💸 Refund Processed: ₹{refundAmount}
📝 Cancellation Note: {cancellationReason}

📄 View Cancellation Receipt Online:
{orderLink}

For any assistance, please contact H H Events & Conventions
Ph: 9448151878`;

export const CAPTION_PLACEHOLDERS = [
  { token: '{customerName}', label: 'Customer Name' },
  { token: '{bookingId}', label: 'Booking / Invoice Ref' },
  { token: '{packageName}', label: 'Package Name' },
  { token: '{spaceLabel}', label: 'Hall Wing / Space' },
  { token: '{eventDate}', label: 'Event Date' },
  { token: '{dayOfWeek}', label: 'Day (e.g. Saturday)' },
  { token: '{sessionLabel}', label: 'Session Timing' },
  { token: '{grossRent}', label: 'Agreed Tariff' },
  { token: '{discountLine}', label: 'Discount Line (Auto)' },
  { token: '{extraChargeLine}', label: 'Extra Charges Line (Auto)' },
  { token: '{totalAmount}', label: 'Net / Total Amount' },
  { token: '{amountPaid}', label: 'Paid / Advance Amount' },
  { token: '{refundAmount}', label: 'Refund Amount (Cancelled)' },
  { token: '{cancellationReason}', label: 'Cancellation Note' },
  { token: '{balanceDueText}', label: 'Balance Due' },
  { token: '{orderLink}', label: 'Online Document Link' },
];

export function cacheVenueSettings(data: any): void {
  if (!data || typeof localStorage === 'undefined') return;
  try {
    const existingRaw = localStorage.getItem(SETTINGS_CACHE_KEY);
    const existing = existingRaw ? JSON.parse(existingRaw) : {};
    localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify({ ...existing, ...data }));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hh_settings_updated'));
    }
  } catch {}
}

export function getCachedCaptionTemplates(): {
  eventOrderTemplate: string;
  billTemplate: string;
  cancelledTemplate: string;
} {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          eventOrderTemplate:
            typeof parsed.eventOrderCaptionTemplate === 'string' &&
            parsed.eventOrderCaptionTemplate.trim()
              ? parsed.eventOrderCaptionTemplate
              : DEFAULT_EVENT_ORDER_CAPTION_TEMPLATE,
          billTemplate:
            typeof parsed.billCaptionTemplate === 'string' &&
            parsed.billCaptionTemplate.trim()
              ? parsed.billCaptionTemplate
              : DEFAULT_BILL_CAPTION_TEMPLATE,
          cancelledTemplate:
            typeof parsed.cancelledCaptionTemplate === 'string' &&
            parsed.cancelledCaptionTemplate.trim()
              ? parsed.cancelledCaptionTemplate
              : DEFAULT_CANCELLED_CAPTION_TEMPLATE,
        };
      }
    }
  } catch {}
  return {
    eventOrderTemplate: DEFAULT_EVENT_ORDER_CAPTION_TEMPLATE,
    billTemplate: DEFAULT_BILL_CAPTION_TEMPLATE,
    cancelledTemplate: DEFAULT_CANCELLED_CAPTION_TEMPLATE,
  };
}

/**
 * Builds the comprehensive official WhatsApp message for Event Order, Completed Bill, or Cancelled Booking.
 * Reads custom caption templates saved in Venue Settings (falling back to venue defaults) and
 * interpolates complete booking, schedule, itemized extra charge, cancellation, and payment details.
 */
export function buildEventOrderCaption(
  booking: BookingRequest,
  templateOverrides?: {
    eventOrderTemplate?: string;
    billTemplate?: string;
    cancelledTemplate?: string;
  }
): string {
  const statusUpper = (booking.status || '').toUpperCase();
  const isCompleted = statusUpper === 'COMPLETED';
  const isCancelled = statusUpper === 'CANCELLED';
  const bObj = booking as any;
  const hostName = booking.customerName || bObj.applicantName || 'Customer';

  // Financial details
  const totalAmount =
    bObj.totalAmount !== undefined
      ? Number(bObj.totalAmount)
      : (booking.totalEstimate || booking.estimatedAmount || 0);
  const discountAmount = Number(bObj.discountAmount) || 0;
  const extraChargeItems = getBookingExtraCharges(booking);
  const extraCharge =
    extraChargeItems.reduce((sum, item) => sum + item.amount, 0) ||
    Number(bObj.extraCharge) ||
    0;
  const grossRent =
    Number(bObj.originalAmount || bObj.packagePrice) ||
    (discountAmount > 0 || extraCharge > 0 ? totalAmount + discountAmount - extraCharge : totalAmount);

  const amountPaid =
    bObj.amountPaid !== undefined
      ? Number(bObj.amountPaid)
      : booking.advancePaymentStatus === 'fully_paid'
      ? totalAmount
      : booking.advancePaymentStatus === 'advance_paid'
      ? Math.round(totalAmount * 0.25)
      : 0;

  const balanceDue =
    bObj.balanceDue !== undefined && !isNaN(Number(bObj.balanceDue))
      ? Number(bObj.balanceDue)
      : Math.max(0, totalAmount - amountPaid);

  // Package & Spaces
  const packageName = booking.packageName || bObj.packageTitle || 'Hall Reservation';
  const hallType = booking.hall || bObj.hallSelection || 'both';
  const spaceLabel =
    hallType === 'both'
      ? 'Combined Campus (Full Hall)'
      : hallType === 'hall_2'
      ? 'Ladies Wing (Hall 2)'
      : 'Gents Wing (Hall 1)';

  // Event Date formatting
  const evDateRaw = booking.date || bObj.eventDate || '';
  let shortDate = '01-01-2027';
  let dayOfWeek = 'Friday';

  if (evDateRaw) {
    const parts = evDateRaw.split('-');
    if (parts.length === 3) {
      shortDate = `${parseInt(parts[2], 10)}-${parseInt(parts[1], 10)}-${parts[0]}`;
    }
    const dObj = new Date(`${evDateRaw}T00:00:00`);
    if (!isNaN(dObj.getTime())) {
      dayOfWeek = dObj.toLocaleDateString('en-IN', { weekday: 'long' });
    }
  }

  const timingDisplay = getBookingTimingDisplay(booking);
  const sessionLabel = `${timingDisplay.slot === 'evening' ? 'Evening Session' : 'Day Session'} (${timingDisplay.timing})`;

  // Discount & Extra Charge lines
  let discountLine = '';
  if (discountAmount > 0) {
    const rawDisc = (bObj.discountReason || (bObj.couponCode?.startsWith('DIRECT-') ? bObj.couponCode.replace(/^DIRECT-/, '') : '') || '').trim();
    const reasonText = rawDisc && rawDisc.toLowerCase() !== 'special discount' ? ` (${rawDisc})` : '';
    discountLine = `\n🏷️ Special Discount: -₹${discountAmount.toLocaleString('en-IN')}${reasonText}`;
  }

  let extraChargeLine = '';
  if (extraChargeItems.length > 0) {
    extraChargeLine = extraChargeItems
      .map((item) => {
        const showReason = item.label && item.label.toLowerCase() !== 'extra charge';
        return `\n⚡ ${showReason ? item.label : 'Extra Charge'}: +₹${item.amount.toLocaleString('en-IN')}`;
      })
      .join('');
  } else if (extraCharge > 0) {
    const extraReason = (bObj.extraChargeReason || '').trim();
    const showReason = extraReason && extraReason.toLowerCase() !== 'extra charge';
    extraChargeLine = `\n⚡ Extra Charge: +₹${extraCharge.toLocaleString('en-IN')}${showReason ? ` (${extraReason})` : ''}`;
  }

  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://hhevents.vercel.app';
  const orderLink = `${origin}/order/${booking.id}`;

  const cancellationInfo = getCancellationFinancials(booking);
  const effectivePaidForDisplay = isCancelled ? cancellationInfo.grossPaidBeforeRefund : amountPaid;

  const cached = getCachedCaptionTemplates();
  const activeTemplate = isCancelled
    ? (templateOverrides?.cancelledTemplate !== undefined
        ? templateOverrides.cancelledTemplate || DEFAULT_CANCELLED_CAPTION_TEMPLATE
        : cached.cancelledTemplate)
    : isCompleted
    ? (templateOverrides?.billTemplate !== undefined
        ? templateOverrides.billTemplate || DEFAULT_BILL_CAPTION_TEMPLATE
        : cached.billTemplate)
    : (templateOverrides?.eventOrderTemplate !== undefined
        ? templateOverrides.eventOrderTemplate || DEFAULT_EVENT_ORDER_CAPTION_TEMPLATE
        : cached.eventOrderTemplate);

  const tokens: Record<string, string> = {
    '{customerName}': hostName,
    '{bookingId}': booking.id,
    '{packageName}': packageName,
    '{spaceLabel}': spaceLabel,
    '{eventDate}': shortDate,
    '{dayOfWeek}': dayOfWeek,
    '{sessionLabel}': sessionLabel,
    '{grossRent}': grossRent.toLocaleString('en-IN'),
    '{discountLine}': discountLine,
    '{extraChargeLine}': extraChargeLine,
    '{totalAmount}': totalAmount.toLocaleString('en-IN'),
    '{amountPaid}': effectivePaidForDisplay.toLocaleString('en-IN'),
    '{refundAmount}': cancellationInfo.refundAmount.toLocaleString('en-IN'),
    '{cancellationReason}': cancellationInfo.cancellationReason,
    '{balanceDue}': isCancelled ? '0' : balanceDue.toLocaleString('en-IN'),
    '{balanceDueText}': isCancelled
      ? '0.00 (Cancelled)'
      : balanceDue > 0
      ? balanceDue.toLocaleString('en-IN')
      : '0.00 (Fully Settled)',
    '{orderLink}': orderLink,
  };

  let rendered = activeTemplate;
  for (const [token, value] of Object.entries(tokens)) {
    rendered = rendered.split(token).join(value);
  }
  return rendered;
}

/**
 * Renders an HTMLElement to both JPG and PNG Blobs with high resolution and cross-origin handling.
 * - JPG Blob is used for standard file download and Web Share API file attachment.
 * - PNG Blob is used for HTML5 Clipboard API (browsers only accept image/png for clipboard write).
 */
export async function renderElementToBlobs(element: HTMLElement): Promise<{
  jpgBlob: Blob | null;
  pngBlob: Blob | null;
}> {
  try {
    // If element is freshly mounted or offscreen, wait briefly for layout
    if (element.clientHeight === 0) {
      await new Promise((r) => setTimeout(r, 150));
    }

    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#ffffff',
      logging: false,
      imageTimeout: 15000,
      onclone: (clonedDoc, clonedElement) => {
        if (clonedElement) {
          clonedElement.style.opacity = '1';
          clonedElement.style.visibility = 'visible';
          clonedElement.style.display = 'block';
        }
        const imgs = clonedDoc.getElementsByTagName('img');
        for (let i = 0; i < imgs.length; i++) {
          imgs[i].setAttribute('crossOrigin', 'anonymous');
        }
      },
    });

    const jpgBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.95);
    });

    const pngBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });

    return { jpgBlob, pngBlob };
  } catch (err) {
    console.warn('html2canvas rendering error:', err);
    return { jpgBlob: null, pngBlob: null };
  }
}

/**
 * Backward-compatible helper for single JPG Blob rendering.
 */
export async function renderElementToJpgBlob(element: HTMLElement): Promise<Blob | null> {
  const { jpgBlob } = await renderElementToBlobs(element);
  return jpgBlob;
}

/**
 * Downloads a DOM element directly as a high-quality JPG image.
 */
export async function downloadReceiptAsJpg(
  element?: HTMLElement | null,
  filename: string = 'HH-Event-Order.jpg',
  booking?: BookingRequest,
  isBill?: boolean,
  signatureUrl?: string
): Promise<boolean> {
  try {
    if (booking) {
      const rendered = await renderReceiptToBlob(
        booking,
        isBill ?? (booking.status || '').toUpperCase() === 'COMPLETED',
        signatureUrl
      );
      const url = URL.createObjectURL(rendered.jpegBlob);
      const link = document.createElement('a');
      link.download = filename.endsWith('.jpg') ? filename : `${filename}.jpg`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      return true;
    }

    if (element) {
      const { jpgBlob } = await renderElementToBlobs(element);
      if (jpgBlob) {
        const url = URL.createObjectURL(jpgBlob);
        const link = document.createElement('a');
        link.download = filename.endsWith('.jpg') ? filename : `${filename}.jpg`;
        link.href = url;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        return true;
      }
    }
    return false;
  } catch (err) {
    console.error('Download JPG failed:', err);
    return false;
  }
}

/**
 * Direct WhatsApp Event Order & Bill Sharing:
 *
 * 1. Instantly launches customer WhatsApp chat to their phone number (https://wa.me/91XXXXXXXXXX)
 *    with the complete, comprehensive message prefilled (packages, tariff, discount, extra charges, totals, balance, link).
 * 2. Concurrently renders the exact Event Order or Bill JPG with authorized signature (in ~5-10ms)
 *    and immediately downloads it to the admin's device.
 * 3. Copies the image to system clipboard (as PNG) so the admin can simply press Ctrl+V in WhatsApp Web.
 */
/**
 * Synchronously opens a placeholder tab during a click handler so browsers do not
 * block WhatsApp navigation after awaiting an async booking confirmation call.
 */
export function openPreparedWhatsAppWindow(): Window | null {
  if (typeof window === 'undefined') return null;
  try {
    const popup = window.open('', '_blank');
    if (popup) {
      popup.document.write(
        '<!doctype html><html><body style="font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f8fafc;color:#173d35;"><div style="text-align:center;padding:24px;"><p style="font-weight:700;font-size:16px;margin:0 0 6px;">Confirming Reservation &amp; Preparing WhatsApp...</p><p style="font-size:13px;color:#475569;margin:0;">Please wait a moment.</p></div></body></html>'
      );
      popup.document.close();
    }
    return popup;
  } catch {
    return null;
  }
}

export async function shareEventOrderDirectly({
  booking,
  element,
  showToast,
  signatureUrl,
  targetPhoneOverride,
  preOpenedWindow,
}: {
  booking: BookingRequest;
  element?: HTMLElement | null;
  showToast?: (msg: string, type: 'success' | 'error' | 'info') => void;
  signatureUrl?: string;
  targetPhoneOverride?: string;
  preOpenedWindow?: Window | null;
}): Promise<void> {
  const { whatsappTarget } = getBookingPhones(booking);
  const cleanPhone = (targetPhoneOverride || whatsappTarget || '')
    .replace(/\D/g, '')
    .slice(-10);

  if (!cleanPhone) {
    if (preOpenedWindow && !preOpenedWindow.closed) {
      preOpenedWindow.close();
    }
    showToast?.('Customer phone number is missing or invalid.', 'error');
    return;
  }

  const statusUpper = (booking.status || '').toUpperCase();
  const isCompleted = statusUpper === 'COMPLETED';
  const isCancelled = statusUpper === 'CANCELLED';
  const caption = buildEventOrderCaption(booking);
  const docTypeLabel = isCancelled
    ? 'Cancellation Receipt'
    : isCompleted
    ? 'Invoice Bill'
    : 'Event Order';

  // 1. Instantly open or navigate customer's WhatsApp chat
  const whatsappUrl = `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(caption)}`;
  if (preOpenedWindow && !preOpenedWindow.closed) {
    preOpenedWindow.location.href = whatsappUrl;
  } else {
    window.open(whatsappUrl, '_blank');
  }

  // 2. Concurrently render and trigger immediate JPG download to admin device
  const activeSig =
    (signatureUrl && signatureUrl.trim().length > 0 && signatureUrl !== '/authorized-signatory.png')
      ? signatureUrl
      : DEFAULT_AUTHORIZED_SIGNATURE;

  let jpgBlob: Blob | null = null;
  let pngBlob: Blob | null = null;
  let filename = isCancelled
    ? `HH-Cancellation-Bill-${booking.id}.jpg`
    : isCompleted
    ? `HH-Bill-${booking.id}.jpg`
    : `HH-Event-Order-${booking.id}.jpg`;

  try {
    const rendered = await renderReceiptToBlob(booking, isCompleted, activeSig);
    jpgBlob = rendered.jpegBlob;
    pngBlob = rendered.pngBlob;
    filename = rendered.fileName;
  } catch (canvasErr) {
    console.warn('Canvas rendering fallback to html2canvas:', canvasErr);
    if (element) {
      const blobs = await renderElementToBlobs(element);
      jpgBlob = blobs.jpgBlob;
      pngBlob = blobs.pngBlob;
    }
  }

  // 3. Copy image directly to OS clipboard as image/png for instant Ctrl+V pasting in WhatsApp Web
  let copiedToClipboard = false;
  if (pngBlob && typeof navigator !== 'undefined' && navigator.clipboard && window.ClipboardItem) {
    try {
      await navigator.clipboard.write([
        new window.ClipboardItem({ 'image/png': pngBlob }),
      ]);
      copiedToClipboard = true;
    } catch (clipErr) {
      console.warn('Clipboard write error:', clipErr);
    }
  }

  // 4. Trigger automatic download of the high-res JPG to the admin's device
  if (jpgBlob) {
    try {
      const url = URL.createObjectURL(jpgBlob);
      const link = document.createElement('a');
      link.download = filename;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (dlErr) {
      console.warn('Auto download error:', dlErr);
    }
  }

  if (copiedToClipboard) {
    showToast?.(
      `${docTypeLabel} JPG downloaded & copied to clipboard! Opening WhatsApp chat...`,
      'success'
    );
  } else {
    showToast?.(
      `${docTypeLabel} JPG downloaded! Opening WhatsApp chat...`,
      'success'
    );
  }
}
