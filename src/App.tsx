import { useEffect, useRef, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { MoreVertical, Volume2, VolumeX } from 'lucide-react';
import { EnvelopeOverlay, type EnvelopePhase } from './components/EnvelopeOverlay';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CornerOrnament, GoldDivider } from './components/GoldOrnaments';
import { InvitationContent } from './components/InvitationContent';
import { db } from './firebase/config';
import { PLATFORM_NAME, SLUG_REGEX, type WeddingRecord } from './types/wedding';
import { sanitizeExternalUrl } from './utils/wedding';

function AdminDotsMenu() {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  return (
    <div ref={menuRef} className="fixed top-4 left-4 z-50">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="خيارات"
        aria-expanded={open}
        className="w-9 h-9 rounded-full flex items-center justify-center text-[#D4AF37]/40 hover:text-[#D4AF37] hover:bg-[#4A0817]/50 transition-colors cursor-pointer"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {open ? (
        <div
          dir="rtl"
          className="absolute top-10 left-0 min-w-[136px] rounded-lg border border-[#D4AF37]/40 bg-[#460715]/95 backdrop-blur-sm shadow-[0_10px_28px_rgba(12,1,4,0.65)] py-1.5"
        >
          <a
            href="/admin"
            className="flex items-center px-3.5 py-2.5 text-sm font-amiri text-[#F2DF9F] hover:bg-[#D4AF37]/15 hover:text-[#D4AF37] transition-colors whitespace-nowrap"
          >
            لوحة الإدارة
          </a>
        </div>
      ) : null}
    </div>
  );
}

function UnavailableScreen() {
  return (
    <div
      dir="rtl"
      className="min-h-dvh paper-canvas flex items-center justify-center p-6 text-center relative"
    >
      <AdminDotsMenu />
      <div className="pointer-events-none fixed inset-3 sm:inset-5 border border-[#D4AF37]/25 rounded-sm">
        <CornerOrnament className="absolute -top-px -right-px w-10 h-10 sm:w-14 sm:h-14" flipX />
        <CornerOrnament className="absolute -top-px -left-px w-10 h-10 sm:w-14 sm:h-14" />
        <CornerOrnament className="absolute -bottom-px -right-px w-10 h-10 sm:w-14 sm:h-14" flipX flipY />
        <CornerOrnament className="absolute -bottom-px -left-px w-10 h-10 sm:w-14 sm:h-14" flipY />
      </div>

      <div className="relative z-10 max-w-md w-full letter-stock border border-[#D4AF37]/42 rounded-[8px] px-8 py-14 space-y-6 shadow-[0_28px_60px_rgba(20,2,7,0.65)]">
        <GoldDivider className="max-w-[180px]" />
        <h1 className="font-ruqaa text-4xl text-[#D4AF37]">الدعوة غير متاحة</h1>
        <p className="font-amiri text-lg text-[#F2DF9F]/85 leading-relaxed">
          الرابط غير صحيح أو تم إيقاف الدعوة مؤقتاً.
        </p>
        <GoldDivider className="max-w-[180px]" />
        <p className="font-brand text-xs tracking-[0.26em] text-[#D4AF37]/72 uppercase pt-2">
          {PLATFORM_NAME}
        </p>
      </div>
    </div>
  );
}

function WeddingGuestApp() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [wedding, setWedding] = useState<WeddingRecord | null>(null);
  const [phase, setPhase] = useState<EnvelopePhase>('closed');
  const [isMuted, setIsMuted] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const phaseTimersRef = useRef<number[]>([]);

  useEffect(() => {
    document.title = PLATFORM_NAME;
    const params = new URLSearchParams(window.location.search);
    const rawSlug = (params.get('w') || '').trim().toLowerCase();

    if (!rawSlug || !SLUG_REGEX.test(rawSlug)) {
      setStatus('unavailable');
      return;
    }

    let cancelled = false;

    async function loadWedding() {
      try {
        const snap = await getDoc(doc(db, 'weddings', rawSlug));
        if (cancelled) return;
        if (!snap.exists()) {
          setStatus('unavailable');
          return;
        }
        const data = snap.data() as WeddingRecord;
        if (!data.isActive) {
          setStatus('unavailable');
          return;
        }
        setWedding(data);
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        // Missing or inactive slugs return PERMISSION_DENIED to guests by design.
        console.warn('Invitation unavailable for slug:', rawSlug, err);
        setStatus('unavailable');
      }
    }

    void loadWedding();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current !== null) {
        window.clearInterval(fadeTimerRef.current);
      }
      phaseTimersRef.current.forEach((id) => window.clearTimeout(id));
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  const safeMusicUrl = wedding ? sanitizeExternalUrl(wedding.musicUrl) : '';

  const startMusicWithFade = () => {
    const audio = audioRef.current;
    if (!audio || !safeMusicUrl) return;
    try {
      audio.volume = 0;
      audio.muted = false;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // If browser still blocks autoplay, keep unmuted UI ready for manual toggle
          setIsMuted(true);
        });
      }
      setIsMuted(false);
      if (fadeTimerRef.current !== null) {
        window.clearInterval(fadeTimerRef.current);
      }
      const targetVolume = 0.85;
      const stepMs = 100;
      const increment = targetVolume / 32; // Smooth ~3.2s fade-in
      fadeTimerRef.current = window.setInterval(() => {
        if (!audioRef.current) {
          if (fadeTimerRef.current !== null) window.clearInterval(fadeTimerRef.current);
          return;
        }
        if (audioRef.current.muted) {
          return;
        }
        const nextVol = Math.min(targetVolume, audioRef.current.volume + increment);
        audioRef.current.volume = nextVol;
        if (nextVol >= targetVolume && fadeTimerRef.current !== null) {
          window.clearInterval(fadeTimerRef.current);
          fadeTimerRef.current = null;
        }
      }, stepMs);
    } catch {
      setIsMuted(true);
    }
  };

  const handleOpenEnvelope = () => {
    if (status !== 'ready' || phase !== 'closed') return;

    startMusicWithFade();
    setPhase('glowing');

    const t1 = window.setTimeout(() => setPhase('opening'), 520);
    const t2 = window.setTimeout(() => setPhase('rising'), 1120);
    const t3 = window.setTimeout(() => setPhase('opened'), 2050);
    phaseTimersRef.current = [t1, t2, t3];
  };

  const handleToggleMute = () => {
    const audio = audioRef.current;
    if (!audio || !safeMusicUrl) return;
    if (audio.paused) {
      audio.muted = false;
      audio.volume = Math.max(audio.volume, 0.75);
      void audio.play().catch(() => {});
      setIsMuted(false);
      return;
    }
    const nextMuted = !isMuted;
    audio.muted = nextMuted;
    setIsMuted(nextMuted);
  };

  if (status === 'unavailable') {
    return <UnavailableScreen />;
  }

  return (
    <div className="relative min-h-dvh bg-[#6D0F24]">
      <AdminDotsMenu />

      {/* Hidden audio element loaded from Firebase Storage for this slug only */}
      {safeMusicUrl ? (
        <audio ref={audioRef} src={safeMusicUrl} loop preload="none" />
      ) : null}

      {/* Closed / animating 3D Envelope (stays closed with zero default names while loading) */}
      <EnvelopeOverlay
        phase={phase}
        isLoading={status === 'loading'}
        onOpen={handleOpenEnvelope}
      />

      {/* Invitation Content (rendered once fetched; revealed smoothly after envelope opens) */}
      {wedding ? <InvitationContent wedding={wedding} visible={phase === 'opened'} /> : null}

      {/* Small fixed mute/unmute audio button (only when song exists & envelope is opened) */}
      {safeMusicUrl && phase === 'opened' ? (
        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
          title={isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
          className="fixed bottom-5 left-5 z-50 w-11 h-11 rounded-full border border-[#D4AF37]/75 bg-[#4A0817]/90 text-[#F2DF9F] backdrop-blur-sm flex items-center justify-center shadow-[0_8px_22px_rgba(12,1,4,0.55)] hover:bg-[#D4AF37] hover:text-[#4A0817] transition-colors cursor-pointer"
        >
          {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WeddingGuestApp />
    </ErrorBoundary>
  );
}
