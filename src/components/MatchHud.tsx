import React from 'react';
import { Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { GAME_BALANCE, GameMode } from '../game/config';
import { getFailReasonText, PlayerFishingState } from '../game/rules';
import { CatAvatarSvg } from './VectorArt';

export interface TensionDomRefs {
  needleRef: React.RefObject<HTMLDivElement | null>;
  progressRef: React.RefObject<HTMLDivElement | null>;
  hintRef: React.RefObject<HTMLSpanElement | null>;
  timerRef: React.RefObject<HTMLSpanElement | null>;
  p2NeedleRef: React.RefObject<HTMLDivElement | null>;
  p2ProgressRef: React.RefObject<HTMLDivElement | null>;
}

interface MatchHudProps {
  mode: GameMode;
  countdown: number | null;
  player1: PlayerFishingState;
  player2: PlayerFishingState;
  soundEnabled: boolean;
  refs: TensionDomRefs;
  onActionPress: (player: 1 | 2) => void;
  onActionRelease: (player: 1 | 2) => void;
  onToggleSound: () => void;
  onPause: () => void;
  onRestart: () => void;
}

function getPhaseButtonProps(p: PlayerFishingState, keyHint: string) {
  switch (p.phase) {
    case 'Idle':
      return {
        label: '抛竿',
        sub: keyHint,
        cls: 'bg-[#FF8D7F] text-white',
      };
    case 'Casting':
      return {
        label: '抛竿中...',
        sub: '鱼钩落水',
        cls: 'bg-[#FFD59E] text-[#594B4B]',
      };
    case 'WaitingBite':
      return {
        label: p.nibbleFlash > 0 ? '鱼儿靠近...' : '等待咬钩',
        sub: '看准“!”再提竿',
        cls: 'bg-[#87D8F2] text-[#594B4B]',
      };
    case 'HookPrompt':
      return {
        label: '快提竿！',
        sub: '立即点击 / 按键',
        cls: 'bg-[#FFC95C] text-[#594B4B] animate-bounce-prompt',
      };
    case 'Reeling':
      return {
        label: '长按收线',
        sub: '松开降张力',
        cls: 'bg-[#73C99E] text-white',
      };
    case 'CatchSuccess':
      return {
        label: p.lastCatch ? `钓到${p.lastCatch.fishName}！` : '钓获成功！',
        sub: p.lastCatch ? `+${p.lastCatch.totalScore} 分` : '',
        cls: 'bg-[#FFC95C] text-[#594B4B]',
      };
    case 'CatchFailed':
      return {
        label: '鱼儿溜走啦',
        sub: getFailReasonText(p.lastFailReason),
        cls: 'bg-[#E9DFD3] text-[#7B6B6B]',
      };
  }
}

export const MatchHud: React.FC<MatchHudProps> = ({
  mode,
  countdown,
  player1,
  player2,
  soundEnabled,
  refs,
  onActionPress,
  onActionRelease,
  onToggleSound,
  onPause,
  onRestart,
}) => {
  const p1Btn = getPhaseButtonProps(player1, mode === 'local_2p' ? '按 W' : '空格');
  const p2Btn = getPhaseButtonProps(player2, '按 ↑');

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4 pointer-events-none">
      {/* Top scoreboard bar matching GDD §6.4 */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-left: Opponent */}
        <div className="toon-panel-sm rounded-3xl px-2.5 sm:px-3.5 py-1.5 flex items-center gap-2 sm:gap-2.5 min-w-0 pointer-events-auto">
          <CatAvatarSvg
            catId={player2.catId}
            size={38}
            mood={player2.phase === 'CatchSuccess' ? 'happy' : player2.phase === 'CatchFailed' ? 'sad' : 'normal'}
          />
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[#7B6B6B] truncate max-w-[76px] sm:max-w-[110px]">
              {player2.nickname}
            </div>
            <div className="flex items-baseline gap-1.5 leading-none">
              <span className="font-num font-bold text-xl sm:text-2xl text-[#594B4B] tabular-nums">
                {player2.score}
              </span>
              <span className="text-[10px] font-bold text-[#7B6B6B] tabular-nums">
                {player2.catches.length}条
              </span>
            </div>
          </div>
        </div>

        {/* Top-center: Unified Match Timer */}
        <div className="toon-panel rounded-3xl px-4 sm:px-6 py-1.5 flex flex-col items-center justify-center shrink-0">
          <span className="text-[10px] font-bold text-[#7B6B6B] leading-none">剩余秒数</span>
          <span
            ref={refs.timerRef}
            className="font-num font-bold text-2xl sm:text-3xl text-[#E56A5B] tabular-nums leading-tight"
          >
            {GAME_BALANCE.defaultMatchSeconds}
          </span>
        </div>

        {/* Top-right: Local Player + compact utility icons */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="toon-panel-sm rounded-3xl px-2.5 sm:px-3.5 py-1.5 flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="text-right min-w-0">
              <div className="text-[11px] font-bold text-[#7B6B6B] truncate max-w-[76px] sm:max-w-[110px]">
                {player1.nickname}
              </div>
              <div className="flex items-baseline justify-end gap-1.5 leading-none">
                {player1.streak > 1 && (
                  <span className="text-[10px] font-bold text-[#E56A5B] tabular-nums">
                    连钓x{player1.streak}
                  </span>
                )}
                <span className="font-num font-bold text-xl sm:text-2xl text-[#E56A5B] tabular-nums">
                  {player1.score}
                </span>
              </div>
            </div>
            <CatAvatarSvg
              catId={player1.catId}
              size={38}
              mood={player1.phase === 'CatchSuccess' ? 'happy' : player1.phase === 'CatchFailed' ? 'sad' : 'normal'}
            />
          </div>

          {/* Utility icon buttons */}
          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleSound();
              }}
              aria-label={soundEnabled ? '静音' : '取消静音'}
              className="toon-btn-sm w-10 h-10 rounded-2xl bg-[#FFF9EE] flex items-center justify-center text-[#594B4B] cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-[#7B6B6B]" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              aria-label="重新开始"
              className="toon-btn-sm w-10 h-10 rounded-2xl bg-[#FFF9EE] flex items-center justify-center text-[#594B4B] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="暂停游戏"
              className="toon-btn-sm w-10 h-10 rounded-2xl bg-[#FFF9EE] flex items-center justify-center text-[#594B4B] cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
          {/* Mobile single pause icon */}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="暂停游戏"
            className="sm:hidden toon-btn-sm w-10 h-10 rounded-2xl bg-[#FFF9EE] flex items-center justify-center text-[#594B4B] cursor-pointer shrink-0"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center 3-2-1 countdown overlay */}
      {countdown !== null && (
        <div className="my-auto flex items-center justify-center pointer-events-none">
          <div className="font-display text-8xl sm:text-9xl text-[#FFC95C] toon-stroke-text animate-pop-in">
            {countdown > 0 ? countdown : '开钓！'}
          </div>
        </div>
      )}

      {/* Bottom Thumb-Zone Control Dock */}
      {mode === 'local_2p' ? (
        <div className="grid grid-cols-2 gap-3 w-full max-w-2xl mx-auto pointer-events-auto">
          {/* P1 Left */}
          <div className="flex flex-col gap-2">
            {player1.phase === 'Reeling' && (
              <div className="toon-panel-sm rounded-2xl p-2 space-y-1">
                <div className="relative h-4 rounded-full bg-[#FFE6DF] border-2 border-[#594B4B] overflow-hidden">
                  <div
                    className="absolute top-0 bottom-0 bg-[#73C99E]"
                    style={{
                      left: `${GAME_BALANCE.safeTensionMin}%`,
                      width: `${GAME_BALANCE.safeTensionMax - GAME_BALANCE.safeTensionMin}%`,
                    }}
                  />
                  <div
                    ref={refs.needleRef}
                    className="absolute top-0 bottom-0 w-2 -ml-1 bg-[#594B4B] rounded-full"
                    style={{ left: '50%' }}
                  />
                </div>
                <div className="h-2 rounded-full bg-[#FFF2DA] border border-[#594B4B] overflow-hidden">
                  <div
                    ref={refs.progressRef}
                    className="h-full bg-[#FFC95C]"
                    style={{ width: '10%' }}
                  />
                </div>
              </div>
            )}
            <button
              type="button"
              onPointerDown={() => onActionPress(1)}
              onPointerUp={() => onActionRelease(1)}
              onPointerLeave={() => onActionRelease(1)}
              onPointerCancel={() => onActionRelease(1)}
              className={`toon-btn h-16 sm:h-18 rounded-3xl flex flex-col items-center justify-center cursor-pointer ${p1Btn.cls}`}
            >
              <span className="font-display text-xl leading-none">{p1Btn.label}</span>
              <span className="text-[11px] font-bold opacity-85 mt-0.5">{p1Btn.sub}</span>
            </button>
          </div>

          {/* P2 Right */}
          <div className="flex flex-col gap-2">
            {player2.phase === 'Reeling' && (
              <div className="toon-panel-sm rounded-2xl p-2 space-y-1">
                <div className="relative h-4 rounded-full bg-[#FFE6DF] border-2 border-[#594B4B] overflow-hidden">
                  <div
                    className="absolute top-0 bottom-0 bg-[#73C99E]"
                    style={{
                      left: `${GAME_BALANCE.safeTensionMin}%`,
                      width: `${GAME_BALANCE.safeTensionMax - GAME_BALANCE.safeTensionMin}%`,
                    }}
                  />
                  <div
                    ref={refs.p2NeedleRef}
                    className="absolute top-0 bottom-0 w-2 -ml-1 bg-[#594B4B] rounded-full"
                    style={{ left: '50%' }}
                  />
                </div>
                <div className="h-2 rounded-full bg-[#FFF2DA] border border-[#594B4B] overflow-hidden">
                  <div
                    ref={refs.p2ProgressRef}
                    className="h-full bg-[#FFC95C]"
                    style={{ width: '10%' }}
                  />
                </div>
              </div>
            )}
            <button
              type="button"
              onPointerDown={() => onActionPress(2)}
              onPointerUp={() => onActionRelease(2)}
              onPointerLeave={() => onActionRelease(2)}
              onPointerCancel={() => onActionRelease(2)}
              className={`toon-btn h-16 sm:h-18 rounded-3xl flex flex-col items-center justify-center cursor-pointer ${p2Btn.cls}`}
            >
              <span className="font-display text-xl leading-none">{p2Btn.label}</span>
              <span className="text-[11px] font-bold opacity-85 mt-0.5">{p2Btn.sub}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2.5 w-full max-w-md mx-auto pointer-events-auto">
          {/* Tension Bar shown cleanly right above action button during Reeling */}
          {player1.phase === 'Reeling' && (
            <div className="toon-panel-sm w-full rounded-3xl px-4 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-[#594B4B]">
                <span>鱼线张力</span>
                <span ref={refs.hintRef} className="text-[#3D8D65]">
                  保持在绿色安全区！
                </span>
              </div>
              {/* Tension track with 30%-75% mint green safe zone */}
              <div className="relative h-5 rounded-full bg-[#FFD2C9] border-2 border-[#594B4B] overflow-hidden">
                <div
                  className="absolute top-0 bottom-0 bg-[#73C99E] border-x-2 border-[#594B4B]/40"
                  style={{
                    left: `${GAME_BALANCE.safeTensionMin}%`,
                    width: `${GAME_BALANCE.safeTensionMax - GAME_BALANCE.safeTensionMin}%`,
                  }}
                />
                <div
                  ref={refs.needleRef}
                  className="absolute -top-0.5 -bottom-0.5 w-3 -ml-1.5 rounded-full bg-[#FFF9EE] border-2 border-[#594B4B] shadow-sm"
                  style={{ left: '52%' }}
                />
              </div>
              {/* Catch Progress track */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-[#7B6B6B] shrink-0">收线进度</span>
                <div className="flex-1 h-2.5 rounded-full bg-[#FFF2DA] border-2 border-[#594B4B] overflow-hidden">
                  <div
                    ref={refs.progressRef}
                    className="h-full bg-[#FFC95C]"
                    style={{ width: '12%' }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Primary Single-Hand Action Button */}
          <button
            type="button"
            onPointerDown={() => onActionPress(1)}
            onPointerUp={() => onActionRelease(1)}
            onPointerLeave={() => onActionRelease(1)}
            onPointerCancel={() => onActionRelease(1)}
            className={`toon-btn w-full max-w-[280px] h-16 sm:h-[72px] rounded-full flex flex-col items-center justify-center cursor-pointer ${p1Btn.cls}`}
          >
            <span className="font-display text-2xl sm:text-[26px] tracking-wider leading-none">
              {p1Btn.label}
            </span>
            {p1Btn.sub && (
              <span className="text-[11px] font-bold opacity-85 mt-1">{p1Btn.sub}</span>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
