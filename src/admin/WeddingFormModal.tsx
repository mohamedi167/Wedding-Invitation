import React, { useEffect, useState } from 'react';
import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  Check,
  Copy,
  ExternalLink,
  Music,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType, storage } from '../firebase/config';
import {
  createEmptyWeddingForm,
  WEDDING_LIMITS,
  type WeddingFormValues,
  type WeddingRecord,
} from '../types/wedding';
import {
  buildAdminShareWhatsappUrl,
  generateWeddingSlug,
  getWeddingShareUrl,
  normalizeWeddingPayload,
  validateWeddingForm,
} from '../utils/wedding';

interface WeddingFormModalProps {
  open: boolean;
  mode: 'create' | 'edit' | 'duplicate';
  initialWedding: WeddingRecord | null;
  adminUid: string;
  onClose: () => void;
  onSaved: (wedding: WeddingRecord) => void;
}

const MAX_AUDIO_BYTES = 20 * 1024 * 1024;

function sanitizeStorageFileName(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
  return cleaned || 'song.mp3';
}

export function WeddingFormModal({
  open,
  mode,
  initialWedding,
  adminUid,
  onClose,
  onSaved,
}: WeddingFormModalProps) {
  const [values, setValues] = useState<WeddingFormValues>(createEmptyWeddingForm);
  const [musicFile, setMusicFile] = useState<File | null>(null);
  const [currentMusic, setCurrentMusic] = useState<{
    musicUrl: string;
    musicPath: string;
    musicFileName: string;
  }>({ musicUrl: '', musicPath: '', musicFileName: '' });
  const [removeExistingMusic, setRemoveExistingMusic] = useState(false);

  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedWedding, setSavedWedding] = useState<WeddingRecord | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setSavedWedding(null);
    setMusicFile(null);
    setUploadProgress(null);
    setRemoveExistingMusic(false);
    setCopiedLink(false);

    if (mode === 'create' || !initialWedding) {
      setValues({
        ...createEmptyWeddingForm(),
        slug: generateWeddingSlug('', ''),
      });
      setCurrentMusic({ musicUrl: '', musicPath: '', musicFileName: '' });
    } else if (mode === 'duplicate') {
      setValues({
        slug: generateWeddingSlug(initialWedding.brideName, initialWedding.groomName),
        brideName: initialWedding.brideName,
        groomName: initialWedding.groomName,
        eventDateTime: initialWedding.eventDateTime,
        verseRef: initialWedding.verseRef,
        verseText: initialWedding.verseText,
        prayerText: initialWedding.prayerText,
        loveText: initialWedding.loveText,
        venueName: initialWedding.venueName,
        venueAddress: initialWedding.venueAddress,
        mapUrl: initialWedding.mapUrl,
        mapEmbedUrl: initialWedding.mapEmbedUrl,
        whatsappNumber: initialWedding.whatsappNumber,
        rsvpMessage: initialWedding.rsvpMessage,
        closingText: initialWedding.closingText,
        isActive: true,
      });
      // Keep music clean on duplicate so Storage path stays owned strictly by the new slug
      setCurrentMusic({ musicUrl: '', musicPath: '', musicFileName: '' });
    } else {
      setValues({
        slug: initialWedding.slug,
        brideName: initialWedding.brideName,
        groomName: initialWedding.groomName,
        eventDateTime: initialWedding.eventDateTime,
        verseRef: initialWedding.verseRef,
        verseText: initialWedding.verseText,
        prayerText: initialWedding.prayerText,
        loveText: initialWedding.loveText,
        venueName: initialWedding.venueName,
        venueAddress: initialWedding.venueAddress,
        mapUrl: initialWedding.mapUrl,
        mapEmbedUrl: initialWedding.mapEmbedUrl,
        whatsappNumber: initialWedding.whatsappNumber,
        rsvpMessage: initialWedding.rsvpMessage,
        closingText: initialWedding.closingText,
        isActive: initialWedding.isActive,
      });
      setCurrentMusic({
        musicUrl: initialWedding.musicUrl || '',
        musicPath: initialWedding.musicPath || '',
        musicFileName: initialWedding.musicFileName || '',
      });
    }
  }, [open, mode, initialWedding]);

  if (!open) return null;

  const isEdit = mode === 'edit' && Boolean(initialWedding);

  const updateField = <K extends keyof WeddingFormValues>(key: K, val: WeddingFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: val }));
  };

  const handleRegenerateSlug = () => {
    updateField('slug', generateWeddingSlug(values.brideName, values.groomName));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      setErrorMsg('يرجى اختيار ملف صوتي صحيح (MP3 / M4A / WAV).');
      e.target.value = '';
      return;
    }
    if (file.size >= MAX_AUDIO_BYTES) {
      setErrorMsg('حجم الأغنية يجب أن يكون أقل من 20 ميجابايت.');
      e.target.value = '';
      return;
    }
    setErrorMsg('');
    setMusicFile(file);
    setRemoveExistingMusic(false);
  };

  const uploadAudioFile = async (slug: string, file: File) => {
    const safeName = sanitizeStorageFileName(file.name);
    const objectPath = `weddings/${slug}/${Date.now()}-${safeName}`;
    const storageRef = ref(storage, objectPath);
    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type || 'audio/mpeg',
    });

    const musicUrl = await new Promise<string>((resolve, reject) => {
      task.on(
        'state_changed',
        (snap) => {
          const pct = Math.round((snap.bytesTransferred / snap.totalBytes) * 100);
          setUploadProgress(pct);
        },
        (err) => reject(err),
        async () => {
          try {
            const url = await getDownloadURL(task.snapshot.ref);
            resolve(url);
          } catch (err) {
            reject(err);
          }
        }
      );
    });

    return {
      musicUrl,
      musicPath: objectPath,
      musicFileName: file.name.slice(0, WEDDING_LIMITS.musicFileNameMax),
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const validationError = validateWeddingForm(values);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    const normalized = normalizeWeddingPayload(values);
    const slug = normalized.slug;

    setSaving(true);
    try {
      let musicState = removeExistingMusic
        ? { musicUrl: '', musicPath: '', musicFileName: '' }
        : { ...currentMusic };

      const previousMusicPath = isEdit ? initialWedding?.musicPath || '' : '';

      if (musicFile) {
        musicState = await uploadAudioFile(slug, musicFile);
      }

      const docRef = doc(db, 'weddings', slug);

      if (isEdit && initialWedding) {
        const updatePayload = {
          brideName: normalized.brideName,
          groomName: normalized.groomName,
          eventDateTime: normalized.eventDateTime,
          verseRef: normalized.verseRef,
          verseText: normalized.verseText,
          prayerText: normalized.prayerText,
          loveText: normalized.loveText,
          venueName: normalized.venueName,
          venueAddress: normalized.venueAddress,
          mapUrl: normalized.mapUrl,
          mapEmbedUrl: normalized.mapEmbedUrl,
          whatsappNumber: normalized.whatsappNumber,
          rsvpMessage: normalized.rsvpMessage,
          closingText: normalized.closingText,
          musicUrl: musicState.musicUrl,
          musicPath: musicState.musicPath,
          musicFileName: musicState.musicFileName,
          isActive: normalized.isActive,
          updatedAt: serverTimestamp(),
        };

        try {
          await updateDoc(docRef, updatePayload);
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `weddings/${slug}`);
        }

        // Clean up replaced/removed Storage file silently after Firestore succeeds
        if (previousMusicPath && previousMusicPath !== musicState.musicPath) {
          void deleteObject(ref(storage, previousMusicPath)).catch(() => {});
        }

        const updatedRecord: WeddingRecord = {
          ...initialWedding,
          ...updatePayload,
          slug,
          ownerUid: initialWedding.ownerUid,
          updatedAt: initialWedding.updatedAt,
        };
        setSavedWedding(updatedRecord);
        onSaved(updatedRecord);
      } else {
        const createPayload = {
          ...normalized,
          musicUrl: musicState.musicUrl,
          musicPath: musicState.musicPath,
          musicFileName: musicState.musicFileName,
          ownerUid: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        try {
          await setDoc(docRef, createPayload);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `weddings/${slug}`);
        }

        const createdRecord: WeddingRecord = {
          ...normalized,
          musicUrl: musicState.musicUrl,
          musicPath: musicState.musicPath,
          musicFileName: musicState.musicFileName,
          ownerUid: adminUid,
        };
        setSavedWedding(createdRecord);
        onSaved(createdRecord);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('storage/unauthorized')) {
        setErrorMsg('تعذر رفع الأغنية: تأكد من تفعيل Storage Rules وإضافة UID حسابك في admins.');
      } else if (msg.includes('already-exists')) {
        setErrorMsg('هذا الرابط مستخدم بالفعل، اختر slug آخر.');
      } else if (msg.includes('permission') || msg.includes('insufficient')) {
        setErrorMsg('تعذر الحفظ بسبب صلاحيات Firestore. تأكد من نشر القواعد ووجود UID في admins.');
      } else {
        setErrorMsg('حدث خطأ أثناء الحفظ، يرجى المحاولة مرة أخرى.');
      }
    } finally {
      setSaving(false);
      setUploadProgress(null);
    }
  };

  const handleCopySavedLink = async () => {
    if (!savedWedding) return;
    try {
      await navigator.clipboard.writeText(getWeddingShareUrl(savedWedding.slug));
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const inputClass =
    'w-full min-h-[44px] rounded-[6px] border border-[#D4AF37]/32 bg-[#3F0613]/85 px-3.5 py-2.5 text-[#F6E8BA] placeholder:text-[#D4AF37]/42 focus:outline-none focus:border-[#D4AF37] font-amiri text-base transition-colors';
  const labelClass = 'block font-amiri text-sm text-[#EEDB9A] mb-1.5';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/72 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wedding-form-title"
    >
      <div
        dir="rtl"
        className="w-full sm:max-w-2xl max-h-[94dvh] flex flex-col rounded-t-2xl sm:rounded-xl border border-[#D4AF37]/40 bg-[#560B1C] text-[#F2DF9F] shadow-2xl overflow-hidden"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#D4AF37]/25 bg-[#460715]">
          <h2 id="wedding-form-title" className="font-ruqaa text-2xl text-[#D4AF37]">
            {isEdit ? 'تعديل بيانات الفرح' : mode === 'duplicate' ? 'نسخ الفرح برابط جديد' : 'إضافة فرح جديد'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-10 h-10 rounded-lg border border-[#D4AF37]/30 flex items-center justify-center text-[#EEDB9A] hover:bg-[#D4AF37]/15 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success Screen Showing Link Immediately */}
        {savedWedding ? (
          <div className="p-6 sm:p-8 space-y-6 overflow-y-auto text-center">
            <div className="w-14 h-14 mx-auto rounded-full border border-[#D4AF37] bg-[#D4AF37]/15 flex items-center justify-center text-[#D4AF37]">
              <Check className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <h3 className="font-ruqaa text-3xl text-[#D4AF37]">تم الحفظ بنجاح</h3>
              <p className="font-amiri text-lg text-[#F2DF9F]/90">
                دعوة {savedWedding.brideName} &amp; {savedWedding.groomName} جاهزة للمشاركة.
              </p>
            </div>

            <div className="rounded-lg border border-[#D4AF37]/35 bg-[#3B0612] p-4 text-left" dir="ltr">
              <p className="font-mono text-xs sm:text-sm text-[#F3E19E] break-all select-all">
                {getWeddingShareUrl(savedWedding.slug)}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={handleCopySavedLink}
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#D4AF37] text-[#4A0817] font-amiri font-bold text-base hover:bg-[#E7C95B] transition-colors cursor-pointer"
              >
                {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedLink ? 'تم النسخ' : 'نسخ اللينك'}</span>
              </button>
              <a
                href={buildAdminShareWhatsappUrl(savedWedding)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-lg border border-[#D4AF37]/60 text-[#F4E4AE] font-amiri text-base hover:bg-[#D4AF37]/15 transition-colors"
              >
                <span>إرسال واتساب</span>
              </a>
              <a
                href={getWeddingShareUrl(savedWedding.slug)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-lg border border-[#D4AF37]/60 text-[#F4E4AE] font-amiri text-base hover:bg-[#D4AF37]/15 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>معاينة</span>
              </a>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-8 rounded-lg text-[#D4AF37] hover:text-[#F6E8BA] font-amiri text-base cursor-pointer"
            >
              العودة للقائمة
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
              {errorMsg ? (
                <div className="rounded-lg border border-red-400/50 bg-red-950/60 px-4 py-3 text-red-100 font-amiri text-base">
                  {errorMsg}
                </div>
              ) : null}

              {/* Couple Names */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="brideName" className={labelClass}>
                    اسم العروسة *
                  </label>
                  <input
                    id="brideName"
                    type="text"
                    required
                    maxLength={WEDDING_LIMITS.brideNameMax}
                    value={values.brideName}
                    onChange={(e) => updateField('brideName', e.target.value)}
                    placeholder="مثال: شهد"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="groomName" className={labelClass}>
                    اسم العريس *
                  </label>
                  <input
                    id="groomName"
                    type="text"
                    required
                    maxLength={WEDDING_LIMITS.groomNameMax}
                    value={values.groomName}
                    onChange={(e) => updateField('groomName', e.target.value)}
                    placeholder="مثال: زياد"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Slug + DateTime */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="slug" className={labelClass}>
                    الرابط الخاص (slug بالإنجليزي) *
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="slug"
                      type="text"
                      dir="ltr"
                      required
                      disabled={isEdit}
                      maxLength={WEDDING_LIMITS.slugMax}
                      value={values.slug}
                      onChange={(e) => updateField('slug', e.target.value.toLowerCase())}
                      placeholder="shahd-ziad-7k2m"
                      className={`${inputClass} font-mono text-sm ${isEdit ? 'opacity-65 cursor-not-allowed' : ''}`}
                    />
                    {!isEdit ? (
                      <button
                        type="button"
                        onClick={handleRegenerateSlug}
                        title="توليد رابط تلقائي"
                        aria-label="توليد رابط تلقائي"
                        className="min-w-[44px] min-h-[44px] rounded-[6px] border border-[#D4AF37]/45 text-[#D4AF37] hover:bg-[#D4AF37]/15 flex items-center justify-center cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    ) : null}
                  </div>
                </div>
                <div>
                  <label htmlFor="eventDateTime" className={labelClass}>
                    التاريخ والساعة (بتوقيت القاهرة) *
                  </label>
                  <input
                    id="eventDateTime"
                    type="datetime-local"
                    required
                    dir="ltr"
                    value={values.eventDateTime}
                    onChange={(e) => updateField('eventDateTime', e.target.value)}
                    className={`${inputClass} font-mono text-sm`}
                  />
                </div>
              </div>

              {/* Verse */}
              <div className="space-y-3 pt-2 border-t border-[#D4AF37]/18">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="verseText" className={labelClass}>
                      نص الآية *
                    </label>
                    <textarea
                      id="verseText"
                      required
                      rows={2}
                      maxLength={WEDDING_LIMITS.verseTextMax}
                      value={values.verseText}
                      onChange={(e) => updateField('verseText', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="verseRef" className={labelClass}>
                      مرجع الآية *
                    </label>
                    <input
                      id="verseRef"
                      type="text"
                      required
                      maxLength={WEDDING_LIMITS.verseRefMax}
                      value={values.verseRef}
                      onChange={(e) => updateField('verseRef', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="prayerText" className={labelClass}>
                    الدعاء *
                  </label>
                  <input
                    id="prayerText"
                    type="text"
                    required
                    maxLength={WEDDING_LIMITS.prayerTextMax}
                    value={values.prayerText}
                    onChange={(e) => updateField('prayerText', e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="loveText" className={labelClass}>
                    كلام الحب *
                  </label>
                  <textarea
                    id="loveText"
                    required
                    rows={2}
                    maxLength={WEDDING_LIMITS.loveTextMax}
                    value={values.loveText}
                    onChange={(e) => updateField('loveText', e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="closingText" className={labelClass}>
                    كلمة الختام *
                  </label>
                  <input
                    id="closingText"
                    type="text"
                    required
                    maxLength={WEDDING_LIMITS.closingTextMax}
                    value={values.closingText}
                    onChange={(e) => updateField('closingText', e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Venue & Maps */}
              <div className="space-y-4 pt-2 border-t border-[#D4AF37]/18">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="venueName" className={labelClass}>
                      اسم القاعة *
                    </label>
                    <input
                      id="venueName"
                      type="text"
                      required
                      maxLength={WEDDING_LIMITS.venueNameMax}
                      value={values.venueName}
                      onChange={(e) => updateField('venueName', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="venueAddress" className={labelClass}>
                      عنوان القاعة *
                    </label>
                    <input
                      id="venueAddress"
                      type="text"
                      required
                      maxLength={WEDDING_LIMITS.venueAddressMax}
                      value={values.venueAddress}
                      onChange={(e) => updateField('venueAddress', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="mapUrl" className={labelClass}>
                    لينك الخريطة (Google Maps)
                  </label>
                  <input
                    id="mapUrl"
                    type="url"
                    dir="ltr"
                    maxLength={WEDDING_LIMITS.mapUrlMax}
                    value={values.mapUrl}
                    onChange={(e) => updateField('mapUrl', e.target.value)}
                    placeholder="https://maps.app.goo.gl/..."
                    className={`${inputClass} font-mono text-sm`}
                  />
                </div>

                <div>
                  <label htmlFor="mapEmbedUrl" className={labelClass}>
                    لينك تضمين الخريطة (اختياري — يُولّد تلقائياً من العنوان إن تُرك فارغاً)
                  </label>
                  <input
                    id="mapEmbedUrl"
                    type="text"
                    dir="ltr"
                    maxLength={WEDDING_LIMITS.mapEmbedUrlMax}
                    value={values.mapEmbedUrl}
                    onChange={(e) => updateField('mapEmbedUrl', e.target.value)}
                    placeholder="https://www.google.com/maps/embed?..."
                    className={`${inputClass} font-mono text-sm`}
                  />
                </div>
              </div>

              {/* WhatsApp RSVP */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#D4AF37]/18">
                <div>
                  <label htmlFor="whatsappNumber" className={labelClass}>
                    رقم واتساب العروسين (مثال: 201012345678)
                  </label>
                  <input
                    id="whatsappNumber"
                    type="tel"
                    dir="ltr"
                    maxLength={WEDDING_LIMITS.whatsappNumberMax}
                    value={values.whatsappNumber}
                    onChange={(e) => updateField('whatsappNumber', e.target.value)}
                    placeholder="201012345678"
                    className={`${inputClass} font-mono text-sm`}
                  />
                </div>
                <div>
                  <label htmlFor="rsvpMessage" className={labelClass}>
                    رسالة تأكيد الحضور التلقائية
                  </label>
                  <input
                    id="rsvpMessage"
                    type="text"
                    maxLength={WEDDING_LIMITS.rsvpMessageMax}
                    value={values.rsvpMessage}
                    onChange={(e) => updateField('rsvpMessage', e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Song Upload to Firebase Storage */}
              <div className="space-y-3 pt-2 border-t border-[#D4AF37]/18">
                <span className={labelClass}>أغنية العروسين (صوت حتى 20 ميجابايت)</span>
                <div className="rounded-lg border border-dashed border-[#D4AF37]/42 bg-[#3F0613]/60 p-4 space-y-3">
                  {musicFile ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Music className="w-5 h-5 text-[#D4AF37] shrink-0" />
                        <span className="font-amiri text-sm truncate">{musicFile.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMusicFile(null)}
                        className="min-h-[36px] px-3 rounded text-xs text-red-200 hover:bg-red-900/40 cursor-pointer shrink-0"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : currentMusic.musicUrl && !removeExistingMusic ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Music className="w-5 h-5 text-[#D4AF37] shrink-0" />
                        <span className="font-amiri text-sm truncate">
                          {currentMusic.musicFileName || 'ملف صوتي مرفوع'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRemoveExistingMusic(true)}
                        className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded text-xs text-red-200 hover:bg-red-900/40 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>إزالة</span>
                      </button>
                    </div>
                  ) : (
                    <p className="font-amiri text-sm text-[#EEDB9A]/70">
                      لم يتم اختيار أغنية بعد.
                    </p>
                  )}

                  <label className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#D4AF37]/50 text-[#F4E4AE] hover:bg-[#D4AF37]/15 transition-colors font-amiri text-sm cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>{currentMusic.musicUrl || musicFile ? 'تغيير الأغنية' : 'رفع أغنية'}</span>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>

                  {uploadProgress !== null ? (
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-[#2C030C] overflow-hidden">
                        <div
                          className="h-full bg-[#D4AF37] transition-all duration-150"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                      <p className="font-mono text-xs text-[#D4AF37] tabular-nums">
                        {uploadProgress}%
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Active toggle */}
              <div className="flex items-center justify-between pt-2 border-t border-[#D4AF37]/18">
                <div>
                  <p className="font-amiri text-base text-[#F2DF9F]">حالة الدعوة</p>
                  <p className="font-amiri text-xs text-[#EEDB9A]/68">
                    عند الإيقاف سيظهر للضيوف «الدعوة غير متاحة»
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => updateField('isActive', !values.isActive)}
                  className={`min-h-[40px] px-4 rounded-lg border font-amiri text-sm transition-colors cursor-pointer ${
                    values.isActive
                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#4A0817] font-bold'
                      : 'border-[#D4AF37]/35 bg-[#3F0613] text-[#EEDB9A]'
                  }`}
                >
                  {values.isActive ? 'مفعّلة' : 'متوقفة'}
                </button>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-[#D4AF37]/25 bg-[#460715]">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="min-h-[44px] px-5 rounded-lg border border-[#D4AF37]/35 text-[#EEDB9A] hover:bg-[#D4AF37]/10 font-amiri text-base cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-7 rounded-lg bg-[#D4AF37] text-[#4A0817] hover:bg-[#E7C95B] font-amiri font-bold text-base transition-colors cursor-pointer disabled:opacity-60"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ الفرح'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
