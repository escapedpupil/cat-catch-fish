export type Rarity = 'common' | 'rare' | 'legendary';
export type CatId = 'orange_cat' | 'cow_cat';
export type GameMode = 'practice' | 'local_2p' | 'nearby_2p';

export type ScreenState =
  | 'MAIN_MENU'
  | 'NEARBY_LOBBY'
  | 'READY_ROOM'
  | 'COUNTDOWN'
  | 'MATCHING'
  | 'RESULT';

export type FishingPhase =
  | 'Idle'
  | 'Casting'
  | 'WaitingBite'
  | 'HookPrompt'
  | 'Reeling'
  | 'CatchSuccess'
  | 'CatchFailed';

export type FailReason = 'hook_timeout' | 'early_pull' | 'line_snap' | 'fish_escape';

export interface FishConfig {
  id: string;
  name: string;
  englishName: string;
  rarity: Rarity;
  rarityLabel: string;
  baseScore: number;
  probability: number; // percentage out of 100
  reelDuration: number; // target seconds staying inside safe zone
  struggleStrength: number; // amplitude of struggle wave
  struggleSpeed: number; // wave speed in Hz
  bodyColor: string;
  accentColor: string;
  finColor: string;
  sizeMin: number;
  sizeMax: number;
  trait: string;
}

export const PALETTE = {
  cream: '#FFF2DA',
  paper: '#FFF9EE',
  water: '#87D8F2',
  waterMid: '#68C6E8',
  waterDeep: '#4DAED4',
  grass: '#73C99E',
  grassDeep: '#51A77D',
  soil: '#D9B38C',
  coral: '#FF8D7F',
  coralDeep: '#E56A5B',
  lemon: '#FFC95C',
  lemonDeep: '#E4A32E',
  lavender: '#BCA9F4',
  lavenderDeep: '#9378E0',
  ink: '#594B4B',
  inkSoft: '#7B6B6B',
  orangeFur: '#FFA852',
  orangeStripe: '#E57D2E',
  scarfRed: '#FF6B6B',
  cowDark: '#4B454B',
  bowBlue: '#5BA8E6',
  pinkNose: '#FF9EAA',
  lotusPink: '#FFB3C6',
} as const;

export const FISH_CONFIGS: readonly FishConfig[] = [
  {
    id: 'bubble_fish',
    name: '泡泡鱼',
    englishName: 'Bubble Fish',
    rarity: 'common',
    rarityLabel: '普通',
    baseScore: 10,
    probability: 45,
    reelDuration: 2.0,
    struggleStrength: 0.35,
    struggleSpeed: 0.9,
    bodyColor: '#90E0F8',
    accentColor: '#E5FAFF',
    finColor: '#56BCE3',
    sizeMin: 12,
    sizeMax: 22,
    trait: '体型小、容易钓到，游动时会吐出圆圆小泡泡。',
  },
  {
    id: 'goldfish',
    name: '金鱼',
    englishName: 'Goldfish',
    rarity: 'common',
    rarityLabel: '普通',
    baseScore: 20,
    probability: 28,
    reelDuration: 2.4,
    struggleStrength: 0.5,
    struggleSpeed: 1.25,
    bodyColor: '#FFA43B',
    accentColor: '#FFE58F',
    finColor: '#FF7847',
    sizeMin: 16,
    sizeMax: 28,
    trait: '橙黄色、尾巴蓬松，游动速度较快。',
  },
  {
    id: 'spotted_crucian',
    name: '花斑鲫鱼',
    englishName: 'Spotted Crucian',
    rarity: 'common',
    rarityLabel: '普通',
    baseScore: 30,
    probability: 15,
    reelDuration: 2.9,
    struggleStrength: 0.65,
    struggleSpeed: 1.1,
    bodyColor: '#8ED09E',
    accentColor: '#FFF2C6',
    finColor: '#5CA872',
    sizeMin: 22,
    sizeMax: 36,
    trait: '带着温暖斑点，挣扎幅度适中。',
  },
  {
    id: 'pink_puffer',
    name: '粉团河豚',
    englishName: 'Pink Puffer',
    rarity: 'rare',
    rarityLabel: '稀有',
    baseScore: 50,
    probability: 7,
    reelDuration: 3.5,
    struggleStrength: 0.95,
    struggleSpeed: 1.45,
    bodyColor: '#FFA6C1',
    accentColor: '#FFF0F5',
    finColor: '#FF7EA5',
    sizeMin: 18,
    sizeMax: 32,
    trait: '圆滚滚糯米团，收线节奏忽松忽紧。',
  },
  {
    id: 'rainbow_koi',
    name: '彩尾锦鲤',
    englishName: 'Rainbow Koi',
    rarity: 'rare',
    rarityLabel: '稀有',
    baseScore: 80,
    probability: 4,
    reelDuration: 4.1,
    struggleStrength: 1.15,
    struggleSpeed: 1.75,
    bodyColor: '#FFFDF7',
    accentColor: '#FF8D7F',
    finColor: '#FFC95C',
    sizeMin: 34,
    sizeMax: 58,
    trait: '色彩鲜艳、长尾飘逸，挣扎较强。',
  },
  {
    id: 'moonlight_fish',
    name: '月光鱼',
    englishName: 'Moonlight Fish',
    rarity: 'legendary',
    rarityLabel: '传说',
    baseScore: 120,
    probability: 1,
    reelDuration: 4.6,
    struggleStrength: 1.25,
    struggleSpeed: 1.9,
    bodyColor: '#D6C8FF',
    accentColor: '#FFF8D6',
    finColor: '#9E85F2',
    sizeMin: 38,
    sizeMax: 66,
    trait: '自带月色微光，是池塘里最罕见的传说之鱼。',
  },
] as const;

export const FISH_BY_ID: Record<string, FishConfig> = Object.fromEntries(
  FISH_CONFIGS.map((f) => [f.id, f])
);

export const CAT_PROFILES: Record<
  CatId,
  {
    id: CatId;
    name: string;
    englishName: string;
    accessory: string;
    personality: string;
    badgeBg: string;
  }
> = {
  orange_cat: {
    id: 'orange_cat',
    name: '橘猫',
    englishName: 'Orange Cat',
    accessory: '红围巾',
    personality: '活泼好奇',
    badgeBg: '#FFD9B0',
  },
  cow_cat: {
    id: 'cow_cat',
    name: '奶牛猫',
    englishName: 'Cow Cat',
    accessory: '蓝蝴蝶结',
    personality: '沉稳认真',
    badgeBg: '#D4E9F9',
  },
};

export const GAME_BALANCE = {
  defaultMatchSeconds: 90,
  matchDurationOptions: [60, 90, 120] as readonly number[],
  countdownSeconds: 3,
  castDuration: 0.5,
  waitBiteMin: 1.5,
  waitBiteMax: 4.8,
  nibbleMinLead: 0.75,
  hookWindow: 1.25,
  safeTensionMin: 30,
  safeTensionMax: 75,
  initialTension: 52,
  tensionRisePerSec: 68, // holding reel button
  tensionFallPerSec: 54, // releasing reel button
  lowGraceSeconds: 0.7, // time below 8% before fish escapes
  highSnapThreshold: 99, // instant snap warning -> snap at 100
  highGraceSeconds: 0.38, // brief forgiveness at max tension before snap
  outOfSafeDecay: 0.22, // progress drains gently outside safe zone
  resultDisplayDuration: 1.15, // seconds celebrating catch / escape before returning to Idle
  maxSizeBonus: 10,
  maxStreakBonus: 6,
  streakStepBonus: 2,
  reconnectGraceSeconds: 15,
  protocolVersion: '1.0',
} as const;
