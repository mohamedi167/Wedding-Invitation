import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarPlus, ExternalLink, Heart, MapPin, MessageCircle } from 'lucide-react';
import { PLATFORM_NAME, type WeddingRecord } from '../types/wedding';
import {
  buildFallbackEmbedUrl,
  buildGuestRsvpUrl,
  downloadWeddingIcs,
  extractAndSanitizeMapEmbedUrl,
  formatCairoArabicDate,
  getCairoCountdown,
  sanitizeExternalUrl,
} from '../utils/wedding';
import { CornerOrnament, GoldDivider, GoldRosePetals } from './GoldOrnaments';

interface InvitationContentProps {
  wedding: WeddingRecord;
  visible: boolean;
}

function useScrollReveal(active: boolean) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active || !containerRef.current) return;
    const nodes = containerRef.current.querySelectorAll<HTMLElement>('.reveal-section');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.14, rootMargin: '0px 0px -24px 0px' }
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [active]);

  return containerRef;
}

function toArabicPad(n: number): string {
  return String(n).padStart(2, '0');
}

export function InvitationContent({ wedding, visible }: InvitationContentProps) {
  const revealRef = useScrollReveal(visible);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [calendarSaved, setCalendarSaved] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [visible]);

  const dateInfo = useMemo(
    () => formatCairoArabicDate(wedding.eventDateTime),
    [wedding.eventDateTime]
  );

  const countdown = useMemo(
    () => getCairoCountdown(wedding.eventDateTime, nowMs),
    [wedding.eventDateTime, nowMs]
  );

  const safeMapLink = useMemo(
    () => sanitizeExternalUrl(wedding.mapUrl),
    [wedding.mapUrl]
  );

  const embedUrl = useMemo(() => {
    const explicit = extractAndSanitizeMapEmbedUrl(wedding.mapEmbedUrl);
    if (explicit) return explicit;
    return buildFallbackEmbedUrl(wedding.venueName, wedding.venueAddress);
  }, [wedding.mapEmbedUrl, wedding.venueName, wedding.venueAddress]);

  const rsvpUrl = useMemo(() => buildGuestRsvpUrl(wedding), [wedding]);

  const handleAddCalendar = () => {
    downloadWeddingIcs(wedding);
    setCalendarSaved(true);
    window.setTimeout(() => setCalendarSaved(false), 3000);
  };

  return (
    <main
      ref={revealRef}
      dir="rtl"
      className={`min-h-dvh paper-canvas relative transition-opacity duration-700 ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Subtle fixed gold hairline viewport accent */}
      <div className="pointer-events-none fixed inset-2.5 sm:inset-4 border border-[#D4AF37]/20 rounded-sm z-10" />

      <div className="relative z-20 mx-auto w-full max-w-xl px-5 sm:px-8 py-12 sm:py-16 space-y-16 sm:space-y-20">
        {/* 1. Hero Names with Falling Golden Rose Petals */}
        <section className="relative reveal-section is-visible letter-stock rounded-[8px] border border-[#D4AF37]/42 px-6 py-14 sm:py-20 text-center overflow-hidden shadow-[0_24px_60px_rgba(22,2,8,0.62)]">
          <GoldRosePetals />
          <CornerOrnament className="absolute top-2 right-2 w-11 h-11" flipX />
          <CornerOrnament className="absolute top-2 left-2 w-11 h-11" />
          <CornerOrnament className="absolute bottom-2 right-2 w-11 h-11" flipX flipY />
          <CornerOrnament className="absolute bottom-2 left-2 w-11 h-11" flipY />

          <div className="relative z-10 space-y-5">
            <p className="font-amiri text-base sm:text-lg text-[#EEDB9A]/85">
              بسم الله الرحمن الرحيم
            </p>
            <GoldDivider />

            <h1 className="font-ruqaa text-[clamp(2.5rem,11vw,4.35rem)] leading-[1.35] gold-foil-text py-2 [text-wrap:balance]">
              <span>{wedding.brideName}</span>
              <span className="block sm:inline font-brand text-[0.72em] text-[#D4AF37] mx-3 font-normal">
                &amp;
              </span>
              <span>{wedding.groomName}</span>
            </h1>

            <GoldDivider />
            <p className="font-amiri text-lg sm:text-xl text-[#F2DF9F]/90 pt-1">
              نتشرف بدعوتكم لمشاركتنا أجمل ليالي العمر
            </p>
          </div>
        </section>

        {/* 2. Date, Time, Cairo Countdown, and Add to Calendar */}
        <section className="reveal-section text-center space-y-7 px-2">
          <div className="space-y-2">
            {dateInfo.weekday ? (
              <p className="font-amiri text-lg text-[#D4AF37]">{dateInfo.weekday}</p>
            ) : null}
            <p className="font-ruqaa text-3xl sm:text-4xl text-[#F4E4AE] leading-snug">
              {dateInfo.dateLabel}
            </p>
            {dateInfo.timeLabel ? (
              <p className="font-amiri text-xl text-[#EEDB9A]/90">
                الساعة {dateInfo.timeLabel} · بتوقيت القاهرة
              </p>
            ) : null}
          </div>

          {countdown.isValid ? (
            countdown.isPast ? (
              <p className="font-amiri text-xl text-[#D4AF37]">
                لقد حانت لحظة الفرح، نسأل الله لهما السعادة الدائمة
              </p>
            ) : (
              <div
                className="grid grid-cols-4 gap-2.5 sm:gap-3.5 max-w-md mx-auto pt-1"
                aria-label="العد التنازلي للفرح بتوقيت القاهرة"
              >
                {[
                  { label: 'ثانية', value: countdown.seconds },
                  { label: 'دقيقة', value: countdown.minutes },
                  { label: 'ساعة', value: countdown.hours },
                  { label: 'يوم', value: countdown.days },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-[6px] border border-[#D4AF37]/38 bg-[#4E0919]/65 py-3.5 px-1.5 backdrop-blur-xs"
                  >
                    <div className="font-brand text-3xl sm:text-4xl text-[#F3E19E] tabular-nums leading-none">
                      {toArabicPad(unit.value)}
                    </div>
                    <div className="font-amiri text-sm text-[#D4AF37]/90 mt-2">
                      {unit.label}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : null}

          <div className="pt-2">
            <button
              type="button"
              onClick={handleAddCalendar}
              className="min-h-[48px] inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-full border border-[#D4AF37] bg-[#550B1C]/80 text-[#F4E4AE] hover:bg-[#D4AF37] hover:text-[#4E0919] transition-colors font-amiri text-lg cursor-pointer whitespace-nowrap"
            >
              <CalendarPlus className="w-5 h-5 shrink-0" />
              <span>{calendarSaved ? 'تم تجهيز ملف التقويم' : 'أضف للتقويم'}</span>
            </button>
          </div>
        </section>

        <GoldDivider className="reveal-section" />

        {/* 3. Quranic Verse */}
        <section className="reveal-section text-center space-y-4 px-4">
          <p className="font-amiri text-2xl sm:text-[1.72rem] leading-[2.1] text-[#F5E7B5] [text-wrap:balance]">
            ﴿{wedding.verseText}﴾
          </p>
          <p className="font-amiri text-base text-[#D4AF37]">{wedding.verseRef}</p>
        </section>

        {/* 4. Prayer */}
        <section className="reveal-section text-center letter-stock rounded-[8px] border border-[#D4AF37]/30 px-6 py-9 space-y-3">
          <GoldDivider className="max-w-[160px]" />
          <p className="font-amiri text-xl sm:text-2xl leading-[1.9] text-[#F3E2A3]">
            {wedding.prayerText}
          </p>
        </section>

        {/* 5. Love Message */}
        <section className="reveal-section text-center px-3 space-y-4">
          <Heart className="w-5 h-5 mx-auto text-[#D4AF37] fill-[#D4AF37]/30" aria-hidden="true" />
          <p className="font-amiri text-xl sm:text-2xl leading-[1.95] text-[#F6E8BA] [text-wrap:balance]">
            {wedding.loveText}
          </p>
        </section>

        <GoldDivider className="reveal-section" />

        {/* 6. Venue, Address, Embedded Map, Open Location */}
        <section className="reveal-section letter-stock rounded-[8px] border border-[#D4AF37]/38 overflow-hidden text-center shadow-[0_18px_46px_rgba(22,2,8,0.52)]">
          <div className="px-6 pt-9 pb-6 space-y-2.5">
            <MapPin className="w-6 h-6 mx-auto text-[#D4AF37]" aria-hidden="true" />
            <h2 className="font-ruqaa text-3xl sm:text-[2.15rem] text-[#F4E3AA]">
              {wedding.venueName}
            </h2>
            <p className="font-amiri text-lg text-[#EEDB9A]/90 leading-relaxed">
              {wedding.venueAddress}
            </p>
          </div>

          {embedUrl ? (
            <div className="relative w-full h-56 sm:h-64 border-y border-[#D4AF37]/30 bg-[#480716]">
              <iframe
                title={`خريطة ${wedding.venueName}`}
                src={embedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="w-full h-full border-0 grayscale-[20%] contrast-[1.04]"
              />
            </div>
          ) : null}

          {safeMapLink ? (
            <div className="p-6">
              <a
                href={safeMapLink}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] inline-flex items-center justify-center gap-2.5 px-7 py-3 rounded-full border border-[#D4AF37] text-[#F4E4AE] hover:bg-[#D4AF37] hover:text-[#4E0919] transition-colors font-amiri text-lg whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4 shrink-0" />
                <span>افتح اللوكيشن</span>
              </a>
            </div>
          ) : (
            <div className="pb-6" />
          )}
        </section>

        {/* 7. WhatsApp RSVP Button */}
        {rsvpUrl ? (
          <section className="reveal-section text-center space-y-3">
            <a
              href={rsvpUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[52px] inline-flex items-center justify-center gap-2.5 px-9 py-3.5 rounded-full bg-[#D4AF37] text-[#4A0817] hover:bg-[#E7C95B] transition-colors font-amiri font-bold text-xl shadow-[0_12px_30px_rgba(20,2,7,0.48)] whitespace-nowrap"
            >
              <MessageCircle className="w-5 h-5 shrink-0" />
              <span>أكد حضورك</span>
            </a>
          </section>
        ) : null}

        {/* 8. Closing Message & Couple Names */}
        <section className="reveal-section text-center pt-4 pb-8 space-y-6">
          <GoldDivider />
          <p className="font-amiri text-xl sm:text-2xl leading-[1.9] text-[#F3E2A3] max-w-md mx-auto [text-wrap:balance]">
            {wedding.closingText}
          </p>
          <p className="font-ruqaa text-3xl sm:text-4xl text-[#D4AF37] leading-relaxed">
            {wedding.brideName} <span className="font-brand text-2xl mx-1.5">&amp;</span>{' '}
            {wedding.groomName}{' '}
            <span className="inline-block text-[#D4AF37]" aria-label="قلب">
              ♥
            </span>
          </p>

          {/* Subtle fixed platform signature */}
          <footer className="pt-8 border-t border-[#D4AF37]/20">
            <p className="font-brand text-xs tracking-[0.26em] text-[#D4AF37]/72 uppercase">
              {PLATFORM_NAME}
            </p>
          </footer>
        </section>
      </div>
    </main>
  );
}
