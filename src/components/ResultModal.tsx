import React from 'react';
import { Home, RotateCcw, Trophy } from 'lucide-react';
import { CatchRecord, getRarestCatch, MatchWinner, PlayerFishingState } from '../game/rules';
import { CatAvatarSvg, FishSvg } from './VectorArt';

interface ResultModalProps {
  player1: PlayerFishingState;
  player2: PlayerFishingState;
  winner: MatchWinner;
  disconnectReason?: string | null;
  onPlayAgain: () => void;
  onReturnMenu: () => void;
}

function groupCatches(catches: CatchRecord[]) {
  const map = new Map<string, { fishId: string; fishName: string; count: number; totalPts: number }>();
  for (const c of catches) {
    const existing = map.get(c.fishId);
    if (existing) {
      existing.count += 1;
      existing.totalPts += c.totalScore;
    } else {
      map.set(c.fishId, {
        fishId: c.fishId,
        fishName: c.fishName,
        count: 1,
        totalPts: c.totalScore,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.totalPts - a.totalPts);
}

export const ResultModal: React.FC<ResultModalProps> = ({
  player1,
  player2,
  winner,
  disconnectReason,
  onPlayAgain,
  onReturnMenu,
}) => {
  const titleText = disconnectReason
    ? '连接中断'
    : winner === 'p1'
    ? '喵喵大胜利！'
    : winner === 'p2'
    ? '惜败一筹，再战！'
    : '势均力敌，平局！';

  const rarestP1 = getRarestCatch(player1.catches);
  const grouped = groupCatches(player1.catches);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#594B4B]/50">
      <div className="toon-panel animate-pop-in w-full max-w-lg rounded-[34px] p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
        {/* Title Banner */}
        <div className="flex flex-col items-center text-center mb-4">
          <div className="flex items-center gap-2 mb-1">
            <Trophy className={`w-7 h-7 ${winner === 'p2' ? 'text-[#7B6B6B]' : 'text-[#E8A631]'}`} />
            <h2 className="font-display text-3xl text-[#594B4B] tracking-wide">{titleText}</h2>
          </div>
          {disconnectReason && (
            <p className="text-xs font-bold text-[#E56A5B]">{disconnectReason}</p>
          )}
        </div>

        {/* Both cats score comparison */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          {[
            { p: player1, isWin: winner === 'p1' || winner === 'draw', tag: '我方' },
            { p: player2, isWin: winner === 'p2' || winner === 'draw', tag: '对手' },
          ].map(({ p, isWin, tag }) => (
            <div
              key={p.playerId}
              className={`rounded-3xl border-2 border-[#594B4B] p-3.5 flex flex-col items-center gap-1.5 ${
                isWin ? 'bg-[#FFF0BE]' : 'bg-[#FFF2DA]'
              }`}
            >
              <CatAvatarSvg
                catId={p.catId}
                size={60}
                mood={winner === 'draw' ? 'happy' : isWin ? 'crown' : 'sad'}
              />
              <div className="text-xs font-bold text-[#7B6B6B]">
                {p.nickname} · {tag}
              </div>
              <div className="font-num font-bold text-3xl text-[#E56A5B] tabular-nums leading-none">
                {p.score}
              </div>
              <div className="text-xs font-bold text-[#594B4B] tabular-nums">
                钓获 {p.catches.length} 条
              </div>
            </div>
          ))}
        </div>

        {/* Rarest catch spotlight */}
        {rarestP1 && (
          <div className="rounded-2xl bg-[#EAE4FA] border-2 border-[#594B4B] px-4 py-2.5 flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <FishSvg fishId={rarestP1.fishId} size={46} />
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#7F61D6]">本局最稀有鱼获</div>
                <div className="text-sm font-bold text-[#594B4B] truncate">
                  {rarestP1.fishName} · {rarestP1.sizeCm}cm
                </div>
              </div>
            </div>
            <div className="text-right shrink-0 tabular-nums">
              <div className="font-num font-bold text-xl text-[#594B4B]">+{rarestP1.totalScore}</div>
              <div className="text-[10px] font-bold text-[#7B6B6B]">
                基础{rarestP1.baseScore} 体型+{rarestP1.sizeBonus} 连钓+{rarestP1.streakBonus}
              </div>
            </div>
          </div>
        )}

        {/* Catch breakdown */}
        <div className="mb-5">
          <h3 className="text-xs font-bold text-[#7B6B6B] mb-2">我的鱼篓清单</h3>
          {grouped.length === 0 ? (
            <div className="rounded-2xl bg-[#FFF2DA] py-3 text-center text-xs font-bold text-[#7B6B6B]">
              这次鱼儿有点害羞，再来一局试试看！
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {grouped.map((g) => (
                <div
                  key={g.fishId}
                  className="rounded-2xl bg-[#FFF2DA] border border-[#594B4B]/30 px-2.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <FishSvg fishId={g.fishId} size={30} />
                    <span className="text-xs font-bold text-[#594B4B] truncate">
                      {g.fishName}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[#E56A5B] tabular-nums shrink-0">
                    x{g.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="toon-btn py-3.5 rounded-3xl bg-[#FF8D7F] text-white font-display text-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            再来一局
          </button>
          <button
            type="button"
            onClick={onReturnMenu}
            className="toon-btn py-3.5 rounded-3xl bg-[#FFF2DA] text-[#594B4B] font-display text-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-5 h-5" />
            主菜单
          </button>
        </div>
      </div>
    </div>
  );
};
