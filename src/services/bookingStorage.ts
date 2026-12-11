import {
  BookingRequest,
  HallId,
  SlotType,
  ACOption,
  BookingStatus,
  AuditLogRecord,
  MaintenanceRecord,
  ExtraChargeItem,
} from '../types';
import {
  getBookings,
  saveBooking,
  saveBookingAsync,
  updateBooking,
  updateBookingAsync,
  updateAdvancePaymentAsync,
  deleteBooking,
  deleteBookingAsync,
  checkSlotAvailability,
  getBookingByIdAndPhone,
  getBookingByIdAndPhoneAsync,
  generateBookingId,
  getAuditLogs,
  logAuditAction,
  syncBookingsFromServer,
} from './storageService';
import { INITIAL_MAINTENANCE_SCHEDULE } from './hallData';

export {
  getBookings,
  saveBooking,
  updateBooking,
  updateAdvancePaymentAsync,
  deleteBooking,
  deleteBookingAsync,
  checkSlotAvailability,
  getBookingByIdAndPhone,
  getBookingByIdAndPhoneAsync,
  generateBookingId,
};

/**
 * Strict Indian Phone Number Validation:
 * Accepts:
 * - 10-digit Indian numbers (e.g., 9876543210)
 * - +91 followed by 10 digits (e.g., +91 9876543210, +919876543210)
 * - 91 followed by 10 digits (e.g., 919876543210)
 * - 0 followed by 10 digits (e.g., 09876543210)
 *
 * Rejects numbers with incorrect length (e.g. 9 digits like 645645455).
 */
export interface PhoneValidationResult {
  isValid: boolean;
  clean10: string; // Exactly 10 digits e.g. "9876543210"
  fullWithCountryCode: string; // "+919876543210"
  formattedDisplay: string; // "+91 98765 43210"
  errorMessage?: string;
}

export function validateIndianPhone(input: string): PhoneValidationResult {
  const trimmed = (input || '').trim();
  if (!trimmed) {
    return {
      isValid: false,
      clean10: '',
      fullWithCountryCode: '',
      formattedDisplay: '',
      errorMessage: 'Phone number is required.',
    };
  }

  // Extract all numeric digits
  const digitsOnly = trimmed.replace(/\D/g, '');

  let clean10 = '';

  if (digitsOnly.length === 10) {
    clean10 = digitsOnly;
  } else if (digitsOnly.length === 11 && digitsOnly.startsWith('0')) {
    clean10 = digitsOnly.slice(1);
  } else if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) {
    clean10 = digitsOnly.slice(2);
  } else {
    return {
      isValid: false,
      clean10: '',
      fullWithCountryCode: '',
      formattedDisplay: '',
      errorMessage: 'Please enter a valid 10-digit Indian phone number (or +91 with 10 digits).',
    };
  }

  return {
    isValid: true,
    clean10,
    fullWithCountryCode: `+91${clean10}`,
    formattedDisplay: `+91 ${clean10.slice(0, 5)} ${clean10.slice(5)}`,
  };
}

/**
 * Resolves primary calling phone, optional WhatsApp/secondary phone, and preferred WhatsApp chat target.
 * - If 2 numbers exist: prefers WhatsApp / Secondary number for WhatsApp chat.
 * - If only 1 number exists: automatically uses the Primary number for WhatsApp chat.
 */
export function getBookingPhones(booking: any): {
  primary: string;
  secondary: string;
  whatsappTarget: string;
  hasDualPhones: boolean;
} {
  const clean10 = (raw?: string) => {
    const d = (raw || '').replace(/\D/g, '');
    return d.length >= 10 ? d.slice(-10) : d;
  };
  const primary = clean10(booking?.phone || booking?.applicantPhone);
  const rawAlt = clean10(booking?.whatsappPhone || booking?.secondaryPhone);
  const secondary = rawAlt && rawAlt !== primary ? rawAlt : '';
  const whatsappTarget = secondary || primary;
  return {
    primary,
    secondary,
    whatsappTarget,
    hasDualPhones: Boolean(primary && secondary),
  };
}

export function getPreferredWhatsAppPhone(booking: any): string {
  return getBookingPhones(booking).whatsappTarget;
}

export const DEFAULT_DAY_SESSION_TIMING = '10:00 AM – 3:00 PM';
export const DEFAULT_EVENING_SESSION_TIMING = '6:00 PM – 10:00 PM';

export function getDefaultTimingForSlot(slot?: string): string {
  const s = (slot || 'day').toLowerCase();
  return s === 'evening' ? DEFAULT_EVENING_SESSION_TIMING : DEFAULT_DAY_SESSION_TIMING;
}

/**
 * Resolves exact per-booking display timing (falls back cleanly to standard Day 10AM-3PM / Evening 6PM-10PM
 * whenever no per-booking custom timing is saved on that booking ID).
 */
export function getBookingTimingDisplay(booking: any): {
  slot: 'day' | 'evening';
  sessionTitle: string;
  timing: string;
  isCustom: boolean;
} {
  const rawSlot = (booking?.slot || booking?.timeSlot || 'day').toLowerCase();
  const slot: 'day' | 'evening' = rawSlot === 'evening' ? 'evening' : 'day';
  const sessionTitle = slot === 'evening' ? 'EVENING SESSION' : 'DAY SESSION';
  const defaultTiming = getDefaultTimingForSlot(slot);
  const rawCustom = String(booking?.customTimings || '').trim();
  const isCustom = Boolean(rawCustom && rawCustom !== defaultTiming);
  return {
    slot,
    sessionTitle,
    timing: rawCustom || defaultTiming,
    isCustom,
  };
}

/**
 * Normalizes a booking's extra charges into a list of line items, maintaining
 * full backwards compatibility with legacy single `extraCharge` + `extraChargeReason`.
 */
export function getBookingExtraCharges(booking: any): ExtraChargeItem[] {
  if (Array.isArray(booking?.extraCharges) && booking.extraCharges.length > 0) {
    const cleanItems = booking.extraCharges
      .map((item: any, idx: number) => ({
        id: item?.id || `extra-${idx + 1}`,
        label: String(item?.label || '').trim() || 'Extra Charge',
        amount: Math.max(0, Number(item?.amount) || 0),
      }))
      .filter((item: ExtraChargeItem) => item.amount > 0);
    if (cleanItems.length > 0) return cleanItems;
  }

  const singleAmt = Math.max(0, Number(booking?.extraCharge) || 0);
  if (singleAmt > 0) {
    return [
      {
        id: 'extra-1',
        label: String(booking?.extraChargeReason || '').trim() || 'Extra Charge',
        amount: singleAmt,
      },
    ];
  }

  return [];
}

/**
 * Summarizes an array of form extra charge rows into aggregate fields + clean item array.
 */
export function summarizeExtraCharges(
  items: { id?: string; label: string; amount: number | '' }[]
): {
  totalExtra: number;
  summaryReason: string | undefined;
  cleanItems: ExtraChargeItem[];
} {
  const cleanItems: ExtraChargeItem[] = (Array.isArray(items) ? items : [])
    .map((item, idx) => ({
      id: item?.id || `extra-${idx + 1}`,
      label: String(item?.label || '').trim() || 'Extra Charge',
      amount: Math.max(0, Number(item?.amount) || 0),
    }))
    .filter((item) => item.amount > 0);

  const totalExtra = cleanItems.reduce((sum, item) => sum + item.amount, 0);
  const summaryReason =
    cleanItems.length > 0 ? cleanItems.map((item) => item.label).join(', ') : undefined;

  return {
    totalExtra,
    summaryReason,
    cleanItems,
  };
}

export const SETTINGS_LOCAL_CACHE_KEY = 'hh_events_local_settings_v4';

export const DEFAULT_EVENT_ORDER_TERMS = `1) Hall Timings (ಹಾಲ್ ಸಮಯಗಳು)
Morning - 10:00AM To 3:00PM ಬೆಳಿಗ್ಗೆ 10:00 ರಿಂದ ಮಧ್ಯಾಹ್ನ 3:00 ರವರೆಗೆ
Evening - 6:00 PM To 10:00PM ಸಂಜೆ 6:00 ರಿಂದ ರಾತ್ರಿ 10:00 ರವರೆಗೆ

2) Advance Amount is non refundable. ಮುಂಗಡ ಮೊತ್ತವನ್ನು ಮರುಪಾವತಿಸಲಾಗುವುದಿಲ್ಲ.`;

export const DEFAULT_BILL_TERMS = `1) Hall Timings (ಹಾಲ್ ಸಮಯಗಳು)
Morning - 10:00AM To 3:00PM ಬೆಳಿಗ್ಗೆ 10:00 ರಿಂದ ಮಧ್ಯಾಹ್ನ 3:00 ರವರೆಗೆ
Evening - 6:00 PM To 10:00PM ಸಂಜೆ 6:00 ರಿಂದ ರಾತ್ರಿ 10:00 ರವರೆಗೆ

2) Advance Amount is non refundable. ಮುಂಗಡ ಮೊತ್ತವನ್ನು ಮರುಪಾವತಿಸಲಾಗುವುದಿಲ್ಲ.

3) Decoration done by the party.`;

export function getCachedReceiptTerms(): {
  eventOrderTerms: string;
  billTerms: string;
  showTermsOnBill: boolean;
} {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(SETTINGS_LOCAL_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          eventOrderTerms:
            typeof parsed.eventOrderTerms === 'string' && parsed.eventOrderTerms.trim()
              ? parsed.eventOrderTerms
              : DEFAULT_EVENT_ORDER_TERMS,
          billTerms:
            typeof parsed.billTerms === 'string' && parsed.billTerms.trim()
              ? parsed.billTerms
              : DEFAULT_BILL_TERMS,
          showTermsOnBill: parsed.showTermsOnBill === true,
        };
      }
    }
  } catch {}
  return {
    eventOrderTerms: DEFAULT_EVENT_ORDER_TERMS,
    billTerms: DEFAULT_BILL_TERMS,
    showTermsOnBill: false,
  };
}

export function trackBooking(query: string): BookingRequest | null {
  const clean = (query || '').trim().toLowerCase();
  if (!clean) return null;
  const cleanPhone = clean.replace(/\D/g, '');
  const all = getBookings();
  return (
    all.find((b) => {
      const idMatch = (b.id || '').toLowerCase() === clean;
      const phoneDigits = (b.phone || b.applicantPhone || '').replace(/\D/g, '');
      const altDigits = ((b as any).whatsappPhone || (b as any).secondaryPhone || '').replace(/\D/g, '');
      const phoneMatch =
        cleanPhone.length >= 6 &&
        ((!!phoneDigits && (phoneDigits.includes(cleanPhone) || cleanPhone.includes(phoneDigits))) ||
          (!!altDigits && (altDigits.includes(cleanPhone) || cleanPhone.includes(altDigits))));
      const emailMatch = (b.email || b.applicantEmail || '').toLowerCase() === clean;
      return idMatch || phoneMatch || emailMatch;
    }) || null
  );
}

export function getStoredBookings(): BookingRequest[] {
  return getBookings();
}

export function saveStoredBookings(bookings: BookingRequest[]): void {
  try {
    localStorage.setItem('hh_events_bookings_v5', JSON.stringify(bookings));
  } catch {}
}

export function getStoredAuditLogs(): AuditLogRecord[] {
  return getAuditLogs();
}

export function saveAuditLog(record: Omit<AuditLogRecord, 'id' | 'timestamp'>): void {
  logAuditAction(record.action, record.targetId, record.details);
}

export function getStoredMaintenance(): MaintenanceRecord[] {
  try {
    const raw = localStorage.getItem('hh_events_maintenance_v5');
    if (!raw) {
      localStorage.setItem('hh_events_maintenance_v5', JSON.stringify(INITIAL_MAINTENANCE_SCHEDULE));
      return INITIAL_MAINTENANCE_SCHEDULE;
    }
    return JSON.parse(raw);
  } catch {
    return INITIAL_MAINTENANCE_SCHEDULE;
  }
}

export function saveStoredMaintenance(records: MaintenanceRecord[]): void {
  try {
    localStorage.setItem('hh_events_maintenance_v5', JSON.stringify(records));
  } catch {}
}

export interface BookingCreationInput {
  customerName: string;
  phone: string;
  email: string;
  hall: HallId;
  acOption: ACOption;
  date: string;
  slot: SlotType;
  expectedAttendees?: number;
  additionalInfo?: string;
  estimatedAmount?: number;
  packageId?: string;
  packageName?: string;
}

export function createBooking(input: BookingCreationInput): {
  success: boolean;
  booking?: BookingRequest;
  error?: string;
} {
  const avail = checkSlotAvailability(input.hall, input.date, input.slot);
  if (!avail.available) {
    return {
      success: false,
      error: avail.conflictReason || 'The selected hall and slot is already reserved for this date.',
    };
  }

  const newId = generateBookingId();
  const now = new Date().toISOString();

  const newBooking: BookingRequest = {
    id: newId,
    customerName: input.customerName.trim(),
    phone: input.phone.trim(),
    email: input.email.trim(),
    hall: input.hall,
    acOption: input.acOption,
    date: input.date,
    slot: input.slot,
    expectedAttendees: input.expectedAttendees,
    additionalInfo: input.additionalInfo?.trim(),
    status: 'PENDING',
    estimatedAmount: input.estimatedAmount,
    submittedAt: now,
    updatedAt: now,
    // Compatibility fields
    applicantName: input.customerName.trim(),
    applicantPhone: input.phone.trim(),
    applicantEmail: input.email.trim(),
    eventDate: input.date,
    timeSlot: input.slot,
    advancePaymentStatus: 'unpaid',
    adminRemarks: 'Pending administrative review and manager confirmation.',
  };

  saveBooking(newBooking);
  logAuditAction('Booking Submitted', newId, `Customer ${input.customerName} submitted reservation for ${input.hall} on ${input.date}`);

  return { success: true, booking: newBooking };
}

export async function createBookingAsync(input: BookingCreationInput): Promise<{
  success: boolean;
  booking?: BookingRequest;
  error?: string;
}> {
  try {
    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: input.customerName,
        phone: input.phone,
        email: input.email,
        packageId: input.packageId,
        hallSelection: input.hall,
        acOption: input.acOption,
        date: input.date,
        slot: input.slot,
        expectedAttendees: input.expectedAttendees,
        additionalInfo: input.additionalInfo,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      return { success: false, error: data.error || 'Failed to submit reservation' };
    }

    const b = data.booking;
    const normalized: BookingRequest = {
      id: b.id,
      customerName: b.customerName,
      phone: b.phone,
      email: b.email,
      hall: b.hallSelection || input.hall,
      acOption: b.acOption || input.acOption,
      date: b.date,
      slot: b.slot,
      expectedAttendees: b.expectedAttendees,
      additionalInfo: b.additionalInfo,
      status: b.status,
      estimatedAmount: b.totalAmount,
      totalEstimate: b.totalAmount,
      totalAmount: b.totalAmount,
      originalAmount: b.originalAmount,
      packagePrice: b.packagePrice,
      discountAmount: b.discountAmount,
      couponCode: b.couponCode,
      extraCharge: b.extraCharge,
      extraChargeReason: b.extraChargeReason,
      extraCharges: b.extraCharges,
      amountPaid: b.amountPaid,
      balanceDue: b.balanceDue,
      advancePaymentStatus: b.paymentStatus,
      submittedAt: b.submittedAt,
      updatedAt: b.updatedAt,
      applicantName: b.customerName,
      applicantPhone: b.phone,
      applicantEmail: b.email,
      eventDate: b.date,
      timeSlot: b.slot,
      adminRemarks: b.adminRemarks,
    };

    saveBooking(normalized);
    return { success: true, booking: normalized };
  } catch (err: any) {
    // Fallback to local synchronous creation
    return createBooking(input);
  }
}

export function approveBooking(
  id: string,
  userEmail: string = 'manager@hhevents.in'
): { success: boolean; error?: string } {
  const current = getBookings();
  const booking = current.find((b) => b.id === id);
  if (!booking) return { success: false, error: 'Booking reference not found' };

  updateBooking(id, {
    status: 'APPROVED',
    adminRemarks: 'Booking approved by management. Ready for token advance payment and agreement execution.',
  });

  logAuditAction('Booking Approved', id, `Booking approved by ${userEmail}`);
  return { success: true };
}

export function rejectBooking(
  id: string,
  reason: string,
  userEmail: string = 'manager@hhevents.in'
): { success: boolean; error?: string } {
  const current = getBookings();
  const booking = current.find((b) => b.id === id);
  if (!booking) return { success: false, error: 'Booking reference not found' };

  updateBooking(id, {
    status: 'REJECTED',
    rejectionReason: reason || 'Hall unavailable on requested date/slot.',
    adminRemarks: reason || 'Application declined by management.',
  });

  logAuditAction('Booking Rejected', id, `Booking rejected: ${reason}`);
  return { success: true };
}

export function cancelBooking(
  id: string,
  reason?: string,
  userEmail: string = 'manager@hhevents.in'
): { success: boolean; error?: string } {
  const current = getBookings();
  const booking = current.find((b) => b.id === id);
  if (!booking) return { success: false, error: 'Booking reference not found' };

  updateBooking(id, {
    status: 'CANCELLED',
    adminRemarks: reason || 'Booking cancelled at request of customer/manager.',
  });

  logAuditAction('Booking Cancelled', id, `Booking cancelled: ${reason || 'N/A'}`);
  return { success: true };
}

// Async bridge functions for component compatibility
export async function fetchBookingsAsync(): Promise<BookingRequest[]> {
  const synced = await syncBookingsFromServer();
  return synced;
}

export async function fetchMaintenanceAsync(): Promise<MaintenanceRecord[]> {
  try {
    const res = await fetch('/api/maintenance');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) return data;
    }
  } catch {}
  return getStoredMaintenance();
}

export async function updateBookingStatusAsync(
  id: string,
  newStatus: BookingStatus | string,
  remarks?: string,
  userEmail: string = 'manager@hhevents.in'
): Promise<void> {
  const upper = (newStatus || '').toUpperCase();
  const ok = await updateBookingAsync(id, {
    status: upper as any,
    adminRemarks: remarks,
  });
  if (!ok) {
    throw new Error('Failed to update booking status on server');
  }
}

export async function updatePaymentStatusAsync(
  id: string,
  paymentStatus: 'unpaid' | 'paid' | 'waived' | 'advance_paid' | 'fully_paid' | string,
  amount?: number
): Promise<void> {
  try {
    const token = localStorage.getItem('hh_auth_token_v5') || sessionStorage.getItem('hh_auth_token_v5');
    if (token && amount) {
      await fetch(`/api/bookings/${id}/payment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          amount,
          paymentType: paymentStatus === 'fully_paid' ? 'full' : 'advance',
          paymentMethod: 'upi',
        }),
      });
      await syncBookingsFromServer();
      return;
    }
  } catch {}
  updateBooking(id, { advancePaymentStatus: paymentStatus as any });
}

export async function createBookingRequestAsync(payload: any): Promise<BookingRequest> {
  const result = await createBookingAsync({
    customerName: payload.customerName || payload.applicantName || 'Valued Guest',
    phone: payload.phone || payload.applicantPhone || '',
    email: payload.email || payload.applicantEmail || '',
    hall: payload.hall || 'hall_1',
    acOption: payload.acOption || 'ac',
    date: payload.date || payload.eventDate || new Date().toISOString().split('T')[0],
    slot: payload.slot || (payload.timeSlot === 'evening' ? 'evening' : 'day'),
    expectedAttendees: payload.expectedAttendees || payload.estimatedAttendees,
    additionalInfo: payload.additionalInfo || payload.specialRequirements,
    estimatedAmount: payload.totalEstimate || payload.estimatedAmount || 30000,
    packageId: payload.packageId,
    packageName: payload.packageName,
  });

  if (!result.success || !result.booking) {
    throw new Error(result.error || 'Conflict detected or unable to process reservation');
  }
  return result.booking;
}

export const createBookingRequest = createBooking;

export async function fetchAuditLogsAsync(): Promise<AuditLogRecord[]> {
  try {
    const token = localStorage.getItem('hh_auth_token_v5') || sessionStorage.getItem('hh_auth_token_v5');
    if (token) {
      const res = await fetch('/api/audit-logs', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) return data;
      }
    }
  } catch {}
  return getAuditLogs();
}

export async function createMaintenanceRecordAsync(payload: Omit<MaintenanceRecord, 'id'>): Promise<MaintenanceRecord> {
  try {
    const token = localStorage.getItem('hh_auth_token_v5') || sessionStorage.getItem('hh_auth_token_v5');
    if (token) {
      const res = await fetch('/api/maintenance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.maintenance) return data.maintenance;
      }
    }
  } catch {}

  const current = getStoredMaintenance();
  const newRec: MaintenanceRecord = {
    ...payload,
    id: `MNT-${Date.now()}`,
  };
  current.unshift(newRec);
  saveStoredMaintenance(current);
  return newRec;
}

export async function updateMaintenanceStatusAsync(
  id: string,
  status: MaintenanceRecord['status']
): Promise<void> {
  const current = getStoredMaintenance();
  const idx = current.findIndex((m) => m.id === id);
  if (idx !== -1) {
    current[idx].status = status;
    saveStoredMaintenance(current);
  }
}

export function getCancellationFinancials(booking: BookingRequest): {
  refundAmount: number;
  grossPaidBeforeRefund: number;
  retainedAmount: number;
  cancellationReason: string;
} {
  const bObj = booking as any;
  const payments = Array.isArray(bObj.payments) ? bObj.payments : [];
  const refundFromPayments = payments
    .filter((p: any) => p.paymentType === 'refund')
    .reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0);
  const refundAmount = refundFromPayments > 0 ? refundFromPayments : Number(bObj.refundAmount) || 0;

  const grossPaidBeforeRefund =
    payments.length > 0
      ? payments
          .filter((p: any) => p.paymentType !== 'refund')
          .reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0)
      : bObj.amountPaid !== undefined
      ? Number(bObj.amountPaid) + refundAmount
      : 0;

  const retainedAmount = Math.max(0, grossPaidBeforeRefund - refundAmount);
  const rawReason = (bObj.rejectionReason || bObj.adminRemarks || '').trim();
  const cleanReason = rawReason
    .replace(/^Cancelled:\s*/i, '')
    .replace(/^Released by manager via Master Calendar$/i, 'Cancelled by management / client request')
    .trim();

  return {
    refundAmount,
    grossPaidBeforeRefund,
    retainedAmount,
    cancellationReason: cleanReason || 'Cancelled as per customer / management request',
  };
}
