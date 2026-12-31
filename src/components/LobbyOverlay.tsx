import React from 'react';
import { ArrowLeft, Check, Radio, RefreshCw, Search, Smartphone, Users } from 'lucide-react';
import { CAT_PROFILES, CatId, GAME_BALANCE } from '../game/config';
import type { DiscoveredPeer } from '../game/network/transport';
import { CatAvatarSvg } from './VectorArt';

interface LobbyOverlayProps {
  step: 'lobby' | 'ready';
  nickname: string;
  selectedCat: CatId;
  durationSeconds: number;
  matchMode: 'local_2p' | 'nearby_2p';
  isHost: boolean;
  isAdvertising: boolean;
  isDiscovering: boolean;
  discoveredPeers: DiscoveredPeer[];
  connectedPeer: { nickname: string; catId: CatId; ready: boolean } | null;
  localReady: boolean;
  onBack: () => void;
  onNicknameChange: (name: string) => void;
  onSelectCat: (cat: CatId) => void;
  onDurationChange: (sec: number) => void;
  onChooseLocal2P: () => void;
  onToggleAdvertise: () => void;
  onToggleDiscover: () => void;
  onJoinPeer: (peer: DiscoveredPeer) => void;
  onToggleReady: () => void;
  onStartMatch: () => void;
}

export const LobbyOverlay: React.FC<LobbyOverlayProps> = ({
  step,
  nickname,
  selectedCat,
  durationSeconds,
  matchMode,
  isHost,
  isAdvertising,
  isDiscovering,
  discoveredPeers,
  connectedPeer,
  localReady,
  onBack,
  onNicknameChange,
  onSelectCat,
  onDurationChange,
  onChooseLocal2P,
  onToggleAdvertise,
  onToggleDiscover,
  onJoinPeer,
  onToggleReady,
  onStartMatch,
}) => {
  const peerCat: CatId = connectedPeer
    ? connectedPeer.catId
    : selectedCat === 'orange_cat'
    ? 'cow_cat'
    : 'orange_cat';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#594B4B]/45">
      <div className="toon-panel animate-pop-in w-full max-w-lg rounded-[32px] p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 mb-4">
          <button
            type="button"
            onClick={onBack}
            className="toon-btn-sm h-10 px-3 rounded-2xl bg-[#FFF2DA] flex items-center gap-1.5 text-sm font-bold text-[#594B4B] cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            返回
          </button>
          <h2 className="font-display text-2xl sm:text-3xl text-[#594B4B] tracking-wide">
            {step === 'lobby' ? '双人对战大厅' : '准备房间'}
          </h2>
          <div className="w-16" />
        </div>

        {step === 'lobby' ? (
          <div className="space-y-4">
            {/* Local same-device 2P */}
            <button
              type="button"
              onClick={onChooseLocal2P}
              className="toon-btn w-full rounded-3xl bg-[#FFC95C] p-4 flex items-center gap-4 text-left cursor-pointer"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#FFF9EE] border-2 border-[#594B4B] flex items-center justify-center shrink-0">
                <Smartphone className="w-6 h-6 text-[#594B4B]" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-xl text-[#594B4B]">同屏双人对战</div>
                <p className="text-xs sm:text-sm text-[#594B4B]/80 font-medium">
                  面对面共享屏幕：左区 P1（W 键），右区 P2（↑ 键）
                </p>
              </div>
            </button>

            {/* Offline cross-tab Nearby Transport */}
            <div className="rounded-3xl bg-[#FFF2DA] border-2 border-[#594B4B] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display text-lg text-[#594B4B]">
                  <Users className="w-5 h-5 text-[#E56A5B]" />
                  <span>近距离局域联机</span>
                </div>
                <span className="text-xs text-[#7B6B6B] font-medium">离线广播通道</span>
              </div>
              <p className="text-xs text-[#7B6B6B] leading-relaxed">
                在当前浏览器打开两个标签页，分别选择“创建房间”和“搜索玩家”即可体验主机权威同步对战。
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onToggleAdvertise}
                  className={`toon-btn-sm py-2.5 px-3 rounded-2xl text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    isAdvertising ? 'bg-[#FF8D7F] text-white' : 'bg-[#73C99E] text-white'
                  }`}
                >
                  <Radio className="w-4 h-4" />
                  {isAdvertising ? '停止广播' : '创建房间'}
                </button>
                <button
                  type="button"
                  onClick={onToggleDiscover}
                  className={`toon-btn-sm py-2.5 px-3 rounded-2xl text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    isDiscovering ? 'bg-[#FFC95C] text-[#594B4B]' : 'bg-[#87D8F2] text-[#594B4B]'
                  }`}
                >
                  {isDiscovering ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                  {isDiscovering ? '正在搜索' : '搜索玩家'}
                </button>
              </div>

              {/* Discovered device list */}
              <div className="pt-1 space-y-2">
                {discoveredPeers.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-[#594B4B]/25 py-4 px-3 text-center text-xs text-[#7B6B6B]">
                    {isDiscovering
                      ? '正在搜索附近的喵喵玩家，请确认另一标签页已点击“创建房间”'
                      : isAdvertising
                      ? '正在广播房间信号，等待附近玩家加入...'
                      : '暂未发现附近房间，点击上方按钮开始创建或搜索'}
                  </div>
                ) : (
                  discoveredPeers.map((peer) => (
                    <div
                      key={peer.peerId}
                      className="rounded-2xl bg-[#FFF9EE] border-2 border-[#594B4B] p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CatAvatarSvg catId={peer.catId} size={36} mood="happy" />
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-[#594B4B] truncate">
                            {peer.nickname}
                          </div>
                          <div className="text-xs text-[#7B6B6B]">
                            {CAT_PROFILES[peer.catId].name} · 房间 {peer.roomId.slice(-4)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onJoinPeer(peer)}
                        className="toon-btn-sm px-3.5 py-1.5 rounded-xl bg-[#FF8D7F] text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        加入
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Player profile quick config */}
            <div className="flex items-center gap-3 pt-1">
              <label htmlFor="lobby-nickname" className="text-xs font-bold text-[#7B6B6B] shrink-0">
                我的昵称
              </label>
              <input
                id="lobby-nickname"
                type="text"
                maxLength={10}
                value={nickname}
                onChange={(e) => onNicknameChange(e.target.value)}
                placeholder="输入昵称"
                className="flex-1 min-w-0 h-10 px-3 rounded-2xl bg-white border-2 border-[#594B4B] text-sm font-bold text-[#594B4B] focus:outline-none focus:ring-2 focus:ring-[#FFC95C]"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Players pair showcase */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-3xl bg-[#FFF2DA] border-2 border-[#594B4B] p-3.5 flex flex-col items-center gap-2">
                <CatAvatarSvg catId={selectedCat} size={58} mood={localReady ? 'happy' : 'normal'} />
                <div className="font-bold text-sm text-[#594B4B] truncate max-w-full">
                  {nickname || '玩家 A'}
                </div>
                <div className="text-xs text-[#7B6B6B]">
                  {CAT_PROFILES[selectedCat].name} · {matchMode === 'local_2p' ? 'P1' : isHost ? '主机' : '客机'}
                </div>
                <span
                  className={`text-xs font-bold ${
                    localReady ? 'text-[#3D8D65]' : 'text-[#7B6B6B]'
                  }`}
                >
                  {localReady ? '已准备 ✓' : '待准备'}
                </span>
              </div>

              <div className="rounded-3xl bg-[#FFF2DA] border-2 border-[#594B4B] p-3.5 flex flex-col items-center gap-2">
                <CatAvatarSvg
                  catId={peerCat}
                  size={58}
                  mood={matchMode === 'local_2p' || connectedPeer?.ready ? 'happy' : 'normal'}
                />
                <div className="font-bold text-sm text-[#594B4B] truncate max-w-full">
                  {matchMode === 'local_2p' ? '玩家 B' : connectedPeer?.nickname ?? '等待玩家'}
                </div>
                <div className="text-xs text-[#7B6B6B]">
                  {CAT_PROFILES[peerCat].name} · {matchMode === 'local_2p' ? 'P2' : '对手'}
                </div>
                <span
                  className={`text-xs font-bold ${
                    matchMode === 'local_2p' || connectedPeer?.ready
                      ? 'text-[#3D8D65]'
                      : 'text-[#7B6B6B]'
                  }`}
                >
                  {matchMode === 'local_2p' || connectedPeer?.ready ? '已准备 ✓' : '待准备'}
                </span>
              </div>
            </div>

            {/* Character & Duration settings */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FFF2DA] border-2 border-[#594B4B]/20 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-[#7B6B6B] mr-1">角色</span>
                {(['orange_cat', 'cow_cat'] as CatId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectCat(id)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold cursor-pointer border-2 ${
                      selectedCat === id
                        ? 'bg-[#FFC95C] border-[#594B4B] text-[#594B4B]'
                        : 'bg-[#FFF9EE] border-transparent text-[#7B6B6B]'
                    }`}
                  >
                    {CAT_PROFILES[id].name}
                  </button>
                ))}
              </div>

              {(matchMode === 'local_2p' || isHost) && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-[#7B6B6B] mr-1">时长</span>
                  {GAME_BALANCE.matchDurationOptions.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onDurationChange(sec)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-bold cursor-pointer tabular-nums border-2 ${
                        durationSeconds === sec
                          ? 'bg-[#87D8F2] border-[#594B4B] text-[#594B4B]'
                          : 'bg-[#FFF9EE] border-transparent text-[#7B6B6B]'
                      }`}
                    >
                      {sec}秒
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Ready / Start CTA */}
            {matchMode === 'local_2p' ? (
              <button
                type="button"
                data-start="true"
                onClick={onStartMatch}
                className="toon-btn w-full py-3.5 rounded-3xl bg-[#FF8D7F] text-white font-display text-2xl tracking-wider cursor-pointer"
              >
                开始同屏对决
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onToggleReady}
                  className={`toon-btn py-3 rounded-3xl font-display text-xl flex items-center justify-center gap-1.5 cursor-pointer ${
                    localReady ? 'bg-[#73C99E] text-white' : 'bg-[#FFC95C] text-[#594B4B]'
                  }`}
                >
                  <Check className="w-5 h-5" />
                  {localReady ? '取消准备' : '我已准备'}
                </button>
                <button
                  type="button"
                  disabled={!isHost || !localReady || !connectedPeer?.ready}
                  onClick={onStartMatch}
                  className="toon-btn py-3 rounded-3xl bg-[#FF8D7F] text-white font-display text-xl disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isHost ? '开始比赛' : '等待房主'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
