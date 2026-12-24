import {
  EVENT_DATETIME_REGEX,
  SLUG_REGEX,
  WEDDING_LIMITS,
  WHATSAPP_REGEX,
  type WeddingFormValues,
  type WeddingRecord,
} from '../types/wedding';

const ARABIC_TRANSLIT_MAP: Record<string, string> = {
  ا: 'a',
  أ: 'a',
  إ: 'e',
  آ: 'a',
  ء: 'a',
  ؤ: 'o',
  ئ: 'e',
  ب: 'b',
  ت: 't',
  ة: 'a',
  ث: 'th',
  ج: 'g',
  ح: 'h',
  خ: 'kh',
  د: 'd',
  ذ: 'z',
  ر: 'r',
  ز: 'z',
  س: 's',
  ش: 'sh',
  ص: 's',
  ض: 'd',
  ط: 't',
  ظ: 'z',
  ع: 'a',
  غ: 'gh',
  ف: 'f',
  ق: 'q',
  ك: 'k',
  ل: 'l',
  م: 'm',
  ن: 'n',
  ه: 'h',
  و: 'w',
  ي: 'y',
  ى: 'a',
};

function randomSuffix(length = 4): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < length; i++) {
    result += chars[bytes[i] % chars.length];
  }
  return result;
}

export function slugifyPart(raw: string): string {
  let out = '';
  for (const ch of raw.trim().toLowerCase()) {
    if (ARABIC_TRANSLIT_MAP[ch]) {
      out += ARABIC_TRANSLIT_MAP[ch];
    } else if (/[a-z0-9]/.test(ch)) {
      out += ch;
    } else if (/[\s_-]/.test(ch)) {
      out += '-';
    }
  }
  return out.replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
}

export function generateWeddingSlug(brideName: string, groomName: string): string {
  const b = slugifyPart(brideName);
  const g = slugifyPart(groomName);
  const suffix = randomSuffix(4);
  const base = [b, g].filter(Boolean).join('-') || 'wedding';
  const combined = `${base}-${suffix}`.replace(/-+/g, '-').slice(0, WEDDING_LIMITS.slugMax);
  return SLUG_REGEX.test(combined) ? combined : `wedding-${suffix}`;
}

export function getWeddingShareUrl(slug: string): string {
  if (typeof window === 'undefined') {
    return `/?w=${encodeURIComponent(slug)}`;
  }
  return `${window.location.origin}/?w=${encodeURIComponent(slug)}`;
}

export function sanitizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function extractAndSanitizeMapEmbedUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  let candidate = trimmed;
  // Allow pasting full Google Maps <iframe> snippet and safely extract its src attribute
  if (trimmed.toLowerCase().includes('<iframe')) {
    const match = trimmed.match(/src\s*=\s*["']([^"']+)["']/i);
    if (match?.[1]) {
      candidate = match[1].trim();
    } else {
      return '';
    }
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return '';
    const host = parsed.hostname.toLowerCase();
    const isGoogleMapsHost =
      host === 'www.google.com' ||
      host === 'maps.google.com' ||
      host === 'google.com' ||
      host.endsWith('.google.com');
    const isEmbedPath =
      parsed.pathname.startsWith('/maps/embed') ||
      (parsed.pathname === '/maps' && parsed.searchParams.get('output') === 'embed');
    if (isGoogleMapsHost && isEmbedPath) {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function buildFallbackEmbedUrl(venueName: string, venueAddress: string): string {
  const query = [venueName.trim(), venueAddress.trim()].filter(Boolean).join(', ');
  if (!query) return '';
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
}

export function buildWhatsappUrl(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  const encoded = encodeURIComponent(text.trim());
  return encoded ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/${digits}`;
}

export function buildGuestRsvpUrl(wedding: WeddingRecord): string {
  const baseMessage =
    wedding.rsvpMessage.trim() ||
    `أؤكد حضوري بكل سرور لحفل زفاف ${wedding.brideName} و${wedding.groomName}`;
  const fullMessage = `${baseMessage} — ${wedding.brideName} & ${wedding.groomName}`;
  return buildWhatsappUrl(wedding.whatsappNumber, fullMessage);
}

export function buildAdminShareWhatsappUrl(wedding: WeddingRecord): string {
  const link = getWeddingShareUrl(wedding.slug);
  const msg = `دعوة زفاف ${wedding.brideName} & ${wedding.groomName}\nتتشرف بدعوتكم لمشاركتنا فرحتنا\n${link}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

// Convert YYYY-MM-DDTHH:mm treated as Africa/Cairo local wall time into UTC epoch ms
export function parseCairoDateTimeToUtcMs(eventDateTime: string): number | null {
  if (!EVENT_DATETIME_REGEX.test(eventDateTime)) return null;
  const [datePart, timePart] = eventDateTime.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  if (!year || !month || !day || hour === undefined || minute === undefined) return null;

  const naiveUtc = Date.UTC(year, month - 1, day, hour, minute, 0);

  const getOffsetMinutes = (utcMs: number): number => {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Cairo',
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const parts = dtf.formatToParts(new Date(utcMs));
    const lookup = (type: string) => Number(parts.find((p) => p.type === type)?.value || '0');
    const h = lookup('hour') === 24 ? 0 : lookup('hour');
    const tzAsUtc = Date.UTC(
      lookup('year'),
      lookup('month') - 1,
      lookup('day'),
      h,
      lookup('minute'),
      lookup('second')
    );
    return (tzAsUtc - utcMs) / 60000;
  };

  // Two-pass adjustment handles DST transitions cleanly
  const firstOffset = getOffsetMinutes(naiveUtc);
  const pass1 = naiveUtc - firstOffset * 60000;
  const secondOffset = getOffsetMinutes(pass1);
  return naiveUtc - secondOffset * 60000;
}

export interface CountdownState {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
  isValid: boolean;
}

export function getCairoCountdown(eventDateTime: string, nowMs = Date.now()): CountdownState {
  const targetMs = parseCairoDateTimeToUtcMs(eventDateTime);
  if (targetMs === null) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false, isValid: false };
  }
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true, isValid: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, isPast: false, isValid: true };
}

export function formatCairoArabicDate(eventDateTime: string): {
  weekday: string;
  dateLabel: string;
  timeLabel: string;
} {
  const targetMs = parseCairoDateTimeToUtcMs(eventDateTime);
  if (targetMs === null) {
    return { weekday: '', dateLabel: eventDateTime, timeLabel: '' };
  }
  const date = new Date(targetMs);
  const weekday = new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'Africa/Cairo',
    weekday: 'long',
  }).format(date);
  const dateLabel = new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'Africa/Cairo',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
  const timeLabel = new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'Africa/Cairo',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  return { weekday, dateLabel, timeLabel };
}

function toIcsUtcString(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

export function downloadWeddingIcs(wedding: WeddingRecord): void {
  const startMs = parseCairoDateTimeToUtcMs(wedding.eventDateTime);
  if (startMs === null) return;
  const endMs = startMs + 4 * 60 * 60 * 1000;
  const summary = `حفل زفاف ${wedding.brideName} & ${wedding.groomName}`;
  const location = [wedding.venueName, wedding.venueAddress].filter(Boolean).join(' - ');
  const descriptionLines = [
    wedding.prayerText,
    wedding.mapUrl ? `الموقع: ${wedding.mapUrl}` : '',
    `Wedding Invitation`,
  ].filter(Boolean);

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Wedding Invitation//AR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${wedding.slug}@wedding-invitation`,
    `DTSTAMP:${toIcsUtcString(Date.now())}`,
    `DTSTART:${toIcsUtcString(startMs)}`,
    `DTEND:${toIcsUtcString(endMs)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `DESCRIPTION:${escapeIcsText(descriptionLines.join('\n'))}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${wedding.slug}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function validateWeddingForm(values: WeddingFormValues): string | null {
  const slug = values.slug.trim().toLowerCase();
  if (slug.length < WEDDING_LIMITS.slugMin || slug.length > WEDDING_LIMITS.slugMax || !SLUG_REGEX.test(slug)) {
    return 'الرابط (slug) يجب أن يكون بالإنجليزية بحروف صغيرة وأرقام وشرطات فقط (من 3 إلى 80 حرفاً).';
  }
  if (!values.brideName.trim() || values.brideName.trim().length > WEDDING_LIMITS.brideNameMax) {
    return 'يرجى إدخال اسم العروسة بشكل صحيح.';
  }
  if (!values.groomName.trim() || values.groomName.trim().length > WEDDING_LIMITS.groomNameMax) {
    return 'يرجى إدخال اسم العريس بشكل صحيح.';
  }
  if (!EVENT_DATETIME_REGEX.test(values.eventDateTime.trim())) {
    return 'يرجى تحديد تاريخ وساعة الفرح.';
  }
  if (!values.verseRef.trim() || values.verseRef.trim().length > WEDDING_LIMITS.verseRefMax) {
    return 'يرجى إدخال مرجع الآية.';
  }
  if (!values.verseText.trim() || values.verseText.trim().length > WEDDING_LIMITS.verseTextMax) {
    return 'يرجى إدخال نص الآية (بحد أقصى 500 حرف).';
  }
  if (!values.prayerText.trim() || values.prayerText.trim().length > WEDDING_LIMITS.prayerTextMax) {
    return 'يرجى إدخال نص الدعاء (بحد أقصى 400 حرف).';
  }
  if (!values.loveText.trim() || values.loveText.trim().length > WEDDING_LIMITS.loveTextMax) {
    return 'يرجى إدخال كلام الحب (بحد أقصى 800 حرف).';
  }
  if (!values.venueName.trim() || values.venueName.trim().length > WEDDING_LIMITS.venueNameMax) {
    return 'يرجى إدخال اسم القاعة.';
  }
  if (!values.venueAddress.trim() || values.venueAddress.trim().length > WEDDING_LIMITS.venueAddressMax) {
    return 'يرجى إدخال عنوان القاعة.';
  }
  if (values.mapUrl.trim()) {
    const safe = sanitizeExternalUrl(values.mapUrl);
    if (!safe || safe.length > WEDDING_LIMITS.mapUrlMax) {
      return 'لينك الخريطة يجب أن يبدأ بـ https:// أو http://.';
    }
  }
  if (values.mapEmbedUrl.trim()) {
    const safeEmbed = extractAndSanitizeMapEmbedUrl(values.mapEmbedUrl);
    if (!safeEmbed || safeEmbed.length > WEDDING_LIMITS.mapEmbedUrlMax) {
      return 'لينك تضمين الخريطة غير صالح (اتركه فارغاً للتوليد التلقائي من اسم القاعة والعنوان).';
    }
  }
  if (values.whatsappNumber.trim() && !WHATSAPP_REGEX.test(values.whatsappNumber.trim())) {
    return 'رقم الواتساب يجب أن يحتوي على أرقام فقط (مع إمكانية + في البداية).';
  }
  if (values.rsvpMessage.trim().length > WEDDING_LIMITS.rsvpMessageMax) {
    return 'رسالة تأكيد الحضور طويلة جداً (الحد الأقصى 400 حرف).';
  }
  if (!values.closingText.trim() || values.closingText.trim().length > WEDDING_LIMITS.closingTextMax) {
    return 'يرجى إدخال نص الختام (بحد أقصى 500 حرف).';
  }
  return null;
}

export function normalizeWeddingPayload(values: WeddingFormValues) {
  return {
    slug: values.slug.trim().toLowerCase(),
    brideName: values.brideName.trim().slice(0, WEDDING_LIMITS.brideNameMax),
    groomName: values.groomName.trim().slice(0, WEDDING_LIMITS.groomNameMax),
    eventDateTime: values.eventDateTime.trim().slice(0, 16),
    verseRef: values.verseRef.trim().slice(0, WEDDING_LIMITS.verseRefMax),
    verseText: values.verseText.trim().slice(0, WEDDING_LIMITS.verseTextMax),
    prayerText: values.prayerText.trim().slice(0, WEDDING_LIMITS.prayerTextMax),
    loveText: values.loveText.trim().slice(0, WEDDING_LIMITS.loveTextMax),
    venueName: values.venueName.trim().slice(0, WEDDING_LIMITS.venueNameMax),
    venueAddress: values.venueAddress.trim().slice(0, WEDDING_LIMITS.venueAddressMax),
    mapUrl: sanitizeExternalUrl(values.mapUrl).slice(0, WEDDING_LIMITS.mapUrlMax),
    mapEmbedUrl: extractAndSanitizeMapEmbedUrl(values.mapEmbedUrl).slice(0, WEDDING_LIMITS.mapEmbedUrlMax),
    whatsappNumber: values.whatsappNumber.trim().slice(0, WEDDING_LIMITS.whatsappNumberMax),
    rsvpMessage: values.rsvpMessage.trim().slice(0, WEDDING_LIMITS.rsvpMessageMax),
    closingText: values.closingText.trim().slice(0, WEDDING_LIMITS.closingTextMax),
    isActive: Boolean(values.isActive),
  };
}
