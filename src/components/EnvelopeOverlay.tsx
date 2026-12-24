import { PLATFORM_NAME } from '../types/wedding';
import { CornerOrnament, FingerprintSealSvg, GoldDivider } from './GoldOrnaments';

export type EnvelopePhase = 'closed' | 'glowing' | 'opening' | 'rising' | 'opened';

interface EnvelopeOverlayProps {
  phase: EnvelopePhase;
  isLoading: boolean;
  onOpen: () => void;
}

export function EnvelopeOverlay({ phase, isLoading, onOpen }: EnvelopeOverlayProps) {
  const isGlowing = phase === 'glowing' || phase === 'opening' || phase === 'rising';
  const isFlapOpen = phase === 'opening' || phase === 'rising' || phase === 'opened';
  const isLetterRising = phase === 'rising' || phase === 'opened';
  const isFadingOut = phase === 'opened';

  return (
    <div
      className={`fixed inset-0 z-40 flex flex-col items-center justify-center paper-canvas px-4 py-8 transition-opacity duration-700 ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="غلاف دعوة الزفاف"
    >
      {/* Subtle outer gold hairline frame */}
      <div className="pointer-events-none fixed inset-3 sm:inset-5 border border-[#D4AF37]/25 rounded-sm">
        <CornerOrnament className="absolute -top-px -right-px w-10 h-10 sm:w-14 sm:h-14" flipX />
        <CornerOrnament className="absolute -top-px -left-px w-10 h-10 sm:w-14 sm:h-14" />
        <CornerOrnament className="absolute -bottom-px -right-px w-10 h-10 sm:w-14 sm:h-14" flipX flipY />
        <CornerOrnament className="absolute -bottom-px -left-px w-10 h-10 sm:w-14 sm:h-14" flipY />
      </div>

      {/* 3D Full-Focus Envelope */}
      <div className="envelope-stage relative w-full max-w-[390px] sm:max-w-[440px] aspect-[3/4] max-h-[76dvh] flex items-center justify-center">
        <div className="envelope-body relative w-full h-full rounded-[6px] shadow-[0_32px_70px_rgba(20,1,6,0.72)] border border-[#D4AF37]/38 overflow-visible bg-[#540A1A]">
          {/* Envelope interior back lining */}
          <div
            className="absolute inset-0 rounded-[5px] overflow-hidden"
            style={{
              background:
                'radial-gradient(circle at 50% 35%, #7F152D 0%, #460715 78%, #34040F 100%)',
            }}
          >
            <div className="absolute inset-2 border border-[#D4AF37]/20 rounded-[3px]" />
          </div>

          {/* Inner rising letter card (strictly blank during loading / closed so zero default names leak) */}
          <div
            className={`envelope-letter absolute inset-x-4 top-8 bottom-6 letter-stock rounded-[4px] border border-[#D4AF37]/50 shadow-[0_12px_32px_rgba(12,1,4,0.65)] flex flex-col items-center justify-center px-6 text-center z-10 ${
              isLetterRising ? '-translate-y-[42%] scale-[1.03] opacity-100' : 'translate-y-0 opacity-95'
            }`}
          >
            <div className="absolute inset-2.5 border border-[#D4AF37]/28 pointer-events-none" />
            <GoldDivider className="mb-4 opacity-85" />
            <p className="font-brand text-lg sm:text-xl tracking-[0.18em] text-[#D4AF37]">
              {PLATFORM_NAME}
            </p>
            <p className="font-amiri text-sm text-[#F2DF9F]/75 mt-2">
              {isLetterRising ? 'بكل الحب ندعوكم لمشاركتنا فرحتنا' : ''}
            </p>
            <GoldDivider className="mt-4 opacity-85" />
          </div>

          {/* Left & Right envelope side folds */}
          <svg
            viewBox="0 0 100 133"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full z-20"
            aria-hidden="true"
          >
            <polygon points="0,0 50,66.5 0,133" fill="#630D20" />
            <polygon points="100,0 50,66.5 100,133" fill="#5B0B1D" />
            <line x1="0" y1="0" x2="50" y2="66.5" stroke="#D4AF37" strokeOpacity="0.32" strokeWidth="0.45" />
            <line x1="100" y1="0" x2="50" y2="66.5" stroke="#D4AF37" strokeOpacity="0.32" strokeWidth="0.45" />
            {/* Bottom triangular pocket fold */}
            <polygon points="0,133 50,59 100,133" fill="url(#bottomFoldGrad)" />
            <polyline
              points="0,133 50,59 100,133"
              fill="none"
              stroke="#D4AF37"
              strokeOpacity="0.48"
              strokeWidth="0.55"
            />
            <defs>
              <linearGradient id="bottomFoldGrad" x1="50" y1="59" x2="50" y2="133" gradientUnits="userSpaceOnUse">
                <stop stopColor="#721026" />
                <stop offset="1" stopColor="#4F0919" />
              </linearGradient>
            </defs>
          </svg>

          {/* Subtle luxury paper texture sheen over pocket */}
          <div
            className="pointer-events-none absolute inset-0 z-20 opacity-20 mix-blend-soft-light rounded-[5px]"
            style={{
              backgroundImage: "url('/src/assets/images/burgundy_paper_bg_1798121693718.jpg')",
              backgroundSize: 'cover',
            }}
          />

          {/* Top 3D triangular flap */}
          <div
            className={`envelope-flap absolute top-0 inset-x-0 h-[55%] z-30 ${
              isFlapOpen ? 'envelope-flap-open' : ''
            }`}
          >
            <svg
              viewBox="0 0 100 73"
              preserveAspectRatio="none"
              className="w-full h-full drop-shadow-[0_14px_18px_rgba(20,1,6,0.45)]"
              aria-hidden="true"
            >
              <polygon points="0,0 100,0 50,71" fill="url(#topFlapGrad)" />
              <polyline
                points="0.8,0 50,70.2 99.2,0"
                fill="none"
                stroke="#D4AF37"
                strokeOpacity="0.65"
                strokeWidth="0.65"
              />
              <polyline
                points="6,0 50,61.5 94,0"
                fill="none"
                stroke="#D4AF37"
                strokeOpacity="0.25"
                strokeWidth="0.35"
              />
              <defs>
                <linearGradient id="topFlapGrad" x1="50" y1="0" x2="50" y2="71" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#791128" />
                  <stop offset="0.68" stopColor="#650D21" />
                  <stop offset="1" stopColor="#520919" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          {/* Centered Pulsing Gold Wax Seal with Glowing Fingerprint */}
          <div className="absolute inset-x-0 top-[51%] -translate-y-1/2 z-40 flex flex-col items-center">
            <button
              type="button"
              onClick={onOpen}
              disabled={isLoading || phase !== 'closed'}
              aria-label="المس البصمة لفتح الدعوة"
              className={`group relative w-28 h-28 sm:w-32 sm:h-32 rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F2DF9F] focus-visible:ring-offset-4 focus-visible:ring-offset-[#6D0F24] transition-transform ${
                phase === 'closed'
                  ? 'seal-pulse cursor-pointer active:scale-95'
                  : isGlowing
                    ? 'seal-glow-burst cursor-default'
                    : 'opacity-0 pointer-events-none'
              }`}
            >
              {/* Generated realistic embossed antique gold wax seal disc */}
              <div className="absolute inset-0 rounded-full overflow-hidden shadow-[inset_0_2px_6px_rgba(255,246,204,0.6),inset_0_-4px_10px_rgba(92,66,10,0.6)] border border-[#F5E39F]/70 bg-[#C79C2B]">
                <img
                  src="/src/assets/images/gold_seal_disc_1798121694775.jpg"
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover scale-[1.32] pointer-events-none select-none"
                />
              </div>

              {/* Inner radial golden glow burst when touched */}
              <span
                className={`absolute inset-1 rounded-full transition-opacity duration-500 ${
                  isGlowing
                    ? 'opacity-100 bg-[radial-gradient(circle,rgba(255,244,196,0.92)_0%,rgba(212,175,55,0.45)_55%,transparent_100%)]'
                    : 'opacity-0 group-hover:opacity-35 bg-[radial-gradient(circle,rgba(255,244,196,0.75)_0%,transparent_70%)]'
                }`}
              />

              {/* Centered fingerprint glyph */}
              <span className="relative z-10 flex items-center justify-center">
                {isLoading ? (
                  <span
                    className="w-7 h-7 rounded-full border-2 border-[#580D1E]/35 border-t-[#580D1E] animate-spin"
                    aria-label="جاري التحميل"
                  />
                ) : (
                  <FingerprintSealSvg glowing={isGlowing} />
                )}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Prompt directly under the envelope */}
      <div
        className={`relative z-30 mt-7 text-center transition-opacity duration-500 ${
          phase === 'closed' ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <p className="font-amiri text-xl sm:text-2xl text-[#F2DF9F] tracking-wide drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
          {isLoading ? 'جاري تجهيز الدعوة...' : 'المس البصمة لفتح الدعوة'}
        </p>
        <p className="font-brand text-[11px] tracking-[0.28em] text-[#D4AF37]/70 mt-3 uppercase">
          {PLATFORM_NAME}
        </p>
      </div>
    </div>
  );
}
