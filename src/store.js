/**
 * localStorage-backed persistence for ha-notification-card, with cross-instance
 * sync so multiple cards / browser tabs sharing a card_id don't clobber each
 * other's state.
 *
 * DOM-agnostic apart from `localStorage` and `BroadcastChannel`, both of which
 * are read off `globalThis` so this can be exercised under Node in tests.
 */

const STORAGE_KEY = "ha-notification-card";

export class NotificationStore {
  constructor(cardId) {
    this._key = `${STORAGE_KEY}-${cardId}`;
    this._syncName = `${STORAGE_KEY}-sync-${cardId}`;
    this._channel = null;
    this._onRemoteChange = null;
  }

  /**
   * Open the cross-instance sync channel. Every card/tab that shares this
   * card_id talks over the same BroadcastChannel: any write announces itself,
   * and peers reload from storage — so dismissals, mutes, etc. stay in sync
   * instead of the last writer silently clobbering the others.
   * Tied to element connect/disconnect so a removed card doesn't leak a
   * channel (which would also pin the element in memory).
   */
  connect(onRemoteChange) {
    this._onRemoteChange = onRemoteChange;
    if (this._channel || typeof BroadcastChannel === "undefined") return;
    try {
      this._channel = new BroadcastChannel(this._syncName);
      this._channel.onmessage = () => {
        // A BroadcastChannel never delivers a sender its own messages, so this
        // only fires for *other* instances — no echo loop, and reloads never
        // write, so they never re-announce.
        if (this._onRemoteChange) this._onRemoteChange();
      };
    } catch {
      this._channel = null;
    }
  }

  disconnect() {
    this._onRemoteChange = null;
    if (this._channel) {
      try {
        this._channel.close();
      } catch {}
      this._channel = null;
    }
  }

  _announce() {
    if (this._channel) {
      try {
        this._channel.postMessage(1);
      } catch {}
    }
  }

  load() {
    try {
      const raw = localStorage.getItem(this._key);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  save(notifications) {
    try {
      localStorage.setItem(this._key, JSON.stringify(notifications));
    } catch {
      // quota exceeded — drop oldest and retry, but never let it throw
      try {
        const trimmed = notifications.slice(-50);
        localStorage.setItem(this._key, JSON.stringify(trimmed));
      } catch {}
    }
    this._announce();
  }

  loadDismissed() {
    try {
      const raw = localStorage.getItem(this._key + "-dismissed");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  saveDismissed(dismissed) {
    try {
      localStorage.setItem(this._key + "-dismissed", JSON.stringify(dismissed));
    } catch {}
    this._announce();
  }

  loadMuted() {
    try {
      const raw = localStorage.getItem(this._key + "-muted");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  saveMuted(muted) {
    try {
      localStorage.setItem(this._key + "-muted", JSON.stringify(muted));
    } catch {}
    this._announce();
  }

  loadAcked() {
    try {
      const raw = localStorage.getItem(this._key + "-acked");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  saveAcked(acked) {
    try {
      localStorage.setItem(this._key + "-acked", JSON.stringify(acked));
    } catch {}
    this._announce();
  }
}
