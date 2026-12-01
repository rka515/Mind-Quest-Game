import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDown, ArrowUp, Flame, Sparkles } from 'lucide-react';

export type NoxMood =
  | 'idle'
  | 'welcome'
  | 'too_low'
  | 'too_high'
  | 'getting_closer'
  | 'very_close'
  | 'victory'
  | 'game_over'
  | 'encouraging';

interface NoxMascotProps {
  mood: NoxMood;
  message?: string;
  size?: 'sm' | 'md' | 'lg';
  layout?: 'stacked' | 'inline';
  animationsEnabled?: boolean;
  reducedMotion?: boolean;
}

export const NoxMascot: React.FC<NoxMascotProps> = ({
  mood,
  message,
  size = 'md',
  layout = 'stacked',
  animationsEnabled = true,
  reducedMotion = false,
}) => {
  const [isBlinking, setIsBlinking] = useState(false);
  const [lookOffset, setLookOffset] = useState({ x: 0, y: 0 });
  const allowMotion = animationsEnabled && !reducedMotion;

  useEffect(() => {
    if (!allowMotion) return;
    let blinkTimeout: number | undefined;
    const blinkInterval = window.setInterval(() => {
      setIsBlinking(true);
      blinkTimeout = window.setTimeout(() => setIsBlinking(false), 140);
    }, 3600);

    const lookInterval = window.setInterval(() => {
      if (mood === 'idle' || mood === 'welcome') {
        const offsets = [
          { x: 0, y: 0 },
          { x: -3, y: 0 },
          { x: 3, y: 0 },
          { x: 0, y: -2 },
          { x: 0, y: 0 },
        ];
        setLookOffset(offsets[Math.floor(Math.random() * offsets.length)]);
      } else if (mood === 'too_low') {
        setLookOffset({ x: 0, y: -3 });
      } else if (mood === 'too_high') {
        setLookOffset({ x: 0, y: 3 });
      } else {
        setLookOffset({ x: 0, y: 0 });
      }
    }, 1800);

    return () => {
      window.clearInterval(blinkInterval);
      window.clearInterval(lookInterval);
      if (blinkTimeout) window.clearTimeout(blinkTimeout);
    };
  }, [allowMotion, mood]);

  const sizeClass =
    size === 'sm' ? 'w-16 h-16 sm:w-20 sm:h-20' : size === 'lg' ? 'w-32 h-32 sm:w-36 sm:h-36' : 'w-24 h-24 sm:w-28 sm:h-28';

  const isExcited = mood === 'getting_closer' || mood === 'very_close' || mood === 'victory';
  const eyeColor = mood === 'very_close' || mood === 'victory' ? '#FFB347' : '#FF8C00';
  const glowOpacity = mood === 'very_close' || mood === 'victory' ? 0.35 : mood === 'getting_closer' ? 0.22 : 0.1;

  const animateProps = !allowMotion
    ? {}
    : mood === 'victory'
      ? { y: [0, -8, 0, -5, 0], rotate: [0, -4, 4, -2, 0] }
      : mood === 'very_close'
        ? { y: [0, -4, 0], scale: [1, 1.03, 1] }
        : mood === 'too_low'
          ? { y: [0, -5, 0] }
          : mood === 'too_high'
            ? { y: [0, 4, 0] }
            : { y: [0, -4, 0] };

  const transitionProps =
    mood === 'victory'
      ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' as const }
      : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <div
      className={
        layout === 'inline'
          ? 'flex w-full items-center gap-3.5 sm:gap-4'
          : 'flex flex-col items-center gap-3'
      }
    >
      <div className="relative flex shrink-0 items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute inset-1 rounded-full blur-xl transition-opacity duration-300"
          style={{
            background: 'radial-gradient(circle, var(--accent-orange) 0%, var(--accent-gold) 45%, transparent 72%)',
            opacity: glowOpacity,
          }}
        />

        {mood === 'too_low' && (
          <div className="absolute -top-1.5 -right-2 z-20 flex items-center gap-0.5 rounded-lg border border-[#FFB347]/50 bg-[#171717] px-1.5 py-0.5 text-[10px] font-semibold text-[#FFB347]">
            <ArrowUp className="h-3 w-3" aria-hidden="true" />
            <span>Up</span>
          </div>
        )}
        {mood === 'too_high' && (
          <div className="absolute -bottom-1 -right-2 z-20 flex items-center gap-0.5 rounded-lg border border-[#FF8C00]/50 bg-[#171717] px-1.5 py-0.5 text-[10px] font-semibold text-[#FF8C00]">
            <ArrowDown className="h-3 w-3" aria-hidden="true" />
            <span>Down</span>
          </div>
        )}
        {mood === 'very_close' && (
          <div className="absolute -top-1.5 -right-2 z-20 flex items-center gap-0.5 rounded-lg border border-[#FFB347]/60 bg-[#1f160a] px-1.5 py-0.5 text-[10px] font-semibold text-[#FFB347]">
            <Flame className="h-3 w-3 text-[#FF8C00]" aria-hidden="true" />
            <span>Hot</span>
          </div>
        )}
        {mood === 'victory' && (
          <div className="absolute -top-1.5 -right-2 z-20 flex items-center gap-0.5 rounded-lg border border-[#D4AF37]/70 bg-[#1f190a] px-1.5 py-0.5 text-[10px] font-semibold text-[#FFB347]">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>Win</span>
          </div>
        )}

        <motion.div
          animate={animateProps}
          transition={transitionProps}
          className={`relative z-10 ${sizeClass}`}
        >
          <svg
            viewBox="0 0 200 200"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-full w-full drop-shadow-[0_8px_16px_rgba(0,0,0,0.65)]"
            role="img"
            aria-label={`Nox mascot (${mood.replace('_', ' ')})`}
          >
            <defs>
              <linearGradient id="noxGold" x1="20" y1="20" x2="180" y2="180" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFB347" />
                <stop offset="50%" stopColor="#D4AF37" />
                <stop offset="100%" stopColor="#9A7214" />
              </linearGradient>
              <linearGradient id="noxBody" x1="100" y1="36" x2="100" y2="182" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#222222" />
                <stop offset="55%" stopColor="#121212" />
                <stop offset="100%" stopColor="#070707" />
              </linearGradient>
              <radialGradient id="noxEyeGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFE1A8" />
                <stop offset="45%" stopColor={eyeColor} />
                <stop offset="100%" stopColor="#C65D00" stopOpacity="0" />
              </radialGradient>
            </defs>

            <ellipse
              cx="100"
              cy="185"
              rx="42"
              ry="7"
              fill="#D4AF37"
              fillOpacity={isExcited ? '0.25' : '0.12'}
            />

            <line x1="100" y1="24" x2="100" y2="46" stroke="url(#noxGold)" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="100" cy="20" r="8" fill={eyeColor} stroke="#FFB347" strokeWidth="2.5" />
            {isExcited && (
              <circle cx="100" cy="20" r="14" stroke="#FFB347" strokeWidth="1.5" strokeOpacity="0.55" />
            )}

            <rect x="30" y="68" width="14" height="36" rx="7" fill="#171717" stroke="url(#noxGold)" strokeWidth="3" />
            <rect x="156" y="68" width="14" height="36" rx="7" fill="#171717" stroke="url(#noxGold)" strokeWidth="3" />

            <rect
              x="42"
              y="44"
              width="116"
              height="84"
              rx="28"
              fill="url(#noxBody)"
              stroke="url(#noxGold)"
              strokeWidth="4"
            />

            <path d="M84 44L100 54L116 44" stroke="url(#noxGold)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

            <rect
              x="56"
              y="60"
              width="88"
              height="48"
              rx="18"
              fill="#050505"
              stroke="#D4AF37"
              strokeOpacity="0.45"
              strokeWidth="2"
            />

            <g transform={`translate(${lookOffset.x}, ${lookOffset.y})`}>
              {isBlinking ? (
                <>
                  <line x1="72" y1="84" x2="90" y2="84" stroke={eyeColor} strokeWidth="4" strokeLinecap="round" />
                  <line x1="110" y1="84" x2="128" y2="84" stroke={eyeColor} strokeWidth="4" strokeLinecap="round" />
                </>
              ) : mood === 'victory' ? (
                <>
                  <path d="M71 87 Q81 74 91 87" stroke="#FFB347" strokeWidth="4.5" strokeLinecap="round" fill="none" />
                  <path d="M109 87 Q119 74 129 87" stroke="#FFB347" strokeWidth="4.5" strokeLinecap="round" fill="none" />
                </>
              ) : mood === 'game_over' ? (
                <>
                  <circle cx="81" cy="85" r="8" fill={eyeColor} fillOpacity="0.85" />
                  <circle cx="119" cy="85" r="8" fill={eyeColor} fillOpacity="0.85" />
                  <circle cx="83" cy="82" r="2.5" fill="#FFF3D6" />
                  <circle cx="121" cy="82" r="2.5" fill="#FFF3D6" />
                </>
              ) : (
                <>
                  <circle cx="81" cy="84" r={isExcited ? 16 : 13} fill="url(#noxEyeGlow)" />
                  <circle cx="119" cy="84" r={isExcited ? 16 : 13} fill="url(#noxEyeGlow)" />
                  <circle cx="81" cy="84" r={isExcited ? 9.5 : 8} fill={eyeColor} />
                  <circle cx="119" cy="84" r={isExcited ? 9.5 : 8} fill={eyeColor} />
                  <circle cx="84" cy="81" r="3" fill="#FFF6DE" />
                  <circle cx="122" cy="81" r="3" fill="#FFF6DE" />
                </>
              )}
            </g>

            {mood === 'victory' ? (
              <path d="M88 117 Q100 125 112 117" stroke="#FFB347" strokeWidth="2.8" strokeLinecap="round" fill="none" />
            ) : mood === 'very_close' || mood === 'getting_closer' ? (
              <path d="M91 118 Q100 123 109 118" stroke="#D4AF37" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            ) : (
              <line x1="92" y1="118" x2="108" y2="118" stroke="#D4AF37" strokeOpacity="0.65" strokeWidth="2.2" strokeLinecap="round" />
            )}

            <rect x="78" y="128" width="44" height="8" rx="4" fill="url(#noxGold)" />

            <rect
              x="58"
              y="136"
              width="84"
              height="40"
              rx="16"
              fill="url(#noxBody)"
              stroke="url(#noxGold)"
              strokeWidth="3.2"
            />

            <rect
              x="40"
              y={mood === 'victory' ? '122' : '140'}
              width="12"
              height="26"
              rx="6"
              fill="#171717"
              stroke="url(#noxGold)"
              strokeWidth="2.5"
            />
            <rect
              x="148"
              y={mood === 'victory' ? '122' : '140'}
              width="12"
              height="26"
              rx="6"
              fill="#171717"
              stroke="url(#noxGold)"
              strokeWidth="2.5"
            />

            <path
              d="M100 144L111 156L100 168L89 156Z"
              fill={isExcited ? '#FFB347' : '#FF8C00'}
              stroke="#FFF2CC"
              strokeWidth="1.5"
            />
          </svg>
        </motion.div>
      </div>

      {message && (
        <div
          aria-live="polite"
          className={
            layout === 'inline'
              ? 'min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0A0A0A] px-3.5 py-2.5 text-left text-xs sm:text-sm leading-relaxed text-[var(--text-primary)]'
              : 'max-w-md rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-center text-sm leading-relaxed text-[var(--text-primary)]'
          }
        >
          <span className="font-semibold text-[var(--accent-warm)]">Nox: </span>
          <span>{message}</span>
        </div>
      )}
    </div>
  );
};
