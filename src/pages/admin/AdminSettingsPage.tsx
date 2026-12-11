import React, { useState, useEffect } from 'react';
import {
  Settings,
  Save,
  RotateCcw,
  Building2,
  CheckCircle2,
  Phone,
  Clock,
  ShieldCheck,
  FileText,
  Camera,
  ArrowRight,
  PenTool,
  Upload,
  Trash2,
  Image as ImageIcon,
  MessageSquare,
} from 'lucide-react';
import { AdminLayout } from '../../components/layout/AdminLayout';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { VENUE_INFO } from '../../services/hallData';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_AUTHORIZED_SIGNATURE } from '../../services/defaultSignature';
import {
  DEFAULT_EVENT_ORDER_CAPTION_TEMPLATE,
  DEFAULT_BILL_CAPTION_TEMPLATE,
  DEFAULT_CANCELLED_CAPTION_TEMPLATE,
  DEFAULT_EVENT_ORDER_TERMS,
  DEFAULT_BILL_TERMS,
  CAPTION_PLACEHOLDERS,
  buildEventOrderCaption,
  cacheVenueSettings,
  SETTINGS_CACHE_KEY,
} from '../../services/eventOrderShare';

interface AdminSettingsPageProps {
  navigate: (path: string) => void;
}

const SETTINGS_KEY = SETTINGS_CACHE_KEY;

const SAMPLE_PREVIEW_BOOKING: any = {
  id: 'HH-2026-273638',
  customerName: 'Ibrahim Salethoor',
  phone: '9902834417',
  hall: 'both',
  hallSelection: 'both',
  slot: 'day',
  packageName: 'Full AC Hall',
  date: '2026-12-12',
  packagePrice: 60000,
  originalAmount: 60000,
  discountAmount: 5000,
  discountReason: 'Special Discount',
  extraCharges: [
    { id: 'ex-1', label: 'AC Extra', amount: 5000 },
    { id: 'ex-2', label: 'Water', amount: 1500 },
  ],
  extraCharge: 6500,
  extraChargeReason: 'AC Extra, Water',
  totalAmount: 61500,
  amountPaid: 15000,
  balanceDue: 46500,
  refundAmount: 5000,
  rejectionReason: 'Customer requested cancellation due to date reschedule',
};

export const AdminSettingsPage: React.FC<AdminSettingsPageProps> = ({ navigate }) => {
  const { showToast } = useToast();
  const { token } = useAuth();

  const [primaryPhone, setPrimaryPhone] = useState(VENUE_INFO.primaryPhone);
  const [secondaryPhone, setSecondaryPhone] = useState(VENUE_INFO.secondaryPhone);
  const [whatsappPhone, setWhatsappPhone] = useState(VENUE_INFO.whatsappPhone);
  const [daySlotHours, setDaySlotHours] = useState(VENUE_INFO.daySlotHours);
  const [eveningSlotHours, setEveningSlotHours] = useState(VENUE_INFO.eveningSlotHours);
  const [paymentNotice, setPaymentNotice] = useState(VENUE_INFO.paymentNotice);
  const [address, setAddress] = useState(VENUE_INFO.address);
  const [signatorySignature, setSignatorySignature] = useState<string>(DEFAULT_AUTHORIZED_SIGNATURE);
  const [signatoryName, setSignatoryName] = useState<string>('Authorized Signatory');
  const [eventOrderCaptionTemplate, setEventOrderCaptionTemplate] = useState<string>(
    DEFAULT_EVENT_ORDER_CAPTION_TEMPLATE
  );
  const [billCaptionTemplate, setBillCaptionTemplate] = useState<string>(
    DEFAULT_BILL_CAPTION_TEMPLATE
  );
  const [cancelledCaptionTemplate, setCancelledCaptionTemplate] = useState<string>(
    DEFAULT_CANCELLED_CAPTION_TEMPLATE
  );
  const [activeCaptionTab, setActiveCaptionTab] = useState<'event_order' | 'bill' | 'cancelled'>('event_order');
  const [eventOrderTerms, setEventOrderTerms] = useState<string>(DEFAULT_EVENT_ORDER_TERMS);
  const [billTerms, setBillTerms] = useState<string>(DEFAULT_BILL_TERMS);
  const [showTermsOnBill, setShowTermsOnBill] = useState<boolean>(false);
  const [activeTermsTab, setActiveTermsTab] = useState<'event_order' | 'bill'>('event_order');
  const [isSaving, setIsSaving] = useState(false);

  const getAuthToken = () => {
    return (
      token ||
      localStorage.getItem('hh_auth_token_v5') ||
      sessionStorage.getItem('hh_auth_token_v5') ||
      localStorage.getItem('hh_admin_token') ||
      sessionStorage.getItem('hh_admin_token') ||
      ''
    );
  };

  useEffect(() => {
    // 1. Try loading from server API
    fetch('/api/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          if (data.primaryPhone) setPrimaryPhone(data.primaryPhone);
          if (data.secondaryPhone) setSecondaryPhone(data.secondaryPhone);
          if (data.whatsappPhone) setWhatsappPhone(data.whatsappPhone);
          if (data.daySlotHours) setDaySlotHours(data.daySlotHours);
          if (data.eveningSlotHours) setEveningSlotHours(data.eveningSlotHours);
          if (data.paymentNotice) setPaymentNotice(data.paymentNotice);
          if (data.address) setAddress(data.address);
          if (data.signatorySignature !== undefined && data.signatorySignature !== null) {
            setSignatorySignature(data.signatorySignature);
          } else {
            setSignatorySignature(DEFAULT_AUTHORIZED_SIGNATURE);
          }
          if (data.signatoryName) setSignatoryName(data.signatoryName);
          if (typeof data.eventOrderCaptionTemplate === 'string' && data.eventOrderCaptionTemplate.trim()) {
            setEventOrderCaptionTemplate(data.eventOrderCaptionTemplate);
          }
          if (typeof data.billCaptionTemplate === 'string' && data.billCaptionTemplate.trim()) {
            setBillCaptionTemplate(data.billCaptionTemplate);
          }
          if (typeof data.cancelledCaptionTemplate === 'string' && data.cancelledCaptionTemplate.trim()) {
            setCancelledCaptionTemplate(data.cancelledCaptionTemplate);
          }
          if (typeof data.eventOrderTerms === 'string' && data.eventOrderTerms.trim()) {
            setEventOrderTerms(data.eventOrderTerms);
          }
          if (typeof data.billTerms === 'string' && data.billTerms.trim()) {
            setBillTerms(data.billTerms);
          }
          if (typeof data.showTermsOnBill === 'boolean') {
            setShowTermsOnBill(data.showTermsOnBill);
          }
          cacheVenueSettings(data);
        }
      })
      .catch(() => {
        // Fallback to localStorage
        try {
          const stored = localStorage.getItem(SETTINGS_KEY);
          if (stored) {
            const parsed = JSON.parse(stored);
            if (parsed.primaryPhone) setPrimaryPhone(parsed.primaryPhone);
            if (parsed.secondaryPhone) setSecondaryPhone(parsed.secondaryPhone);
            if (parsed.whatsappPhone) setWhatsappPhone(parsed.whatsappPhone);
            if (parsed.daySlotHours) setDaySlotHours(parsed.daySlotHours);
            if (parsed.eveningSlotHours) setEveningSlotHours(parsed.eveningSlotHours);
            if (parsed.paymentNotice) setPaymentNotice(parsed.paymentNotice);
            if (parsed.address) setAddress(parsed.address);
            if (parsed.signatorySignature !== undefined && parsed.signatorySignature !== null) {
              setSignatorySignature(parsed.signatorySignature);
            } else {
              setSignatorySignature(DEFAULT_AUTHORIZED_SIGNATURE);
            }
            if (parsed.signatoryName) setSignatoryName(parsed.signatoryName);
            if (typeof parsed.eventOrderCaptionTemplate === 'string' && parsed.eventOrderCaptionTemplate.trim()) {
              setEventOrderCaptionTemplate(parsed.eventOrderCaptionTemplate);
            }
            if (typeof parsed.billCaptionTemplate === 'string' && parsed.billCaptionTemplate.trim()) {
              setBillCaptionTemplate(parsed.billCaptionTemplate);
            }
            if (typeof parsed.cancelledCaptionTemplate === 'string' && parsed.cancelledCaptionTemplate.trim()) {
              setCancelledCaptionTemplate(parsed.cancelledCaptionTemplate);
            }
            if (typeof parsed.eventOrderTerms === 'string' && parsed.eventOrderTerms.trim()) {
              setEventOrderTerms(parsed.eventOrderTerms);
            }
            if (typeof parsed.billTerms === 'string' && parsed.billTerms.trim()) {
              setBillTerms(parsed.billTerms);
            }
            if (typeof parsed.showTermsOnBill === 'boolean') {
              setShowTermsOnBill(parsed.showTermsOnBill);
            }
          }
        } catch (e) {
          console.error('Failed to load local settings:', e);
        }
      });
  }, []);

  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, or WebP)', 'error');
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      showToast('Image size should be less than 3MB', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new window.Image();
      img.onload = () => {
        // Create canvas to keep image crisp and lightweight
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 600;
        const scale = Math.min(1, MAX_WIDTH / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/png');
          setSignatorySignature(dataUrl);
          showToast('Signature loaded! Remember to click "Save Settings" to apply.', 'success');
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleClearSignature = () => {
    setSignatorySignature('');
    showToast('Signature removed. Blank signatory line will be displayed.', 'info');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const payload = {
      primaryPhone: primaryPhone.trim(),
      secondaryPhone: secondaryPhone.trim(),
      whatsappPhone: whatsappPhone.trim(),
      daySlotHours: daySlotHours.trim(),
      eveningSlotHours: eveningSlotHours.trim(),
      paymentNotice: paymentNotice.trim(),
      address: address.trim(),
      signatorySignature: signatorySignature || '',
      signatoryName: signatoryName.trim() || 'Authorized Signatory',
      eventOrderCaptionTemplate: eventOrderCaptionTemplate.trim() || DEFAULT_EVENT_ORDER_CAPTION_TEMPLATE,
      billCaptionTemplate: billCaptionTemplate.trim() || DEFAULT_BILL_CAPTION_TEMPLATE,
      cancelledCaptionTemplate: cancelledCaptionTemplate.trim() || DEFAULT_CANCELLED_CAPTION_TEMPLATE,
      eventOrderTerms: eventOrderTerms.trim() || DEFAULT_EVENT_ORDER_TERMS,
      billTerms: billTerms.trim() || DEFAULT_BILL_TERMS,
      showTermsOnBill: Boolean(showTermsOnBill),
      updatedAt: new Date().toISOString(),
    };

    try {
      cacheVenueSettings(payload);

      const activeToken = getAuthToken();
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        showToast('Venue settings & signature successfully saved to server & database!', 'success');
      } else {
        showToast('Saved locally in browser (server responded with notice)', 'info');
      }
    } catch {
      showToast('Venue parameters saved to local browser storage', 'success');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    setPrimaryPhone(VENUE_INFO.primaryPhone);
    setSecondaryPhone(VENUE_INFO.secondaryPhone);
    setWhatsappPhone(VENUE_INFO.whatsappPhone);
    setDaySlotHours(VENUE_INFO.daySlotHours);
    setEveningSlotHours(VENUE_INFO.eveningSlotHours);
    setPaymentNotice(VENUE_INFO.paymentNotice);
    setAddress(VENUE_INFO.address);
    setSignatorySignature('');
    setSignatoryName('Authorized Signatory');
    setEventOrderCaptionTemplate(DEFAULT_EVENT_ORDER_CAPTION_TEMPLATE);
    setBillCaptionTemplate(DEFAULT_BILL_CAPTION_TEMPLATE);
    setEventOrderTerms(DEFAULT_EVENT_ORDER_TERMS);
    setBillTerms(DEFAULT_BILL_TERMS);
    setShowTermsOnBill(false);
    localStorage.removeItem(SETTINGS_KEY);
    showToast('Settings restored to venue defaults', 'info');
  };

  return (
    <AdminLayout
      currentPath="/admin/settings"
      navigate={navigate}
      title="Venue Settings"
      subtitle="Configure operational contact numbers, session timings, and policies"
    >
      <div className="max-w-4xl space-y-6">
        {/* Real Photography Quick Link Card */}
        <Card className="p-6 border-2 border-amber-300 bg-amber-50/60 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold shrink-0">
                <Camera className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 font-serif-heading">
                  Official Real Hall Photographs Manager
                </h3>
                <p className="text-xs text-slate-600">
                  Upload and assign the exact real photographs of H H Events &amp; Conventions for the hero background, halls, and 15 gallery slots.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="gold"
              size="sm"
              onClick={() => navigate('/admin/photos')}
              rightIcon={<ArrowRight className="w-4 h-4" />}
              className="shrink-0"
            >
              Manage Real Photos
            </Button>
          </div>
        </Card>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Contact Numbers */}
          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm space-y-5">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <Phone className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 font-serif-heading">
                  Management Contact Numbers
                </h3>
                <p className="text-xs text-slate-500">Official phone numbers displayed across the public portal</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                  Primary Calling Number
                </label>
                <input
                  type="tel"
                  value={primaryPhone}
                  onChange={(e) => setPrimaryPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                  Secondary Calling Number
                </label>
                <input
                  type="tel"
                  value={secondaryPhone}
                  onChange={(e) => setSecondaryPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                  WhatsApp Contact Number
                </label>
                <input
                  type="tel"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  required
                />
              </div>
            </div>
          </Card>

          {/* Operating Session Hours */}
          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm space-y-5">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 font-serif-heading">
                  Operating Session Timings
                </h3>
                <p className="text-xs text-slate-500">Standardized day and evening booking windows</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                  Day Session Slot
                </label>
                <input
                  type="text"
                  value={daySlotHours}
                  onChange={(e) => setDaySlotHours(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                  Evening Session Slot
                </label>
                <input
                  type="text"
                  value={eveningSlotHours}
                  onChange={(e) => setEveningSlotHours(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  required
                />
              </div>
            </div>
          </Card>

          {/* Direct Payment & Arrangement Notice (Requirement 25) */}
          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm space-y-5">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 font-serif-heading">
                  Payment Arrangement Notice
                </h3>
                <p className="text-xs text-slate-500">Notice displayed to customers stating that payments are handled directly with management</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                Notice Text
              </label>
              <textarea
                value={paymentNotice}
                onChange={(e) => setPaymentNotice(e.target.value)}
                rows={3}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                required
              />
            </div>
          </Card>

          {/* Authorized Signatory & Official Signature for Invoices */}
          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm space-y-5">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <div className="w-9 h-9 rounded-xl bg-[#0082a6]/10 text-[#0082a6] flex items-center justify-center">
                <PenTool className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 font-serif-heading">
                  Authorized Signatory &amp; Stamp / Signature
                </h3>
                <p className="text-xs text-slate-500">
                  Signature image rendered on official Event Order invoices and customer receipts
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                    Signatory Designation Label
                  </label>
                  <input
                    type="text"
                    value={signatoryName}
                    onChange={(e) => setSignatoryName(e.target.value)}
                    placeholder="e.g. Authorized Signatory / General Manager"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-[#0082a6] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                    Upload Signature Image
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#0082a6] text-[#0082a6] hover:bg-[#0082a6]/10 text-xs font-bold transition-all shadow-xs">
                      <Upload className="w-4 h-4" />
                      <span>{signatorySignature ? 'Replace Signature' : 'Choose Signature File'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={handleSignatureUpload}
                        className="hidden"
                      />
                    </label>
                    {signatorySignature && (
                      <button
                        type="button"
                        onClick={handleClearSignature}
                        className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold transition-all cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                    Recommended: Transparent PNG or crisp photo on white paper. If left blank, a clean blank signature area will appear on receipts for physical signing.
                  </p>
                </div>
              </div>

              {/* Live Preview Box (matches Event Order footer layout) */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Invoice Footer Preview
                </span>
                <div className="bg-white p-4 rounded-lg border border-slate-200 max-w-[260px] mx-auto text-center space-y-1 shadow-xs">
                  <div className="text-[11px] font-medium text-slate-700">For : H H Events &amp; Conventions</div>
                  <div className="h-16 flex items-center justify-center border-b border-slate-300 border-dashed my-1">
                    {signatorySignature ? (
                      <img
                        src={signatorySignature}
                        alt="Authorized Signatory"
                        className="max-h-14 max-w-[180px] object-contain mix-blend-multiply"
                      />
                    ) : (
                      <span className="text-[10.5px] text-slate-400 italic">
                        (Blank Signature Area)
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-slate-900">{signatoryName || 'Authorized Signatory'}</div>
                </div>
              </div>
            </div>
          </Card>

          {/* Event Order & Bill WhatsApp Captions Editor */}
          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 font-serif-heading">
                    WhatsApp Event Order, Bill &amp; Cancelled Captions
                  </h3>
                  <p className="text-xs text-slate-500">
                    Customize the WhatsApp message text sent automatically for Event Orders (Confirmed), Bills (Completed), and Cancelled Bookings
                  </p>
                </div>
              </div>

              <Button
                type="submit"
                variant="gold"
                size="sm"
                isLoading={isSaving}
                leftIcon={<Save className="w-3.5 h-3.5" />}
                className="shrink-0 self-start sm:self-auto"
              >
                Save Captions
              </Button>
            </div>

            {/* Caption Mode Selector Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveCaptionTab('event_order')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeCaptionTab === 'event_order'
                      ? 'bg-[#173D35] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Event Order Caption
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCaptionTab('bill')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeCaptionTab === 'bill'
                      ? 'bg-[#173D35] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Bill / Invoice Caption
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCaptionTab('cancelled')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeCaptionTab === 'cancelled'
                      ? 'bg-rose-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-rose-700'
                  }`}
                >
                  Cancelled Booking Caption
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (activeCaptionTab === 'event_order') {
                    setEventOrderCaptionTemplate(DEFAULT_EVENT_ORDER_CAPTION_TEMPLATE);
                    showToast('Event Order caption restored to default (click Save to persist).', 'info');
                  } else if (activeCaptionTab === 'bill') {
                    setBillCaptionTemplate(DEFAULT_BILL_CAPTION_TEMPLATE);
                    showToast('Bill caption restored to default (click Save to persist).', 'info');
                  } else {
                    setCancelledCaptionTemplate(DEFAULT_CANCELLED_CAPTION_TEMPLATE);
                    showToast('Cancelled Booking caption restored to default (click Save to persist).', 'info');
                  }
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2.5 py-1.5 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  Reset{' '}
                  {activeCaptionTab === 'event_order'
                    ? 'Event Order'
                    : activeCaptionTab === 'bill'
                    ? 'Bill'
                    : 'Cancelled'}{' '}
                  Default
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              {/* Template Textarea + Placeholder Chips */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                    {activeCaptionTab === 'event_order'
                      ? 'Event Order WhatsApp Message Template'
                      : activeCaptionTab === 'bill'
                      ? 'Bill / Invoice WhatsApp Message Template'
                      : 'Cancelled Booking WhatsApp Message Template'}
                  </label>
                  <textarea
                    rows={14}
                    value={
                      activeCaptionTab === 'event_order'
                        ? eventOrderCaptionTemplate
                        : activeCaptionTab === 'bill'
                        ? billCaptionTemplate
                        : cancelledCaptionTemplate
                    }
                    onChange={(e) => {
                      if (activeCaptionTab === 'event_order') {
                        setEventOrderCaptionTemplate(e.target.value);
                      } else if (activeCaptionTab === 'bill') {
                        setBillCaptionTemplate(e.target.value);
                      } else {
                        setCancelledCaptionTemplate(e.target.value);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono leading-relaxed focus:ring-2 focus:ring-emerald-600 focus:outline-none bg-white text-slate-900"
                    placeholder="Enter custom WhatsApp caption template..."
                  />
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="text-[10.5px] font-bold text-slate-600 uppercase tracking-wider block">
                    Click to insert dynamic placeholder into message:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {CAPTION_PLACEHOLDERS.map((ph) => (
                      <button
                        key={ph.token}
                        type="button"
                        onClick={() => {
                          if (activeCaptionTab === 'event_order') {
                            setEventOrderCaptionTemplate((prev) => `${prev}${prev.endsWith('\n') || prev.endsWith(' ') ? '' : ' '}${ph.token}`);
                          } else if (activeCaptionTab === 'bill') {
                            setBillCaptionTemplate((prev) => `${prev}${prev.endsWith('\n') || prev.endsWith(' ') ? '' : ' '}${ph.token}`);
                          } else {
                            setCancelledCaptionTemplate((prev) => `${prev}${prev.endsWith('\n') || prev.endsWith(' ') ? '' : ' '}${ph.token}`);
                          }
                        }}
                        title={ph.label}
                        className="px-2 py-1 rounded-md bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[10.5px] font-mono text-slate-800 hover:text-emerald-800 transition-colors cursor-pointer"
                      >
                        {ph.token}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live Sample Preview */}
              <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold text-emerald-900 uppercase tracking-wider">
                    Live WhatsApp Preview (
                    {activeCaptionTab === 'event_order'
                      ? 'Event Order'
                      : activeCaptionTab === 'bill'
                      ? 'Bill'
                      : 'Cancelled'}
                    )
                  </span>
                  <span className="text-[10px] font-semibold text-emerald-700 bg-white px-2 py-0.5 rounded-full border border-emerald-200">
                    Sample Booking
                  </span>
                </div>
                <pre className="text-xs text-slate-800 font-sans whitespace-pre-wrap leading-relaxed bg-white p-3.5 rounded-xl border border-emerald-200/80 max-h-[360px] overflow-y-auto shadow-2xs">
                  {buildEventOrderCaption(
                    {
                      ...SAMPLE_PREVIEW_BOOKING,
                      status:
                        activeCaptionTab === 'bill'
                          ? 'COMPLETED'
                          : activeCaptionTab === 'cancelled'
                          ? 'CANCELLED'
                          : 'CONFIRMED',
                    },
                    {
                      eventOrderTemplate: eventOrderCaptionTemplate,
                      billTemplate: billCaptionTemplate,
                      cancelledTemplate: cancelledCaptionTemplate,
                    }
                  )}
                </pre>
              </div>
            </div>
          </Card>

          {/* Document Terms & Conditions (Event Order Mandatory + Bill Toggleable) */}
          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#0082a6]/10 text-[#0082a6] flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 font-serif-heading">
                    Document Terms &amp; Conditions (Event Order &amp; Bill)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Customize printed &amp; JPG Terms and Conditions. Mandatory on Event Orders; optional toggle for Official Bills.
                  </p>
                </div>
              </div>

              <Button
                type="submit"
                variant="gold"
                size="sm"
                isLoading={isSaving}
                leftIcon={<Save className="w-3.5 h-3.5" />}
                className="shrink-0 self-start sm:self-auto"
              >
                Save Terms
              </Button>
            </div>

            {/* Bill Terms ON/OFF Visibility Toggle Banner */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-900">
                    Show Terms &amp; Conditions on Official Bill / Invoice
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                      showTermsOnBill
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {showTermsOnBill ? 'ON — Printed on Bills' : 'OFF — Blank Space on Bills'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Event Order Terms are always printed (mandatory). When Bill Terms are turned OFF, that section remains cleanly blank on Bills.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={showTermsOnBill}
                onClick={() => setShowTermsOnBill((v) => !v)}
                className={`relative inline-flex h-7 w-14 shrink-0 items-center rounded-full border-2 transition-colors cursor-pointer ${
                  showTermsOnBill
                    ? 'bg-emerald-600 border-emerald-600'
                    : 'bg-slate-300 border-slate-300'
                }`}
                title="Toggle Terms & Conditions on Bills"
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    showTermsOnBill ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Document Selector Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveTermsTab('event_order')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeTermsTab === 'event_order'
                      ? 'bg-[#173D35] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>Event Order Terms</span>
                  <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-amber-400/20 text-amber-300 uppercase">
                    Mandatory
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTermsTab('bill')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeTermsTab === 'bill'
                      ? 'bg-[#173D35] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>Bill / Invoice Terms</span>
                  <span
                    className={`text-[9.5px] px-1.5 py-0.2 rounded uppercase font-bold ${
                      showTermsOnBill
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : 'bg-slate-500/20 text-slate-300'
                    }`}
                  >
                    {showTermsOnBill ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (activeTermsTab === 'event_order') {
                    setEventOrderTerms(DEFAULT_EVENT_ORDER_TERMS);
                    showToast('Event Order terms restored to default (click Save to apply).', 'info');
                  } else {
                    setBillTerms(DEFAULT_BILL_TERMS);
                    showToast('Bill terms restored to default (click Save to apply).', 'info');
                  }
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2.5 py-1.5 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset {activeTermsTab === 'event_order' ? 'Event Order' : 'Bill'} Terms</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              {/* Terms Textarea */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  {activeTermsTab === 'event_order'
                    ? 'Event Order Terms & Conditions Text'
                    : 'Bill / Invoice Terms & Conditions Text'}
                </label>
                <textarea
                  rows={8}
                  value={activeTermsTab === 'event_order' ? eventOrderTerms : billTerms}
                  onChange={(e) => {
                    if (activeTermsTab === 'event_order') {
                      setEventOrderTerms(e.target.value);
                    } else {
                      setBillTerms(e.target.value);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs leading-relaxed focus:ring-2 focus:ring-[#0082a6] focus:outline-none bg-white text-slate-900"
                  placeholder="Enter document terms & conditions (start numbered points with 1), 2), 3)...)"
                />
                <p className="text-[11px] text-slate-500">
                  Tip: Lines beginning with <code className="font-mono bg-slate-100 px-1 rounded">1)</code>,{' '}
                  <code className="font-mono bg-slate-100 px-1 rounded">2)</code>, etc. are printed in bold automatically on Event Orders, Bills, and downloaded JPGs.
                </p>
              </div>

              {/* Live Document Preview Box */}
              <div className="rounded-xl border border-[#0082a6] overflow-hidden bg-white shadow-2xs">
                <div className="bg-[#0082a6] text-white font-bold py-1 px-3 text-[11px] flex items-center justify-between">
                  <span>
                    {activeTermsTab === 'event_order'
                      ? 'Terms and Conditions : (Event Order Preview)'
                      : showTermsOnBill
                      ? 'Terms and Conditions : (Bill Preview)'
                      : 'Bill Bottom-Left Area (Terms Turned OFF)'}
                  </span>
                </div>

                {activeTermsTab === 'bill' && !showTermsOnBill ? (
                  <div className="p-6 text-center space-y-1.5 bg-slate-50/40 min-h-[170px] flex flex-col items-center justify-center">
                    <span className="text-xs font-semibold text-slate-500">
                      Position left cleanly blank on Bills
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Turn ON the switch above anytime to print Bill Terms &amp; Conditions here.
                    </span>
                  </div>
                ) : (
                  <div className="p-3 text-[11px] leading-relaxed text-slate-800 space-y-1 min-h-[170px]">
                    {(activeTermsTab === 'event_order' ? eventOrderTerms : billTerms)
                      .split('\n')
                      .map((line, idx) => {
                        const trimmed = line.trim();
                        if (!trimmed) return <div key={idx} className="h-1" />;
                        const isHeading = /^\d+[).]/.test(trimmed);
                        return (
                          <div
                            key={idx}
                            className={isHeading ? 'font-bold text-slate-900' : 'text-slate-700'}
                          >
                            {line}
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={handleReset}
              leftIcon={<RotateCcw className="w-4 h-4" />}
            >
              Reset to Defaults
            </Button>

            <Button
              type="submit"
              variant="gold"
              size="md"
              isLoading={isSaving}
              leftIcon={<Save className="w-4 h-4" />}
            >
              Save Settings
            </Button>
          </div>
        </form>
      </div>
    </AdminLayout>
  );
};
