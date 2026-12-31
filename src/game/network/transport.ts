import { CatId } from '../config';
import { createMessage, MessageType, ProtocolMessage } from './protocol';

export interface DiscoveredPeer {
  peerId: string;
  nickname: string;
  catId: CatId;
  roomId: string;
  lastSeen: number;
}

export interface Transport {
  readonly id: string;
  startAdvertising(roomId: string, nickname: string, catId: CatId): void;
  stopAdvertising(): void;
  startDiscovery(): void;
  stopDiscovery(): void;
  connect(peer: DiscoveredPeer): void;
  send(type: MessageType, payload: Record<string, unknown>, matchId?: string): void;
  disconnect(): void;
  onMessage(handler: (msg: ProtocolMessage) => void): () => void;
  onPeerFound(handler: (peer: DiscoveredPeer) => void): () => void;
  dispose(): void;
}

const CHANNEL_NAME = 'meow-fishing-nearby-v1';

/**
 * Offline local cross-tab transport implementing the same Transport interface
 * envisioned for Google Nearby Connections / LAN NSD+ENet in GDD §8.4.
 */
export class BroadcastChannelTransport implements Transport {
  readonly id: string;
  private channel: BroadcastChannel | null = null;
  private seq = 0;
  private currentMatchId = 'lobby';
  private advertisingInfo: { roomId: string; nickname: string; catId: CatId } | null = null;
  private discoverTimer: number | null = null;
  private advertiseTimer: number | null = null;
  private msgHandlers = new Set<(msg: ProtocolMessage) => void>();
  private peerHandlers = new Set<(peer: DiscoveredPeer) => void>();

  constructor(playerId: string) {
    this.id = playerId;
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (event) => {
        const msg = event.data as ProtocolMessage;
        if (!msg || msg.sender_id === this.id) return;

        if (msg.type === 'DISCOVER_PING' && this.advertisingInfo) {
          this.sendRaw('DISCOVER_PONG', {
            peerId: this.id,
            roomId: this.advertisingInfo.roomId,
            nickname: this.advertisingInfo.nickname,
            catId: this.advertisingInfo.catId,
          });
          return;
        }

        if (msg.type === 'DISCOVER_PONG') {
          const p = msg.payload as {
            peerId: string;
            roomId: string;
            nickname: string;
            catId: CatId;
          };
          this.peerHandlers.forEach((fn) =>
            fn({
              peerId: p.peerId,
              roomId: p.roomId,
              nickname: p.nickname,
              catId: p.catId,
              lastSeen: Date.now(),
            })
          );
          return;
        }

        this.msgHandlers.forEach((fn) => fn(msg));
      };
    }
  }

  setMatchId(matchId: string): void {
    this.currentMatchId = matchId;
  }

  startAdvertising(roomId: string, nickname: string, catId: CatId): void {
    this.advertisingInfo = { roomId, nickname, catId };
    this.currentMatchId = roomId;
    const beacon = () => {
      if (!this.advertisingInfo) return;
      this.sendRaw('DISCOVER_PONG', {
        peerId: this.id,
        roomId: this.advertisingInfo.roomId,
        nickname: this.advertisingInfo.nickname,
        catId: this.advertisingInfo.catId,
      });
    };
    beacon();
    if (this.advertiseTimer) window.clearInterval(this.advertiseTimer);
    this.advertiseTimer = window.setInterval(beacon, 1500);
  }

  stopAdvertising(): void {
    this.advertisingInfo = null;
    if (this.advertiseTimer) {
      window.clearInterval(this.advertiseTimer);
      this.advertiseTimer = null;
    }
  }

  startDiscovery(): void {
    const ping = () => this.sendRaw('DISCOVER_PING', { seeker: this.id });
    ping();
    if (this.discoverTimer) window.clearInterval(this.discoverTimer);
    this.discoverTimer = window.setInterval(ping, 1600);
  }

  stopDiscovery(): void {
    if (this.discoverTimer) {
      window.clearInterval(this.discoverTimer);
      this.discoverTimer = null;
    }
  }

  connect(peer: DiscoveredPeer): void {
    this.currentMatchId = peer.roomId;
    this.sendRaw('JOIN_REQUEST', { target_id: peer.peerId, room_id: peer.roomId });
  }

  send(type: MessageType, payload: Record<string, unknown>, matchId?: string): void {
    this.sendRaw(type, payload, matchId ?? this.currentMatchId);
  }

  private sendRaw(type: MessageType, payload: Record<string, unknown>, matchId?: string): void {
    if (!this.channel) return;
    this.seq += 1;
    const msg = createMessage(
      matchId ?? this.currentMatchId,
      this.id,
      this.seq,
      type,
      payload
    );
    this.channel.postMessage(msg);
  }

  disconnect(): void {
    this.sendRaw('DISCONNECT', {});
    this.stopAdvertising();
    this.stopDiscovery();
  }

  onMessage(handler: (msg: ProtocolMessage) => void): () => void {
    this.msgHandlers.add(handler);
    return () => this.msgHandlers.delete(handler);
  }

  onPeerFound(handler: (peer: DiscoveredPeer) => void): () => void {
    this.peerHandlers.add(handler);
    return () => this.peerHandlers.delete(handler);
  }

  dispose(): void {
    this.stopAdvertising();
    this.stopDiscovery();
    this.msgHandlers.clear();
    this.peerHandlers.clear();
    this.channel?.close();
    this.channel = null;
  }
}
