import React from 'react';
import { CatId, FISH_BY_ID, PALETTE } from '../game/config';

export const TitleEmblem: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 460 156"
    className={className}
    role="img"
    aria-label="喵喵钓鱼赛 Meow Fishing Battle"
  >
    {/* Soft decorative ribbon tail */}
    <path
      d="M36 96 Q20 112 34 128 L94 122 L82 94 Z"
      fill={PALETTE.coral}
      stroke={PALETTE.ink}
      strokeWidth="5"
      strokeLinejoin="round"
    />
    <path
      d="M424 96 Q440 112 426 128 L366 122 L378 94 Z"
      fill={PALETTE.coral}
      stroke={PALETTE.ink}
      strokeWidth="5"
      strokeLinejoin="round"
    />
    {/* Little cat ears perched on the emblem */}
    <path
      d="M116 40 L102 8 L142 26 Z"
      fill={PALETTE.orangeFur}
      stroke={PALETTE.ink}
      strokeWidth="5"
      strokeLinejoin="round"
    />
    <path d="M116 32 L110 17 L129 26 Z" fill={PALETTE.pinkNose} />
    <path
      d="M344 40 L358 8 L318 26 Z"
      fill={PALETTE.paper}
      stroke={PALETTE.ink}
      strokeWidth="5"
      strokeLinejoin="round"
    />
    <path d="M344 32 L350 17 L331 26 Z" fill={PALETTE.pinkNose} />

    {/* Main cream badge plate */}
    <rect
      x="56"
      y="28"
      width="348"
      height="98"
      rx="40"
      fill={PALETTE.paper}
      stroke={PALETTE.ink}
      strokeWidth="6"
    />
    {/* Bottom thickness shadow inside plaque */}
    <rect
      x="68"
      y="36"
      width="324"
      height="82"
      rx="32"
      fill="none"
      stroke={PALETTE.lemon}
      strokeWidth="4"
      strokeDasharray="10 8"
      opacity="0.7"
    />
    {/* Top bobber accent */}
    <circle cx="230" cy="24" r="14" fill={PALETTE.coral} stroke={PALETTE.ink} strokeWidth="4.5" />
    <path
      d="M216 24 A14 14 0 0 0 244 24 Z"
      fill={PALETTE.paper}
      stroke={PALETTE.ink}
      strokeWidth="4"
    />
    <line x1="230" y1="2" x2="230" y2="12" stroke={PALETTE.ink} strokeWidth="4" strokeLinecap="round" />

    {/* Main title text */}
    <text
      x="230"
      y="88"
      textAnchor="middle"
      fill={PALETTE.coral}
      stroke={PALETTE.ink}
      strokeWidth="8"
      paintOrder="stroke fill"
      style={{
        fontFamily: '"ZCOOL KuaiLe", "Fredoka", sans-serif',
        fontSize: '52px',
        fontWeight: 700,
        letterSpacing: '3px',
      }}
    >
      喵喵钓鱼赛
    </text>
    {/* Subtle English subtitle */}
    <text
      x="230"
      y="112"
      textAnchor="middle"
      fill={PALETTE.inkSoft}
      style={{
        fontFamily: '"Fredoka", sans-serif',
        fontSize: '13.5px',
        fontWeight: 700,
        letterSpacing: '2.5px',
      }}
    >
      MEOW FISHING BATTLE
    </text>
  </svg>
);

export const CatAvatarSvg: React.FC<{
  catId: CatId;
  mood?: 'happy' | 'sad' | 'crown' | 'normal';
  size?: number;
  className?: string;
}> = ({ catId, mood = 'normal', size = 48, className = '' }) => {
  const isOrange = catId === 'orange_cat';
  const fur = isOrange ? PALETTE.orangeFur : '#FFFFFF';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      {/* Background circle */}
      <circle
        cx="32"
        cy="32"
        r="29"
        fill={isOrange ? '#FFE2BF' : '#D9EEFC'}
        stroke={PALETTE.ink}
        strokeWidth="3.5"
      />
      {/* Ears */}
      <path
        d="M15 24 L11 10 L26 17 Z"
        fill={isOrange ? PALETTE.orangeFur : PALETTE.cowDark}
        stroke={PALETTE.ink}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M16 21 L14 14 L22 18 Z" fill={PALETTE.pinkNose} />
      <path
        d="M49 24 L53 10 L38 17 Z"
        fill={isOrange ? PALETTE.orangeFur : '#FFFFFF'}
        stroke={PALETTE.ink}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M48 21 L50 14 L42 18 Z" fill={PALETTE.pinkNose} />

      {/* Head */}
      <ellipse
        cx="32"
        cy="34"
        rx="20"
        ry="17"
        fill={fur}
        stroke={PALETTE.ink}
        strokeWidth="3"
      />
      {/* Markings */}
      {isOrange ? (
        <>
          <path d="M27 18 L28 24 M32 17 L32 25 M37 18 L36 24" stroke={PALETTE.orangeStripe} strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="32" cy="40" rx="10" ry="7" fill="#FFF9EE" />
        </>
      ) : (
        <>
          <path d="M14 28 Q22 22 28 27 Q23 36 14 35 Z" fill={PALETTE.cowDark} />
          <circle cx="44" cy="27" r="6" fill={PALETTE.cowDark} />
        </>
      )}

      {/* Eyes */}
      {mood === 'happy' || mood === 'crown' ? (
        <>
          <path d="M22 33 Q25 29 28 33" fill="none" stroke={PALETTE.ink} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M36 33 Q39 29 42 33" fill="none" stroke={PALETTE.ink} strokeWidth="2.8" strokeLinecap="round" />
        </>
      ) : mood === 'sad' ? (
        <>
          <circle cx="24" cy="34" r="2.8" fill={PALETTE.ink} />
          <circle cx="40" cy="34" r="2.8" fill={PALETTE.ink} />
          <path d="M22 28 L27 30 M42 28 L37 30" stroke={PALETTE.ink} strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="24" cy="33" r="3" fill={PALETTE.ink} />
          <circle cx="25" cy="32" r="1" fill="#FFFFFF" />
          <circle cx="40" cy="33" r="3" fill={PALETTE.ink} />
          <circle cx="41" cy="32" r="1" fill="#FFFFFF" />
        </>
      )}

      {/* Blush */}
      <ellipse cx="19" cy="38" rx="3.8" ry="2.2" fill={PALETTE.pinkNose} opacity="0.6" />
      <ellipse cx="45" cy="38" rx="3.8" ry="2.2" fill={PALETTE.pinkNose} opacity="0.6" />

      {/* Nose & Mouth */}
      <circle cx="32" cy="37" r="2" fill={PALETTE.pinkNose} stroke={PALETTE.ink} strokeWidth="1.2" />
      {mood === 'sad' ? (
        <path d="M28 43 Q32 40 36 43" fill="none" stroke={PALETTE.ink} strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M28 40 Q30 43 32 40 Q34 43 36 40" fill="none" stroke={PALETTE.ink} strokeWidth="2" strokeLinecap="round" />
      )}

      {/* Scarf or Bow */}
      {isOrange ? (
        <path
          d="M19 48 Q32 54 45 48 L43 56 Q32 60 21 56 Z"
          fill={PALETTE.scarfRed}
          stroke={PALETTE.ink}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      ) : (
        <g transform="translate(32, 51)">
          <path d="M0 0 L-10 -5 L-10 5 Z" fill={PALETTE.bowBlue} stroke={PALETTE.ink} strokeWidth="2" strokeLinejoin="round" />
          <path d="M0 0 L10 -5 L10 5 Z" fill={PALETTE.bowBlue} stroke={PALETTE.ink} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="0" cy="0" r="3" fill="#FFF9EE" stroke={PALETTE.ink} strokeWidth="2" />
        </g>
      )}

      {/* Optional Victory Crown */}
      {mood === 'crown' && (
        <path
          d="M20 15 L23 5 L32 11 L41 5 L44 15 Z"
          fill={PALETTE.lemon}
          stroke={PALETTE.ink}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

export const FishSvg: React.FC<{
  fishId: string;
  size?: number;
  className?: string;
  locked?: boolean;
}> = ({ fishId, size = 56, className = '', locked = false }) => {
  const fish = FISH_BY_ID[fishId];
  if (!fish) return null;

  return (
    <svg
      width={size}
      height={size * 0.72}
      viewBox="0 0 88 64"
      className={className}
      aria-label={fish.name}
    >
      {fish.rarity === 'legendary' && !locked && (
        <ellipse cx="44" cy="32" rx="40" ry="26" fill={PALETTE.lavender} opacity="0.28" />
      )}
      <g style={locked ? { filter: 'grayscale(1) opacity(0.32)' } : undefined}>
        {/* Tail fin */}
        <path
          d={
            fishId === 'rainbow_koi'
              ? 'M24 32 Q6 12 4 18 Q10 32 4 46 Q6 52 24 32 Z'
              : fishId === 'moonlight_fish'
              ? 'M25 32 Q8 8 6 20 L14 32 L6 44 Q8 56 25 32 Z'
              : 'M24 32 L7 16 Q12 32 7 48 Z'
          }
          fill={fish.finColor}
          stroke={PALETTE.ink}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        {/* Dorsal fin */}
        <path
          d="M36 16 Q48 4 58 17"
          fill={fish.finColor}
          stroke={PALETTE.ink}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Body */}
        <ellipse
          cx="48"
          cy="32"
          rx={fishId === 'pink_puffer' ? 24 : 26}
          ry={fishId === 'pink_puffer' ? 22 : fishId === 'bubble_fish' ? 16 : 18}
          fill={fish.bodyColor}
          stroke={PALETTE.ink}
          strokeWidth="3.5"
        />
        {/* Species-specific markings */}
        {fishId === 'bubble_fish' && (
          <>
            <ellipse cx="49" cy="38" rx="14" ry="7" fill={fish.accentColor} />
            <circle cx="80" cy="18" r="4" fill="#FFFFFF" stroke={PALETTE.waterDeep} strokeWidth="1.8" opacity="0.85" />
            <circle cx="84" cy="10" r="2.5" fill="#FFFFFF" stroke={PALETTE.waterDeep} strokeWidth="1.5" opacity="0.7" />
          </>
        )}
        {fishId === 'goldfish' && (
          <path d="M40 20 Q50 32 40 44" fill="none" stroke={fish.accentColor} strokeWidth="4" strokeLinecap="round" opacity="0.75" />
        )}
        {fishId === 'spotted_crucian' && (
          <>
            <circle cx="42" cy="26" r="3.5" fill={fish.accentColor} />
            <circle cx="51" cy="35" r="3" fill={fish.accentColor} />
            <circle cx="38" cy="38" r="2.5" fill={fish.accentColor} />
          </>
        )}
        {fishId === 'pink_puffer' && (
          <>
            <path d="M36 39 Q49 48 62 39" fill={fish.accentColor} />
            <circle cx="42" cy="20" r="2.2" fill="#FF7EA5" />
            <circle cx="56" cy="21" r="2.2" fill="#FF7EA5" />
            <circle cx="32" cy="32" r="2.2" fill="#FF7EA5" />
          </>
        )}
        {fishId === 'rainbow_koi' && (
          <>
            <path d="M30 26 Q42 18 50 28 Q38 35 30 26 Z" fill={PALETTE.coral} />
            <circle cx="56" cy="22" r="6" fill={PALETTE.lemon} />
            <path d="M36 39 Q46 33 52 43" fill="none" stroke={PALETTE.lavender} strokeWidth="4.5" strokeLinecap="round" />
          </>
        )}
        {fishId === 'moonlight_fish' && (
          <>
            <path d="M38 22 Q48 32 38 42" fill="none" stroke={fish.accentColor} strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="44" cy="24" r="3" fill="#FFF8D6" />
            <circle cx="54" cy="39" r="2.5" fill="#FFF8D6" />
            <path d="M58 10 L60 15 L65 17 L60 19 L58 24 L56 19 L51 17 L56 15 Z" fill={PALETTE.lemon} />
          </>
        )}
        {/* Cute eye */}
        <circle cx="62" cy="28" r="4" fill={PALETTE.ink} />
        <circle cx="63.3" cy="26.7" r="1.4" fill="#FFFFFF" />
        {/* Rosy cheek & smile */}
        <ellipse cx="58" cy="36" rx="3.2" ry="1.8" fill={PALETTE.pinkNose} opacity="0.7" />
        <path d="M68 35 Q71 37 73 34" fill="none" stroke={PALETTE.ink} strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </svg>
  );
};
