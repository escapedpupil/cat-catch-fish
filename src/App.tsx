/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CAT_PROFILES,
  CatId,
  GAME_BALANCE,
  GameMode,
  ScreenState,
} from './game/config';
import { createPlayerStream, RngFn } from './game/rng';
import {
  createInitialPlayerState,
  createRivalAiMemory,
  determineWinner,
  FishingStepEvent,
  MatchWinner,
  PlayerFishingState,
  RivalAiMemory,
  startCast,
  stepPlayerFishing,
  triggerHook,
  updateRivalAi,
} from './game/rules';
import { PondRenderer } from './game/pondRenderer';
import { audioEngine } from './game/audio';
import {
  loadSaveData,
  recordMatchIntoSave,
  SaveData,
  writeSaveData,
} from './game/storage';
import {
  BroadcastChannelTransport,
  DiscoveredPeer,
} from './game/network/transport';
import {
  MatchStartPayload,
  MessageDeduplicator,
  StateSnapshotPayload,
} from './game/network/protocol';
import { MainMenuOverlay } from './components/MainMenuOverlay';
import { LobbyOverlay } from './components/LobbyOverlay';
import { FishBookModal } from './components/FishBookModal';
import { HelpModal } from './components/HelpModal';
import { PauseModal } from './components/PauseModal';
import { ResultModal } from './components/ResultModal';
import { MatchHud, TensionDomRefs } from './components/MatchHud';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function cloneSummary(p: PlayerFishingState): PlayerFishingState {
  return { ...p, catches: [...p.catches] };
}

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<ScreenState>('MAIN_MENU');
  const [mode, setMode] = useState<GameMode>('practice');
  const [durationSeconds, setDurationSeconds] = useState<number>(GAME_BALANCE.defaultMatchSeconds);
  const [paused, setPaused] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [showFishBook, setShowFishBook] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  // Lobby / cross-tab nearby transport state
  const [isHost, setIsHost] = useState(true);
  const [isAdvertising, setIsAdvertising] = useState(false);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveredPeers, setDiscoveredPeers] = useState<DiscoveredPeer[]>([]);
  const [connectedPeer, setConnectedPeer] = useState<{
    peerId: string;
    nickname: string;
    catId: CatId;
    ready: boolean;
  } | null>(null);
  const [localReady, setLocalReady] = useState(false);
  const [disconnectReason, setDisconnectReason] = useState<string | null>(null);

  // Discrete React HUD snapshots (updated ONLY on phase/score/catch changes, never 60Hz!)
  const [p1Snap, setP1Snap] = useState<PlayerFishingState>(() =>
    createInitialPlayerState('p1', save.nickname, save.selectedCat)
  );
  const [p2Snap, setP2Snap] = useState<PlayerFishingState>(() =>
    createInitialPlayerState(
      'p2',
      CAT_PROFILES[save.selectedCat === 'orange_cat' ? 'cow_cat' : 'orange_cat'].name,
      save.selectedCat === 'orange_cat' ? 'cow_cat' : 'orange_cat'
    )
  );
  const [winner, setWinner] = useState<MatchWinner>('draw');

  // Canvas & simulation refs (isolated outside React re-render loop)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<PondRenderer | null>(null);
  const localIdRef = useRef<string>(makeId('cat'));
  const transportRef = useRef<BroadcastChannelTransport | null>(null);
  const dedupRef = useRef<MessageDeduplicator>(new MessageDeduplicator());
  const activeMatchIdRef = useRef<string>('');
  const lastHeartbeatRef = useRef<number>(0);

  const screenRef = useRef<ScreenState>(screen);
  const modeRef = useRef<GameMode>(mode);
  const pausedRef = useRef<boolean>(paused);
  const isHostRef = useRef<boolean>(isHost);
  const saveRef = useRef<SaveData>(save);

  const p1Ref = useRef<PlayerFishingState>(p1Snap);
  const p2Ref = useRef<PlayerFishingState>(p2Snap);
  const rng1Ref = useRef<RngFn>(createPlayerStream('init', 'p1'));
  const rng2Ref = useRef<RngFn>(createPlayerStream('init', 'p2'));
  const aiRef = useRef<RivalAiMemory>(createRivalAiMemory());
  const timeRemainingRef = useRef<number>(GAME_BALANCE.defaultMatchSeconds);
  const matchElapsedRef = useRef<number>(0);
  const countdownTimerRef = useRef<number>(0);
  const lastCountdownIntRef = useRef<number>(4);
  const snapshotSyncAccumRef = useRef<number>(0);
  const shakeTraumaRef = useRef<number>(0);
  const lastDisplayedSecRef = useRef<number>(-1);
  const p1OutcomeRef = useRef<'victory' | 'defeat' | 'draw' | null>(null);
  const p2OutcomeRef = useRef<'victory' | 'defeat' | 'draw' | null>(null);

  // Direct DOM refs for 60fps tension needle, progress bar & timer text
  const needleRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const hintRef = useRef<HTMLSpanElement | null>(null);
  const timerRef = useRef<HTMLSpanElement | null>(null);
  const p2NeedleRef = useRef<HTMLDivElement | null>(null);
  const p2ProgressRef = useRef<HTMLDivElement | null>(null);

  const tensionRefs: TensionDomRefs = {
    needleRef,
    progressRef,
    hintRef,
    timerRef,
    p2NeedleRef,
    p2ProgressRef,
  };

  useEffect(() => {
    screenRef.current = screen;
    modeRef.current = mode;
    pausedRef.current = paused;
    isHostRef.current = isHost;
    saveRef.current = save;

    if (paused) {
      document.body.dataset.state = 'paused';
    } else if (screen === 'COUNTDOWN' || screen === 'MATCHING') {
      document.body.dataset.state = 'playing';
    } else if (screen === 'RESULT') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'title';
    }
  }, [screen, mode, paused, isHost, save]);

  useEffect(() => {
    audioEngine.setSoundEnabled(save.soundEnabled);
    audioEngine.setMusicEnabled(save.musicEnabled);
  }, [save.soundEnabled, save.musicEnabled]);

  const syncSnapshots = useCallback(() => {
    setP1Snap(cloneSummary(p1Ref.current));
    setP2Snap(cloneSummary(p2Ref.current));
  }, []);

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      writeSaveData(next);
      return next;
    });
  }, []);

  const beginMatch = useCallback(
    (
      nextMode: GameMode,
      seed: string,
      duration: number,
      p1Info: { id: string; nickname: string; catId: CatId },
      p2Info: { id: string; nickname: string; catId: CatId },
      hostRole = true,
      options?: { skipCountdown?: boolean; fromGesture?: boolean }
    ) => {
      if (options?.fromGesture !== false) {
        audioEngine.unlock();
      }
      (document.activeElement as HTMLElement | null)?.blur?.();

      setMode(nextMode);
      modeRef.current = nextMode;
      setIsHost(hostRole);
      isHostRef.current = hostRole;
      setPaused(false);
      pausedRef.current = false;
      setDisconnectReason(null);
      setShowFishBook(false);
      setShowHelp(false);

      activeMatchIdRef.current = seed;
      dedupRef.current.reset();

      p1Ref.current = createInitialPlayerState(p1Info.id, p1Info.nickname, p1Info.catId);
      p2Ref.current = createInitialPlayerState(p2Info.id, p2Info.nickname, p2Info.catId);
      rng1Ref.current = createPlayerStream(seed, p1Info.id);
      rng2Ref.current = createPlayerStream(seed, p2Info.id);
      aiRef.current = createRivalAiMemory();

      timeRemainingRef.current = duration;
      matchElapsedRef.current = 0;
      countdownTimerRef.current = 0;
      lastCountdownIntRef.current = 4;
      lastDisplayedSecRef.current = -1;
      shakeTraumaRef.current = 0;
      p1OutcomeRef.current = null;
      p2OutcomeRef.current = null;
      lastHeartbeatRef.current = Date.now();

      syncSnapshots();
      if (options?.skipCountdown) {
        setCountdown(null);
        setScreen('MATCHING');
        screenRef.current = 'MATCHING';
      } else {
        setCountdown(GAME_BALANCE.countdownSeconds);
        setScreen('COUNTDOWN');
        screenRef.current = 'COUNTDOWN';
      }
    },
    [syncSnapshots]
  );

  const finishMatch = useCallback(
    (reason?: string) => {
      const resultWinner = reason ? 'draw' : determineWinner(p1Ref.current, p2Ref.current);
      setWinner(resultWinner);
      setDisconnectReason(reason ?? null);
      p1OutcomeRef.current =
        resultWinner === 'p1' ? 'victory' : resultWinner === 'p2' ? 'defeat' : 'draw';
      p2OutcomeRef.current =
        resultWinner === 'p2' ? 'victory' : resultWinner === 'p1' ? 'defeat' : 'draw';

      syncSnapshots();
      setScreen('RESULT');
      screenRef.current = 'RESULT';

      if (!reason) {
        audioEngine.playVictory();
        updateSave((prev) =>
          recordMatchIntoSave(
            prev,
            p1Ref.current.score,
            resultWinner === 'p1',
            p1Ref.current.catches
          )
        );
      }
    },
    [syncSnapshots, updateSave]
  );

  const handleFishingEvents = useCallback(
    (events: FishingStepEvent[], isLocalPlayer: boolean) => {
      const canvas = canvasRef.current;
      const w = canvas?.clientWidth || window.innerWidth;
      const h = canvas?.clientHeight || window.innerHeight;

      for (const ev of events) {
        if (ev.type === 'splash') {
          if (ev.splashKind === 'nibble') {
            if (isLocalPlayer) audioEngine.playNibble();
          } else {
            audioEngine.playSplash(ev.splashKind === 'catch');
          }
        } else if (ev.type === 'bite') {
          if (isLocalPlayer) {
            audioEngine.playBite();
          }
        } else if (ev.type === 'catch_success' && ev.catchRecord) {
          const isRare = ev.catchRecord.rarity === 'rare';
          const isLegendary = ev.catchRecord.rarity === 'legendary';
          if (isLocalPlayer) {
            audioEngine.playCatch(isRare, isLegendary);
            shakeTraumaRef.current = Math.min(1, shakeTraumaRef.current + (isLegendary ? 0.85 : isRare ? 0.55 : 0.3));
          }
          rendererRef.current?.triggerCatchPopup(
            isLocalPlayer ? 1 : 2,
            w,
            h,
            `+${ev.catchRecord.totalScore}`,
            ev.catchRecord.fishName,
            isLegendary ? '#BCA9F4' : isRare ? '#FFC95C' : '#FF8D7F'
          );
        } else if (ev.type === 'catch_failed') {
          if (isLocalPlayer) {
            audioEngine.playFail();
            shakeTraumaRef.current = Math.min(1, shakeTraumaRef.current + 0.35);
          }
        }
      }
      if (events.length > 0) {
        syncSnapshots();
      }
    },
    [syncSnapshots]
  );

  const handleStartPractice = useCallback(
    (options?: { skipCountdown?: boolean; fromGesture?: boolean }) => {
      const rivalCat: CatId = saveRef.current.selectedCat === 'orange_cat' ? 'cow_cat' : 'orange_cat';
      beginMatch(
        'practice',
        makeId('practice'),
        durationSeconds,
        {
          id: 'p1',
          nickname: saveRef.current.nickname || '小鱼干玩家',
          catId: saveRef.current.selectedCat,
        },
        {
          id: 'p2',
          nickname: CAT_PROFILES[rivalCat].name + '对手',
          catId: rivalCat,
        },
        true,
        options
      );
    },
    [beginMatch, durationSeconds]
  );

  const handleStartLocal2P = useCallback(() => {
    const p2Cat: CatId = saveRef.current.selectedCat === 'orange_cat' ? 'cow_cat' : 'orange_cat';
    beginMatch(
      'local_2p',
      makeId('local2p'),
      durationSeconds,
      {
        id: 'p1',
        nickname: saveRef.current.nickname || '玩家 A',
        catId: saveRef.current.selectedCat,
      },
      {
        id: 'p2',
        nickname: '玩家 B',
        catId: p2Cat,
      },
      true
    );
  }, [beginMatch, durationSeconds]);

  const handleStartNearbyHost = useCallback(() => {
    if (!connectedPeer) return;
    const seed = activeMatchIdRef.current || makeId('nearby');
    const payload: MatchStartPayload = {
      match_seed: seed,
      duration_seconds: durationSeconds,
      start_timestamp: Date.now(),
      host_player: {
        id: localIdRef.current,
        nickname: saveRef.current.nickname || '房主小猫',
        cat_id: saveRef.current.selectedCat,
      },
      client_player: {
        id: connectedPeer.peerId,
        nickname: connectedPeer.nickname,
        cat_id: connectedPeer.catId,
      },
    };
    transportRef.current?.send('MATCH_START', payload as unknown as Record<string, unknown>, seed);
    beginMatch(
      'nearby_2p',
      seed,
      durationSeconds,
      {
        id: payload.host_player.id,
        nickname: payload.host_player.nickname,
        catId: payload.host_player.cat_id,
      },
      {
        id: payload.client_player.id,
        nickname: payload.client_player.nickname,
        catId: payload.client_player.cat_id,
      },
      true
    );
  }, [beginMatch, connectedPeer, durationSeconds]);

  const handleActionPress = useCallback(
    (playerNum: 1 | 2) => {
      if (screenRef.current !== 'MATCHING' || pausedRef.current) return;
      audioEngine.unlock();

      // If client in nearby_2p, send intent to host!
      if (modeRef.current === 'nearby_2p' && !isHostRef.current && playerNum === 1) {
        const p = p1Ref.current;
        if (p.phase === 'Idle') {
          transportRef.current?.send('CAST', {});
        } else if (p.phase === 'HookPrompt' || p.phase === 'WaitingBite') {
          transportRef.current?.send('HOOK', {});
        } else if (p.phase === 'Reeling') {
          transportRef.current?.send('REEL', { reeling: true });
        }
        return;
      }

      const target = playerNum === 1 ? p1Ref.current : p2Ref.current;
      const rng = playerNum === 1 ? rng1Ref.current : rng2Ref.current;

      if (target.phase === 'Idle') {
        if (startCast(target, rng)) {
          if (playerNum === 1) audioEngine.playCast();
          syncSnapshots();
        }
      } else if (target.phase === 'HookPrompt' || target.phase === 'WaitingBite') {
        const ev = triggerHook(target);
        if (ev) {
          handleFishingEvents([ev], playerNum === 1);
          syncSnapshots();
        }
      } else if (target.phase === 'Reeling') {
        target.isReelingInput = true;
      }
    },
    [handleFishingEvents, syncSnapshots]
  );

  const handleActionRelease = useCallback((playerNum: 1 | 2) => {
    if (modeRef.current === 'nearby_2p' && !isHostRef.current && playerNum === 1) {
      transportRef.current?.send('REEL', { reeling: false });
      return;
    }
    const target = playerNum === 1 ? p1Ref.current : p2Ref.current;
    target.isReelingInput = false;
  }, []);

  // Setup BroadcastChannelTransport for cross-tab nearby discovery
  useEffect(() => {
    const t = new BroadcastChannelTransport(localIdRef.current);
    transportRef.current = t;

    const offPeer = t.onPeerFound((peer) => {
      setDiscoveredPeers((prev) => {
        const filtered = prev.filter((p) => p.peerId !== peer.peerId && Date.now() - p.lastSeen < 5000);
        return [...filtered, peer];
      });
    });

    const offMsg = t.onMessage((msg) => {
      lastHeartbeatRef.current = Date.now();
      if (msg.type === 'JOIN_REQUEST' && isHostRef.current) {
        const roomId = (msg.payload as { room_id: string }).room_id;
        t.stopAdvertising();
        setIsAdvertising(false);
        t.setMatchId(roomId);
        activeMatchIdRef.current = roomId;
        t.send('JOIN_ACCEPT', {
          nickname: saveRef.current.nickname || '房主小猫',
          cat_id: saveRef.current.selectedCat,
          room_id: roomId,
        }, roomId);
        setConnectedPeer({
          peerId: msg.sender_id,
          nickname: '附近玩家',
          catId: saveRef.current.selectedCat === 'orange_cat' ? 'cow_cat' : 'orange_cat',
          ready: false,
        });
        setLocalReady(false);
        setMode('nearby_2p');
        setScreen('READY_ROOM');
        t.send('PLAYER_HELLO', {
          nickname: saveRef.current.nickname || '房主小猫',
          cat_id: saveRef.current.selectedCat,
          role: 'host',
        }, roomId);
        return;
      }

      if (msg.type === 'JOIN_ACCEPT') {
        const payload = msg.payload as { nickname: string; cat_id: CatId; room_id: string };
        t.stopDiscovery();
        setIsDiscovering(false);
        t.setMatchId(payload.room_id);
        activeMatchIdRef.current = payload.room_id;
        setIsHost(false);
        isHostRef.current = false;
        setConnectedPeer({
          peerId: msg.sender_id,
          nickname: payload.nickname,
          catId: payload.cat_id,
          ready: false,
        });
        setLocalReady(false);
        setMode('nearby_2p');
        setScreen('READY_ROOM');
        t.send('PLAYER_HELLO', {
          nickname: saveRef.current.nickname || '客机小猫',
          cat_id: saveRef.current.selectedCat,
          role: 'client',
        }, payload.room_id);
        return;
      }

      if (msg.type === 'PLAYER_HELLO') {
        const p = msg.payload as { nickname: string; cat_id: CatId };
        setConnectedPeer((prev) =>
          prev ? { ...prev, nickname: p.nickname, catId: p.cat_id } : { peerId: msg.sender_id, nickname: p.nickname, catId: p.cat_id, ready: false }
        );
        return;
      }

      if (msg.type === 'PLAYER_READY') {
        const ready = Boolean((msg.payload as { ready?: boolean }).ready);
        setConnectedPeer((prev) => (prev ? { ...prev, ready } : prev));
        return;
      }

      if (msg.type === 'MATCH_START') {
        const payload = msg.payload as unknown as MatchStartPayload;
        beginMatch(
          'nearby_2p',
          payload.match_seed,
          payload.duration_seconds,
          // On client: p1 is local client, p2 is host
          {
            id: payload.client_player.id,
            nickname: payload.client_player.nickname,
            catId: payload.client_player.cat_id,
          },
          {
            id: payload.host_player.id,
            nickname: payload.host_player.nickname,
            catId: payload.host_player.cat_id,
          },
          false
        );
        return;
      }

      if (!dedupRef.current.shouldAccept(msg, activeMatchIdRef.current || null)) {
        return;
      }

      // Host authoritative message handlers for remote player (p2)
      if (isHostRef.current && screenRef.current === 'MATCHING') {
        if (msg.type === 'CAST') {
          if (startCast(p2Ref.current, rng2Ref.current)) syncSnapshots();
        } else if (msg.type === 'HOOK') {
          const ev = triggerHook(p2Ref.current);
          if (ev) handleFishingEvents([ev], false);
        } else if (msg.type === 'REEL') {
          p2Ref.current.isReelingInput = Boolean((msg.payload as { reeling?: boolean }).reeling);
        }
      }

      // Client receives authoritative snapshots from host (swap p1/p2 perspective!)
      if (!isHostRef.current && msg.type === 'STATE_SNAPSHOT') {
        const snap = msg.payload as unknown as StateSnapshotPayload;
        timeRemainingRef.current = snap.time_remaining;
        Object.assign(p1Ref.current, snap.p2);
        Object.assign(p2Ref.current, snap.p1);
        syncSnapshots();
      }

      if (msg.type === 'MATCH_END') {
        finishMatch();
      }

      if (msg.type === 'DISCONNECT' && (screenRef.current === 'MATCHING' || screenRef.current === 'READY_ROOM')) {
        setConnectedPeer(null);
        if (screenRef.current === 'MATCHING') {
          finishMatch('对方已断开连接');
        } else {
          setScreen('NEARBY_LOBBY');
        }
      }
    });

    return () => {
      offPeer();
      offMsg();
      t.dispose();
    };
  }, [beginMatch, finishMatch, handleFishingEvents, syncSnapshots]);

  // ?autostart=1 support (skips countdown & avoids autoplay audio warning)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      handleStartPractice({ skipCountdown: true, fromGesture: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard bindings (Space/Enter start on title, W/Space player1, ArrowUp player2, Esc/P pause, M mute, R restart)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Escape' && (showFishBook || showHelp)) {
        e.preventDefault();
        setShowFishBook(false);
        setShowHelp(false);
        return;
      }
      if (screenRef.current === 'MAIN_MENU' && !showFishBook && !showHelp) {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          handleStartPractice();
        }
        return;
      }

      if (e.code === 'KeyM') {
        updateSave((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
        return;
      }

      if (screenRef.current === 'COUNTDOWN' || screenRef.current === 'MATCHING') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          setPaused((prev) => !prev);
          return;
        }
        if (e.code === 'KeyR') {
          e.preventDefault();
          if (modeRef.current === 'local_2p') handleStartLocal2P();
          else if (modeRef.current === 'practice') handleStartPractice();
          return;
        }
      }

      if (screenRef.current === 'MATCHING' && !pausedRef.current) {
        if (e.code === 'Space' || e.code === 'KeyW') {
          e.preventDefault();
          handleActionPress(1);
        } else if (e.code === 'ArrowUp' && modeRef.current === 'local_2p') {
          e.preventDefault();
          handleActionPress(2);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyW') {
        handleActionRelease(1);
      } else if (e.code === 'ArrowUp' && modeRef.current === 'local_2p') {
        handleActionRelease(2);
      }
    };

    const onBlur = () => {
      p1Ref.current.isReelingInput = false;
      p2Ref.current.isReelingInput = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onBlur);
    };
  }, [
    handleActionPress,
    handleActionRelease,
    handleStartLocal2P,
    handleStartPractice,
    showFishBook,
    showHelp,
    updateSave,
  ]);

  // Isolated 60fps Canvas2D simulation & render loop (mounted ONCE!)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderer = new PondRenderer();
    rendererRef.current = renderer;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderer.render(ctx, w, h, {
        player1: p1Ref.current,
        player2: p2Ref.current,
        isTitle:
          screenRef.current === 'MAIN_MENU' ||
          screenRef.current === 'NEARBY_LOBBY' ||
          screenRef.current === 'READY_ROOM',
        isResult: screenRef.current === 'RESULT',
        p1Outcome: p1OutcomeRef.current,
        p2Outcome: p2OutcomeRef.current,
        shakeTrauma: shakeTraumaRef.current,
      });
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (ts: number) => {
      const rawDt = (ts - lastTs) / 1000;
      lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;

      if (!pausedRef.current) {
        if (screenRef.current === 'COUNTDOWN') {
          countdownTimerRef.current += dt;
          const remaining = GAME_BALANCE.countdownSeconds - Math.floor(countdownTimerRef.current);
          if (remaining !== lastCountdownIntRef.current && remaining >= 0) {
            lastCountdownIntRef.current = remaining;
            setCountdown(remaining);
            audioEngine.playCountdown(remaining === 0);
          }
          if (countdownTimerRef.current >= GAME_BALANCE.countdownSeconds + 0.5) {
            setCountdown(null);
            setScreen('MATCHING');
            screenRef.current = 'MATCHING';
          }
        } else if (screenRef.current === 'MATCHING') {
          const isAuthority = modeRef.current !== 'nearby_2p' || isHostRef.current;

          if (isAuthority) {
            matchElapsedRef.current += dt * 1000;
            timeRemainingRef.current = Math.max(0, timeRemainingRef.current - dt);

            if (modeRef.current === 'practice') {
              updateRivalAi(p2Ref.current, aiRef.current, rng2Ref.current, dt);
            }

            const e1 = stepPlayerFishing(p1Ref.current, dt, matchElapsedRef.current);
            const e2 = stepPlayerFishing(p2Ref.current, dt, matchElapsedRef.current);
            handleFishingEvents(e1, true);
            handleFishingEvents(e2, false);

            if (p1Ref.current.phase === 'Reeling' && p1Ref.current.isReelingInput) {
              audioEngine.playReelTick(p1Ref.current.tension);
            }

            // Host broadcasts periodic compact state snapshots to remote client
            if (modeRef.current === 'nearby_2p') {
              snapshotSyncAccumRef.current += dt;
              if (snapshotSyncAccumRef.current >= 0.08) {
                snapshotSyncAccumRef.current = 0;
                const snapshot: StateSnapshotPayload = {
                  time_remaining: timeRemainingRef.current,
                  p1: {
                    phase: p1Ref.current.phase,
                    tension: p1Ref.current.tension,
                    reelProgress: p1Ref.current.reelProgress,
                    score: p1Ref.current.score,
                    streak: p1Ref.current.streak,
                    catches: p1Ref.current.catches,
                    lastCatch: p1Ref.current.lastCatch,
                    lastFailReason: p1Ref.current.lastFailReason,
                    nibbleFlash: p1Ref.current.nibbleFlash,
                  },
                  p2: {
                    phase: p2Ref.current.phase,
                    tension: p2Ref.current.tension,
                    reelProgress: p2Ref.current.reelProgress,
                    score: p2Ref.current.score,
                    streak: p2Ref.current.streak,
                    catches: p2Ref.current.catches,
                    lastCatch: p2Ref.current.lastCatch,
                    lastFailReason: p2Ref.current.lastFailReason,
                    nibbleFlash: p2Ref.current.nibbleFlash,
                  },
                };
                transportRef.current?.send(
                  'STATE_SNAPSHOT',
                  snapshot as unknown as Record<string, unknown>,
                  activeMatchIdRef.current
                );
              }
            }

            if (timeRemainingRef.current <= 0) {
              if (modeRef.current === 'nearby_2p') {
                transportRef.current?.send('MATCH_END', {}, activeMatchIdRef.current);
              }
              finishMatch();
            }
          }

          // Update live HUD DOM refs directly (zero React reconciliation at 60Hz!)
          const secInt = Math.ceil(timeRemainingRef.current);
          if (secInt !== lastDisplayedSecRef.current && timerRef.current) {
            lastDisplayedSecRef.current = secInt;
            timerRef.current.textContent = String(secInt);
          }

          if (p1Ref.current.phase === 'Reeling') {
            if (needleRef.current) {
              needleRef.current.style.left = `${p1Ref.current.tension}%`;
            }
            if (progressRef.current) {
              progressRef.current.style.width = `${p1Ref.current.reelProgress}%`;
            }
            if (hintRef.current) {
              const t = p1Ref.current.tension;
              if (t > GAME_BALANCE.safeTensionMax) {
                hintRef.current.textContent = '张力太高！快松开！';
                hintRef.current.className = 'text-[#E56A5B]';
              } else if (t < GAME_BALANCE.safeTensionMin) {
                hintRef.current.textContent = '太松啦！按住收线！';
                hintRef.current.className = 'text-[#E4A32E]';
              } else {
                hintRef.current.textContent = '稳住！安全区收线中';
                hintRef.current.className = 'text-[#3D8D65]';
              }
            }
          }

          if (p2Ref.current.phase === 'Reeling') {
            if (p2NeedleRef.current) {
              p2NeedleRef.current.style.left = `${p2Ref.current.tension}%`;
            }
            if (p2ProgressRef.current) {
              p2ProgressRef.current.style.width = `${p2Ref.current.reelProgress}%`;
            }
          }
        }

        // Decay camera shake
        shakeTraumaRef.current = Math.max(0, shakeTraumaRef.current - dt * 1.9);
      }

      // Render dreamy pond scene even on title/lobby/paused/result
      renderer.update(
        pausedRef.current ? 0 : dt,
        {
          player1: p1Ref.current,
          player2: p2Ref.current,
          isTitle: screenRef.current === 'MAIN_MENU' || screenRef.current === 'NEARBY_LOBBY' || screenRef.current === 'READY_ROOM',
          isResult: screenRef.current === 'RESULT',
          p1Outcome: p1OutcomeRef.current,
          p2Outcome: p2OutcomeRef.current,
          shakeTrauma: shakeTraumaRef.current,
        },
        w,
        h
      );

      renderer.render(ctx, w, h, {
        player1: p1Ref.current,
        player2: p2Ref.current,
        isTitle: screenRef.current === 'MAIN_MENU' || screenRef.current === 'NEARBY_LOBBY' || screenRef.current === 'READY_ROOM',
        isResult: screenRef.current === 'RESULT',
        p1Outcome: p1OutcomeRef.current,
        p2Outcome: p2OutcomeRef.current,
        shakeTrauma: shakeTraumaRef.current,
      });

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [finishMatch, handleFishingEvents]);

  const handleToggleAdvertise = () => {
    audioEngine.playClick();
    if (isAdvertising) {
      transportRef.current?.stopAdvertising();
      setIsAdvertising(false);
    } else {
      transportRef.current?.stopDiscovery();
      setIsDiscovering(false);
      setIsHost(true);
      const roomId = makeId('room');
      activeMatchIdRef.current = roomId;
      transportRef.current?.startAdvertising(roomId, save.nickname || '房主小猫', save.selectedCat);
      setIsAdvertising(true);
    }
  };

  const handleToggleDiscover = () => {
    audioEngine.playClick();
    if (isDiscovering) {
      transportRef.current?.stopDiscovery();
      setIsDiscovering(false);
    } else {
      transportRef.current?.stopAdvertising();
      setIsAdvertising(false);
      setDiscoveredPeers([]);
      transportRef.current?.startDiscovery();
      setIsDiscovering(true);
    }
  };

  const handleReturnMenu = () => {
    audioEngine.playClick();
    transportRef.current?.disconnect();
    setIsAdvertising(false);
    setIsDiscovering(false);
    setConnectedPeer(null);
    setPaused(false);
    setCountdown(null);
    p1OutcomeRef.current = null;
    p2OutcomeRef.current = null;
    // Restore cheerful idle cats on the pond title view
    const rivalCat: CatId = save.selectedCat === 'orange_cat' ? 'cow_cat' : 'orange_cat';
    p1Ref.current = createInitialPlayerState('p1', save.nickname, save.selectedCat);
    p2Ref.current = createInitialPlayerState('p2', CAT_PROFILES[rivalCat].name, rivalCat);
    syncSnapshots();
    setScreen('MAIN_MENU');
  };

  const handleSelectCat = (catId: CatId) => {
    audioEngine.playClick();
    updateSave((prev) => ({ ...prev, selectedCat: catId }));
    const rivalCat: CatId = catId === 'orange_cat' ? 'cow_cat' : 'orange_cat';
    p1Ref.current = createInitialPlayerState('p1', save.nickname, catId);
    p2Ref.current = createInitialPlayerState('p2', CAT_PROFILES[rivalCat].name, rivalCat);
    syncSnapshots();
  };

  return (
    <main className="relative w-full h-full overflow-hidden select-none bg-[#FFF2DA]">
      {/* Isolated Full-Bleed Cartoon Vector Pond Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="pond-canvas"
        className="block w-full h-full"
        aria-label="喵喵钓鱼赛池塘场景"
      />

      {screen === 'MAIN_MENU' && (
        <MainMenuOverlay
          selectedCat={save.selectedCat}
          bestScore={save.bestScore}
          soundEnabled={save.soundEnabled}
          onSelectCat={handleSelectCat}
          onStartPractice={handleStartPractice}
          onOpenLobby={() => {
            audioEngine.playClick();
            setScreen('NEARBY_LOBBY');
          }}
          onOpenFishBook={() => {
            audioEngine.playClick();
            setShowFishBook(true);
          }}
          onToggleSound={() => {
            updateSave((prev) => ({
              ...prev,
              soundEnabled: !prev.soundEnabled,
              musicEnabled: !prev.soundEnabled,
            }));
          }}
          onOpenHelp={() => {
            audioEngine.playClick();
            setShowHelp(true);
          }}
        />
      )}

      {(screen === 'NEARBY_LOBBY' || screen === 'READY_ROOM') && (
        <LobbyOverlay
          step={screen === 'NEARBY_LOBBY' ? 'lobby' : 'ready'}
          nickname={save.nickname}
          selectedCat={save.selectedCat}
          durationSeconds={durationSeconds}
          matchMode={mode === 'local_2p' ? 'local_2p' : 'nearby_2p'}
          isHost={isHost}
          isAdvertising={isAdvertising}
          isDiscovering={isDiscovering}
          discoveredPeers={discoveredPeers}
          connectedPeer={connectedPeer}
          localReady={localReady}
          onBack={() => {
            if (screen === 'READY_ROOM') {
              transportRef.current?.disconnect();
              setConnectedPeer(null);
              setScreen('NEARBY_LOBBY');
            } else {
              handleReturnMenu();
            }
          }}
          onNicknameChange={(nickname) => updateSave((prev) => ({ ...prev, nickname }))}
          onSelectCat={handleSelectCat}
          onDurationChange={(sec) => {
            audioEngine.playClick();
            setDurationSeconds(sec);
          }}
          onChooseLocal2P={() => {
            audioEngine.playClick();
            setMode('local_2p');
            setIsHost(true);
            setScreen('READY_ROOM');
          }}
          onToggleAdvertise={handleToggleAdvertise}
          onToggleDiscover={handleToggleDiscover}
          onJoinPeer={(peer) => {
            audioEngine.playClick();
            setIsHost(false);
            transportRef.current?.connect(peer);
          }}
          onToggleReady={() => {
            audioEngine.playClick();
            const next = !localReady;
            setLocalReady(next);
            transportRef.current?.send('PLAYER_READY', { ready: next });
          }}
          onStartMatch={() => {
            if (mode === 'local_2p') {
              handleStartLocal2P();
            } else {
              handleStartNearbyHost();
            }
          }}
        />
      )}

      {(screen === 'COUNTDOWN' || screen === 'MATCHING') && (
        <MatchHud
          mode={mode}
          countdown={countdown}
          player1={p1Snap}
          player2={p2Snap}
          soundEnabled={save.soundEnabled}
          refs={tensionRefs}
          onActionPress={handleActionPress}
          onActionRelease={handleActionRelease}
          onToggleSound={() =>
            updateSave((prev) => ({
              ...prev,
              soundEnabled: !prev.soundEnabled,
              musicEnabled: !prev.soundEnabled,
            }))
          }
          onPause={() => setPaused(true)}
          onRestart={() => {
            if (mode === 'local_2p') handleStartLocal2P();
            else handleStartPractice();
          }}
        />
      )}

      {paused && (
        <PauseModal
          soundEnabled={save.soundEnabled}
          onResume={() => setPaused(false)}
          onRestart={() => {
            if (mode === 'local_2p') handleStartLocal2P();
            else handleStartPractice();
          }}
          onReturnMenu={handleReturnMenu}
          onToggleSound={() =>
            updateSave((prev) => ({
              ...prev,
              soundEnabled: !prev.soundEnabled,
              musicEnabled: !prev.soundEnabled,
            }))
          }
        />
      )}

      {screen === 'RESULT' && (
        <ResultModal
          player1={p1Snap}
          player2={p2Snap}
          winner={winner}
          disconnectReason={disconnectReason}
          onPlayAgain={() => {
            if (mode === 'local_2p') handleStartLocal2P();
            else if (mode === 'nearby_2p' && connectedPeer) {
              setLocalReady(false);
              setScreen('READY_ROOM');
            } else {
              handleStartPractice();
            }
          }}
          onReturnMenu={handleReturnMenu}
        />
      )}

      {showFishBook && (
        <FishBookModal
          fishBook={save.fishBook}
          onClose={() => {
            audioEngine.playClick();
            setShowFishBook(false);
          }}
        />
      )}

      {showHelp && (
        <HelpModal
          onClose={() => {
            audioEngine.playClick();
            setShowHelp(false);
          }}
        />
      )}
    </main>
  );
}
