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
    this._fallback = new Map();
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
      this._channel.onmessage = ({ data }) => {
        // A peer successfully persisted these slices after a local failure.
        if (Array.isArray(data)) {
          for (const suffix of data) this._fallback.delete(suffix);
        }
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

  // Serialize read-modify-write across tabs where Web Locks are available.
  // On plain HTTP the same synchronous transaction still refreshes stale data.
  update(change) {
    let started = false;
    const run = () => {
      started = true;
      this._batch = true;
      try {
        change();
      } finally {
        this._batch = false;
        if (this._dirty?.size) this._announce();
      }
    };
    // Access to locks can be denied even when the API is present.
    const fallback = error => {
      if (started) throw error;
      return run();
    };
    try {
      const locks = globalThis.navigator?.locks;
      if (locks?.request) return locks.request(this._syncName, run).catch(fallback);
    } catch (error) {
      return fallback(error);
    }
    run();
  }

  _announce() {
    const slices = [...this._dirty];
    this._dirty.clear();
    try {
      this._channel?.postMessage(slices);
    } catch {}
  }

  _read(suffix) {
    if (this._fallback.has(suffix)) return JSON.parse(this._fallback.get(suffix));
    try {
      return JSON.parse(localStorage.getItem(this._key + suffix));
    } catch {
      return null;
    }
  }

  _map(suffix) {
    const data = this._read(suffix);
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  }

  _write(suffix, data) {
    try {
      localStorage.setItem(this._key + suffix, JSON.stringify(data));
    } catch {
      // Keep this card usable even if storage is blocked or full.
      this._fallback.set(suffix, JSON.stringify(data));
      return false;
    }
    this._fallback.delete(suffix);
    (this._dirty ??= new Set()).add(suffix);
    if (!this._batch) this._announce();
    return true;
  }

  load() {
    const data = this._read("");
    return Array.isArray(data)
      ? data.filter(n => typeof n?.id === "string")
      : [];
  }

  save(notifications, dismissed = {}) {
    if (!this._write("", notifications) && notifications.length > 1) {
      // Only reclaim dismissed rows. Keep the full active list in memory
      // if the browser still cannot persist it.
      const active = notifications.filter(n => !dismissed[n.id]);
      if (active.length < notifications.length && this._write("", active)) return active;
      this._fallback.set("", JSON.stringify(notifications));
    }
    return notifications;
  }

  loadDismissed() { return this._map("-dismissed"); }
  saveDismissed(data) { this._write("-dismissed", data); }
  loadMuted() { return this._map("-muted"); }
  saveMuted(data) { this._write("-muted", data); }
  loadAcked() { return this._map("-acked"); }
  saveAcked(data) { this._write("-acked", data); }
}
