import type { Timestamp } from 'firebase/firestore';

export const PLATFORM_NAME = 'Wedding Invitation';

export const DEFAULT_VERSE_REF = '[الروم: 21]';
export const DEFAULT_VERSE_TEXT =
  'وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَاجًا لِّتَسْكُنُوا إِلَيْهَا وَجَعَلَ بَيْنَكُم مَّوَدَّةً وَرَحْمَةً';
export const DEFAULT_PRAYER_TEXT = 'بارك الله لهما، وبارك عليهما، وجمع بينهما في خير';
export const DEFAULT_LOVE_TEXT =
  'من بين كل الناس، قلبي اختارك إنت، والنهارده بنبدأ حكايتنا سوا.';
export const DEFAULT_CLOSING_TEXT = 'شكراً لأنكم جزء من فرحتنا، وجودكم أجمل هدية.';
export const DEFAULT_RSVP_MESSAGE = 'أؤكد حضوري بكل سرور لحفل الزفاف';

// Synchronized verbatim with firebase-blueprint.json and firestore.rules
export const WEDDING_LIMITS = {
  slugMin: 3,
  slugMax: 80,
  brideNameMax: 80,
  groomNameMax: 80,
  verseRefMax: 60,
  verseTextMax: 500,
  prayerTextMax: 400,
  loveTextMax: 800,
  venueNameMax: 160,
  venueAddressMax: 300,
  mapUrlMax: 800,
  mapEmbedUrlMax: 1200,
  whatsappNumberMax: 25,
  rsvpMessageMax: 400,
  closingTextMax: 500,
  musicUrlMax: 1200,
  musicPathMax: 300,
  musicFileNameMax: 200,
} as const;

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const EVENT_DATETIME_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
export const WHATSAPP_REGEX = /^[0-9+\s-]{0,25}$/;

export interface WeddingRecord {
  slug: string;
  brideName: string;
  groomName: string;
  eventDateTime: string;
  verseRef: string;
  verseText: string;
  prayerText: string;
  loveText: string;
  venueName: string;
  venueAddress: string;
  mapUrl: string;
  mapEmbedUrl: string;
  whatsappNumber: string;
  rsvpMessage: string;
  closingText: string;
  musicUrl: string;
  musicPath: string;
  musicFileName: string;
  isActive: boolean;
  ownerUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface WeddingFormValues {
  slug: string;
  brideName: string;
  groomName: string;
  eventDateTime: string;
  verseRef: string;
  verseText: string;
  prayerText: string;
  loveText: string;
  venueName: string;
  venueAddress: string;
  mapUrl: string;
  mapEmbedUrl: string;
  whatsappNumber: string;
  rsvpMessage: string;
  closingText: string;
  isActive: boolean;
}

export function createEmptyWeddingForm(): WeddingFormValues {
  return {
    slug: '',
    brideName: '',
    groomName: '',
    eventDateTime: '',
    verseRef: DEFAULT_VERSE_REF,
    verseText: DEFAULT_VERSE_TEXT,
    prayerText: DEFAULT_PRAYER_TEXT,
    loveText: DEFAULT_LOVE_TEXT,
    venueName: '',
    venueAddress: '',
    mapUrl: '',
    mapEmbedUrl: '',
    whatsappNumber: '',
    rsvpMessage: DEFAULT_RSVP_MESSAGE,
    closingText: DEFAULT_CLOSING_TEXT,
    isActive: true,
  };
}
