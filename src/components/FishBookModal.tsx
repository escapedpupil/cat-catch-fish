import React from 'react';
import { X } from 'lucide-react';
import { FISH_CONFIGS } from '../game/config';
import type { FishBookEntry } from '../game/storage';
import { FishSvg } from './VectorArt';

interface FishBookModalProps {
  fishBook: Record<string, FishBookEntry>;
  onClose: () => void;
}

export const FishBookModal: React.FC<FishBookModalProps> = ({ fishBook, onClose }) => {
  const discoveredCount = FISH_CONFIGS.filter((f) => (fishBook[f.id]?.caughtCount ?? 0) > 0).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#594B4B]/45">
      <div className="toon-panel animate-pop-in w-full max-w-2xl rounded-[32px] p-5 sm:p-6 max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl text-[#594B4B]">池塘鱼类图鉴</h2>
            <p className="text-xs sm:text-sm text-[#7B6B6B] font-medium">
              已收集 {discoveredCount} / {FISH_CONFIGS.length} 种 · 概率合计 100%
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭图鉴"
            className="toon-btn-sm w-10 h-10 rounded-2xl bg-[#FFF2DA] flex items-center justify-center text-[#594B4B] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto pr-1">
          {FISH_CONFIGS.map((fish) => {
            const entry = fishBook[fish.id];
            const caught = entry?.caughtCount ?? 0;
            const rarityColor =
              fish.rarity === 'legendary'
                ? 'text-[#7F61D6]'
                : fish.rarity === 'rare'
                ? 'text-[#E56A5B]'
                : 'text-[#4D9A72]';
            return (
              <div
                key={fish.id}
                className="rounded-3xl bg-[#FFF2DA] border-2 border-[#594B4B] p-3.5 flex gap-3 items-center"
              >
                <div className="w-20 h-16 rounded-2xl bg-[#DFF4FC] border-2 border-[#594B4B]/20 flex items-center justify-center shrink-0">
                  <FishSvg fishId={fish.id} size={64} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-bold text-base text-[#594B4B] truncate">{fish.name}</h3>
                    <span className={`text-xs font-bold shrink-0 ${rarityColor}`}>
                      {fish.rarityLabel}
                    </span>
                  </div>
                  <div className="text-xs text-[#7B6B6B] font-medium tabular-nums mt-0.5">
                    基础 {fish.baseScore}分 · 概率 {fish.probability}%
                  </div>
                  <p className="text-xs text-[#594B4B]/80 mt-1 line-clamp-2 leading-snug">
                    {fish.trait}
                  </p>
                  <div className="text-[11px] font-bold text-[#7B6B6B] mt-1 tabular-nums">
                    {caught > 0
                      ? `已钓获 ${caught} 条 · 最高 ${entry.bestScore}分 · 最大 ${entry.maxSizeCm}cm`
                      : '尚未钓获，快去池塘试试运气'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
