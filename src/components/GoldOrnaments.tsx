import React from 'react';

export function GoldDivider({ className = '' }: { className?: string }) {
  return (
    <div
      className={`flex items-center justify-center gap-3 w-full max-w-[260px] mx-auto ${className}`}
      aria-hidden="true"
    >
      <span className="h-px flex-1 bg-gradient-to-l from-[#D4AF37]/70 to-transparent" />
      <svg width="26" height="16" viewBox="0 0 26 16" fill="none" className="shrink-0">
        <path
          d="M13 1L16.5 8L13 15L9.5 8L13 1Z"
          stroke="#D4AF37"
          strokeWidth="1.1"
          fill="#D4AF37"
          fillOpacity="0.18"
        />
        <circle cx="3.5" cy="8" r="1.4" fill="#D4AF37" fillOpacity="0.85" />
        <circle cx="22.5" cy="8" r="1.4" fill="#D4AF37" fillOpacity="0.85" />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-r from-[#D4AF37]/70 to-transparent" />
    </div>
  );
}

export function CornerOrnament({
  className = '',
  flipX = false,
  flipY = false,
}: {
  className?: string;
  flipX?: boolean;
  flipY?: boolean;
}) {
  const sx = flipX ? -1 : 1;
  const sy = flipY ? -1 : 1;
  return (
    <svg
      width="56"
      height="56"
      viewBox="0 0 56 56"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
      style={{ transform: `scale(${sx}, ${sy})` }}
      aria-hidden="true"
    >
      <path
        d="M3 53V15C3 8.37258 8.37258 3 15 3H53"
        stroke="#D4AF37"
        strokeOpacity="0.7"
        strokeWidth="1.1"
      />
      <path
        d="M9 47V18C9 13.0294 13.0294 9 18 9H47"
        stroke="#D4AF37"
        strokeOpacity="0.38"
        strokeWidth="0.9"
      />
      <path
        d="M15 3C15 9.5 11.5 15 3 15"
        stroke="#D4AF37"
        strokeOpacity="0.65"
        strokeWidth="1"
      />
      <circle cx="14" cy="14" r="1.8" fill="#D4AF37" fillOpacity="0.8" />
    </svg>
  );
}

export function FingerprintSealSvg({ glowing = false }: { glowing?: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={`w-12 h-12 sm:w-14 sm:h-14 transition-all duration-500 ${
        glowing ? 'drop-shadow-[0_0_16px_rgba(255,235,160,0.95)] scale-110' : 'drop-shadow-[0_1px_2px_rgba(68,9,22,0.65)]'
      }`}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        d="M17.5 28.5C17.5 20.492 23.992 14 32 14C40.008 14 46.5 20.492 46.5 28.5C46.5 34.8 45.2 41.2 42.1 46.8"
        stroke={glowing ? '#FFF6D6' : '#580D1E'}
        strokeWidth="2.1"
      />
      <path
        d="M14.5 34.5C14.1 32.5 13.8 30.5 13.8 28.5C13.8 18.4 21.95 10.2 32 10.2C42.05 10.2 50.2 18.4 50.2 28.5C50.2 31.8 49.7 35.1 48.7 38.2"
        stroke={glowing ? '#FFF6D6' : '#580D1E'}
        strokeWidth="1.9"
        strokeOpacity="0.88"
      />
      <path
        d="M21.4 31.5C21.4 23.6 26.15 18 32 18C37.85 18 42.6 23.1 42.6 29.4C42.6 36.2 40.9 43.2 37.3 49.2"
        stroke={glowing ? '#FFF6D6' : '#580D1E'}
        strokeWidth="2.1"
      />
      <path
        d="M25.2 30.8C25.2 26.1 28.25 22.1 32 22.1C35.75 22.1 38.8 25.5 38.8 29.8C38.8 37.2 36.8 44.1 32.4 50.5"
        stroke={glowing ? '#FFF6D6' : '#580D1E'}
        strokeWidth="2.1"
      />
      <path
        d="M28.8 30.5C28.8 28.3 30.2 26.4 32 26.4C33.8 26.4 35.2 28.2 35.2 30.4C35.2 36.9 33 43 27.6 48.6"
        stroke={glowing ? '#FFF6D6' : '#580D1E'}
        strokeWidth="2.1"
      />
      <path
        d="M22.8 45.2C26.4 40.5 28.6 35.4 28.8 30.5"
        stroke={glowing ? '#FFF6D6' : '#580D1E'}
        strokeWidth="2.0"
      />
      <path
        d="M17.2 41.2C20 37.8 21.4 34.4 21.4 31.5"
        stroke={glowing ? '#FFF6D6' : '#580D1E'}
        strokeWidth="1.9"
      />
      <path
        d="M32 30.4C32 35.2 30.5 39.8 27.6 43.8"
        stroke={glowing ? '#FFF6D6' : '#580D1E'}
        strokeWidth="1.9"
      />
    </svg>
  );
}

const PETALS = [
  { id: 1, left: '6%', delay: '0s', duration: '9.5s', size: 15, rotate: 22 },
  { id: 2, left: '16%', delay: '2.2s', duration: '11s', size: 12, rotate: -35 },
  { id: 3, left: '28%', delay: '4.1s', duration: '10.2s', size: 16, rotate: 48 },
  { id: 4, left: '44%', delay: '1.1s', duration: '12.5s', size: 11, rotate: -18 },
  { id: 5, left: '58%', delay: '3.4s', duration: '9.8s', size: 14, rotate: 30 },
  { id: 6, left: '72%', delay: '0.6s', duration: '11.4s', size: 17, rotate: -42 },
  { id: 7, left: '84%', delay: '2.9s', duration: '10.6s', size: 13, rotate: 16 },
  { id: 8, left: '92%', delay: '4.8s', duration: '12s', size: 15, rotate: -28 },
];

export function GoldRosePetals() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {PETALS.map((petal) => (
        <span
          key={petal.id}
          className="gold-petal absolute -top-6"
          style={{
            left: petal.left,
            width: `${petal.size}px`,
            height: `${petal.size * 1.3}px`,
            animationDelay: petal.delay,
            animationDuration: petal.duration,
            transform: `rotate(${petal.rotate}deg)`,
          }}
        >
          <svg viewBox="0 0 24 32" fill="none" className="w-full h-full">
            <path
              d="M12 1C18 5 23 12 22 20C21 26.5 16.5 31 12 31C7.5 31 3 26.5 2 20C1 12 6 5 12 1Z"
              fill="url(#petalGoldGrad)"
              fillOpacity="0.82"
            />
            <defs>
              <linearGradient id="petalGoldGrad" x1="2" y1="2" x2="22" y2="30" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F5E29C" />
                <stop offset="0.52" stopColor="#D4AF37" />
                <stop offset="1" stopColor="#9E7B1C" />
              </linearGradient>
            </defs>
          </svg>
        </span>
      ))}
    </div>
  );
}
