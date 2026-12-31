import React from 'react';
import { BookOpen, HelpCircle, Users, Volume2, VolumeX, Play } from 'lucide-react';
import { CAT_PROFILES, CatId } from '../game/config';
import { CatAvatarSvg, TitleEmblem } from './VectorArt';

interface MainMenuOverlayProps {
  selectedCat: CatId;
  bestScore: number;
  soundEnabled: boolean;
  onSelectCat: (cat: CatId) => void;
  onStartPractice: () => void;
  onOpenLobby: () => void;
  onOpenFishBook: () => void;
  onToggleSound: () => void;
  onOpenHelp: () => void;
}

export const MainMenuOverlay: React.FC<MainMenuOverlayProps> = ({
  selectedCat,
  bestScore,
  soundEnabled,
  onSelectCat,
  onStartPractice,
  onOpenLobby,
  onOpenFishBook,
  onToggleSound,
  onOpenHelp,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 pointer-events-none">
      {/* Top-right compact utility icons */}
      <div className="flex items-start justify-between">
        <div className="pointer-events-auto">
          {bestScore > 0 && (
            <div className="toon-panel-sm rounded-2xl px-3.5 py-1.5 flex items-center gap-2 text-sm font-bold text-[#594B4B]">
              <span className="text-[#7B6B6B] font-medium">最高分</span>
              <span className="tabular-nums text-[#E56A5B] text-base">{bestScore}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSound();
            }}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
            className="toon-btn-sm w-11 h-11 rounded-2xl bg-[#FFF9EE] flex items-center justify-center text-[#594B4B] hover:bg-[#FFEBC6] cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-[#7B6B6B]" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenHelp();
            }}
            aria-label="玩法说明"
            className="toon-btn-sm w-11 h-11 rounded-2xl bg-[#FFF9EE] flex items-center justify-center text-[#594B4B] hover:bg-[#FFEBC6] cursor-pointer"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Center/Upper calm title lockup anchored so cats & pond remain visible */}
      <div className="flex flex-col items-center gap-4 my-auto pointer-events-none">
        <TitleEmblem className="w-[300px] sm:w-[390px] lg:w-[440px] h-auto animate-float-slow drop-shadow-[0_6px_0_rgba(89,75,75,0.2)]" />

        {/* Compact character switcher */}
        <div
          className="toon-panel-sm rounded-3xl p-1.5 flex items-center gap-1.5 pointer-events-auto"
          role="group"
          aria-label="选择出场小猫"
        >
          {(['orange_cat', 'cow_cat'] as CatId[]).map((id) => {
            const profile = CAT_PROFILES[id];
            const active = selectedCat === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectCat(id)}
                className={`min-w-[98px] justify-center flex items-center gap-2 px-3.5 py-1.5 rounded-2xl text-sm font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#FFC95C] text-[#594B4B] border-2 border-[#594B4B]'
                    : 'bg-transparent text-[#7B6B6B] border-2 border-transparent hover:bg-[#FFF2DA]'
                }`}
              >
                <CatAvatarSvg catId={id} size={28} mood={active ? 'happy' : 'normal'} />
                <span>{profile.name}</span>
              </button>
            );
          })}
        </div>

        {/* <= 3 clear primary menu actions */}
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full max-w-md justify-center pointer-events-auto mt-1">
          <button
            type="button"
            data-start="true"
            onClick={onStartPractice}
            className="toon-btn w-full sm:w-auto min-w-[168px] px-7 py-3.5 rounded-3xl bg-[#FF8D7F] text-white font-display text-2xl tracking-wider flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-6 h-6 fill-current" />
            开始练习
          </button>
          <button
            type="button"
            onClick={onOpenLobby}
            className="toon-btn w-full sm:w-auto min-w-[152px] px-6 py-3.5 rounded-3xl bg-[#73C99E] text-white font-display text-xl tracking-wider flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Users className="w-5 h-5" />
            双人对战
          </button>
          <button
            type="button"
            onClick={onOpenFishBook}
            className="toon-btn w-full sm:w-auto min-w-[132px] px-5 py-3.5 rounded-3xl bg-[#BCA9F4] text-white font-display text-xl tracking-wider flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-5 h-5" />
            图鉴
          </button>
        </div>
      </div>

      {/* Single flat, borderless bottom control hint line + quiet version */}
      <div className="flex items-end justify-between text-xs sm:text-sm font-bold text-[#594B4B]/80">
        <span className="hidden sm:inline whitespace-nowrap">V1.0</span>
        <p className="mx-auto sm:mx-0 text-center whitespace-nowrap">
          空格 / 点击 抛竿提竿 · 长按收线 · Esc 暂停
        </p>
        <span className="hidden sm:inline w-8" />
      </div>
    </div>
  );
};
