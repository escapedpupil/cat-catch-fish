import React from 'react';
import { Home, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';

interface PauseModalProps {
  soundEnabled: boolean;
  onResume: () => void;
  onRestart: () => void;
  onReturnMenu: () => void;
  onToggleSound: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  soundEnabled,
  onResume,
  onRestart,
  onReturnMenu,
  onToggleSound,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#594B4B]/45">
      <div className="toon-panel animate-pop-in w-full max-w-xs rounded-[32px] p-6 text-center space-y-3">
        <h2 className="font-display text-3xl text-[#594B4B] mb-2">比赛暂停</h2>
        <button
          type="button"
          onClick={onResume}
          className="toon-btn w-full py-3 rounded-3xl bg-[#73C99E] text-white font-display text-xl flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-5 h-5 fill-current" />
          继续钓鱼
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="toon-btn w-full py-3 rounded-3xl bg-[#FFC95C] text-[#594B4B] font-display text-xl flex items-center justify-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-5 h-5" />
          重新开始
        </button>
        <button
          type="button"
          onClick={onToggleSound}
          className="toon-btn w-full py-2.5 rounded-3xl bg-[#FFF2DA] text-[#594B4B] font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
        >
          {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-[#7B6B6B]" />}
          {soundEnabled ? '音效：开启' : '音效：关闭'}
        </button>
        <button
          type="button"
          onClick={onReturnMenu}
          className="toon-btn w-full py-2.5 rounded-3xl bg-[#FF8D7F] text-white font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
        >
          <Home className="w-5 h-5" />
          返回主菜单
        </button>
      </div>
    </div>
  );
};
