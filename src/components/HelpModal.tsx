import React from 'react';
import { X } from 'lucide-react';
import { GAME_BALANCE } from '../game/config';

interface HelpModalProps {
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#594B4B]/45">
      <div className="toon-panel animate-pop-in w-full max-w-md rounded-[32px] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-2xl sm:text-3xl text-[#594B4B]">怎么玩</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭说明"
            className="toon-btn-sm w-10 h-10 rounded-2xl bg-[#FFF2DA] flex items-center justify-center text-[#594B4B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <ol className="space-y-3 text-sm text-[#594B4B]">
          <li className="rounded-2xl bg-[#FFF2DA] border-2 border-[#594B4B]/20 p-3">
            <div className="font-bold text-base mb-0.5">1. 抛竿入水</div>
            <p className="text-[#7B6B6B]">
              点击“抛竿”或按空格键，让鱼漂落入池塘等待鱼儿靠近。
            </p>
          </li>
          <li className="rounded-2xl bg-[#FFF2DA] border-2 border-[#594B4B]/20 p-3">
            <div className="font-bold text-base mb-0.5">2. 看准咬钩提竿</div>
            <p className="text-[#7B6B6B]">
              轻轻晃动是鱼儿试探；浮漂猛然下沉并出现“!”时，在 {GAME_BALANCE.hookWindow} 秒内快快提竿。
            </p>
          </li>
          <li className="rounded-2xl bg-[#FFF2DA] border-2 border-[#594B4B]/20 p-3">
            <div className="font-bold text-base mb-0.5">3. 控制鱼线张力收线</div>
            <p className="text-[#7B6B6B]">
              按住收线键张力上升，松开张力下降。尽量将指针保持在绿色安全区（{GAME_BALANCE.safeTensionMin}%–{GAME_BALANCE.safeTensionMax}%），进度满即可钓起！
            </p>
          </li>
        </ol>

        <div className="mt-4 rounded-2xl bg-[#DFF4FC] border-2 border-[#594B4B]/20 p-3 text-xs text-[#594B4B] leading-relaxed">
          <div className="font-bold mb-0.5">计分公式</div>
          本次得分 = 鱼类基础分 + 体型奖励（0–10）+ 连钓奖励（最高 +6）
        </div>
      </div>
    </div>
  );
};
