import { CatId, GAME_BALANCE } from '../config';
import type { CatchRecord, PlayerFishingState } from '../rules';

export type MessageType =
  | 'DISCOVER_PING'
  | 'DISCOVER_PONG'
  | 'JOIN_REQUEST'
  | 'JOIN_ACCEPT'
  | 'PLAYER_HELLO'
  | 'PLAYER_READY'
  | 'MATCH_START'
  | 'CAST'
  | 'HOOK'
  | 'REEL'
  | 'CATCH_RESULT'
  | 'SCORE_UPDATE'
  | 'STATE_SNAPSHOT'
  | 'MATCH_END'
  | 'HEARTBEAT'
  | 'DISCONNECT';

export interface ProtocolMessage<T = Record<string, unknown>> {
  version: string;
  match_id: string;
  sender_id: string;
  seq: number;
  type: MessageType;
  timestamp: number;
  payload: T;
}

export interface PlayerHelloPayload {
  nickname: string;
  cat_id: CatId;
  role: 'host' | 'client';
}

export interface MatchStartPayload {
  match_seed: string;
  duration_seconds: number;
  start_timestamp: number;
  host_player: { id: string; nickname: string; cat_id: CatId };
  client_player: { id: string; nickname: string; cat_id: CatId };
}

export interface CatchResultPayload {
  player_id: string;
  cast_id: string;
  success: boolean;
  catch_record?: CatchRecord;
  fail_reason?: string;
}

export interface StateSnapshotPayload {
  time_remaining: number;
  p1: Pick<
    PlayerFishingState,
    'phase' | 'tension' | 'reelProgress' | 'score' | 'streak' | 'catches' | 'lastCatch' | 'lastFailReason' | 'nibbleFlash'
  >;
  p2: Pick<
    PlayerFishingState,
    'phase' | 'tension' | 'reelProgress' | 'score' | 'streak' | 'catches' | 'lastCatch' | 'lastFailReason' | 'nibbleFlash'
  >;
}

/**
 * Validates incoming messages against protocol rules from GDD §16.6:
 * - match_id must match when inside a match
 * - per-sender seq must be strictly monotonic (prevents duplicates & replay)
 */
export class MessageDeduplicator {
  private lastSeqBySender = new Map<string, number>();

  reset(): void {
    this.lastSeqBySender.clear();
  }

  shouldAccept(message: ProtocolMessage, expectedMatchId?: string | null): boolean {
    if (!message || message.version !== GAME_BALANCE.protocolVersion) {
      return false;
    }
    if (expectedMatchId && message.match_id !== expectedMatchId) {
      return false;
    }
    const prev = this.lastSeqBySender.get(message.sender_id);
    if (prev !== undefined && message.seq <= prev) {
      return false;
    }
    this.lastSeqBySender.set(message.sender_id, message.seq);
    return true;
  }
}

export function createMessage<T>(
  matchId: string,
  senderId: string,
  seq: number,
  type: MessageType,
  payload: T,
  timestamp = Date.now()
): ProtocolMessage<T> {
  return {
    version: GAME_BALANCE.protocolVersion,
    match_id: matchId,
    sender_id: senderId,
    seq,
    type,
    timestamp,
    payload,
  };
}
