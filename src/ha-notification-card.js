/**
 * ha-notification-card
 * Entity-driven notification center for Home Assistant dashboards.
 *
 * Features:
 *  - Entity-driven notifications with configurable triggers
 *  - Swipe/tap dismiss, long-press detail expand
 *  - Severity levels with HA theme colour mapping
 *  - Template messages with variable interpolation
 *  - Auto-expiry per notification or global
 *  - Persistent storage via localStorage
 *  - Collapsible with configurable visible count
 *  - Full visual card editor
 *  - Respects HA CSS theme variables
 *  - Notification grouping/stacking for repeated entity triggers
 *  - Mute/snooze per entity
 *  - Vibration option on new notifications
 *  - "for:" duration modifier — entity must stay in triggered state for X time
 */

import { LitElement, html, css, nothing } from "lit";
import { repeat } from "lit/directives/repeat.js";
import {
  uid,
  interpolate,
  friendlyTimestamp,
  severityIcon,
  severityCSSVar,
  parseDuration,
  isInTriggeredState,
  checkTrigger,
  entityLastChanged,
  ackSuppresses,
  watcherKey,
  positiveCount,
} from "./helpers.js";
import { NotificationStore } from "./store.js";

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const CARD_VERSION = "2.3.0";
const DEFAULT_VISIBLE = 4;
const DEFAULT_EXPIRY_MINUTES = 0; // 0 = no auto-expiry
const SWIPE_THRESHOLD = 80; // px
const LONG_PRESS_MS = 500;
const isBand = cfg => ["above", "below", "unavailable"].includes(cfg?.trigger);
const SEVERITY_ORDER = ["critical", "error", "warning", "info", "success"];

const TRIGGER_TYPES = [
  { value: "state", label: "Specific state" },
  { value: "on", label: "Turns on" },
  { value: "off", label: "Turns off" },
  { value: "any", label: "Any change" },
  { value: "above", label: "Above threshold" },
  { value: "below", label: "Below threshold" },
  { value: "unavailable", label: "Unavailable / Unknown" },
];

const SEVERITY_LEVELS = [
  { value: "info", label: "Info" },
  { value: "success", label: "Success" },
  { value: "warning", label: "Warning" },
  { value: "error", label: "Error" },
  { value: "critical", label: "Critical" },
];

/* ------------------------------------------------------------------ */
/*  Main Card                                                          */
/* ------------------------------------------------------------------ */

class HaNotificationCard extends LitElement {
  static get properties() {
    return {
      hass: { type: Object },
      _config: { type: Object, state: true },
      _notifications: { type: Array, state: true },
      _expanded: { type: Boolean, state: true },
      _expandedId: { type: String, state: true },
      _dismissed: { type: Object, state: true },
      _muted: { type: Object, state: true },
    };
  }

  constructor() {
    super();
    this._notifications = [];
    this._expanded = false;
    this._expandedId = null;
    this._previousStates = new Map();
    this._watchers = new Map();
    this._dismissed = {};
    this._muted = {};
    this._acked = {}; // rule (legacy entity) -> last acknowledged state
    this._animations = new Map();
    this._swipeState = {}; // plain field: gesture is applied via direct style writes, not templates
    this._ignoreNextClick = false;
    this._store = null;
    this._expiryTimer = null;
    this._longPressTimer = null;
    this._longPressFired = false;
    this._pendingForTimers = new Map();
    this._reconcile = true;
  }

  /* ----- Config ----- */

  setConfig(config) {
    if (!config.entities || !Array.isArray(config.entities)) {
      throw new Error("You need to define entities");
    }
    const occurrences = new Map();
    const cardId = config.card_id || "default";
    const changedId = cardId !== this._config?.card_id;
    this._config = {
      title: config.title || "Notifications",
      card_id: cardId,
      visible_count: positiveCount(config.visible_count, DEFAULT_VISIBLE),
      expiry_minutes: config.expiry_minutes ?? DEFAULT_EXPIRY_MINUTES,
      hide_when_empty: config.hide_when_empty ?? false,
      show_empty: config.show_empty ?? true,
      empty_text: config.empty_text || "No notifications",
      show_header: config.show_header ?? true,
      show_badge: config.show_badge ?? true,
      show_clear_all: config.show_clear_all ?? true,
      show_timestamp: config.show_timestamp ?? true,
      sort_by: config.sort_by || "newest", // newest | oldest | severity
      group_repeated: config.group_repeated ?? true,
      vibrate: config.vibrate ?? false,
      max_stored: positiveCount(config.max_stored, 100),
      entities: config.entities.map((e) => {
        let threshold = String(e.threshold ?? "").trim() ? Number(e.threshold) : null;
        if (threshold != null && !Number.isFinite(threshold)) {
          console.warn(
            `notification-card: entity "${e.entity}" has a non-numeric threshold "${e.threshold}" — above/below triggers will never fire.`
          );
          threshold = null;
        }
        const trigger = e.trigger || "any";
        const cfg = {
          entity: e.entity,
          name: e.name || null,
          trigger,
          state: e.state == null ? null : String(e.state),
          threshold,
          severity: e.severity || "info",
          message: e.message || null,
          icon: e.icon || null,
          expiry_minutes: e.expiry_minutes ?? null,
          keep_on_change: e.keep_on_change ?? config.keep_on_change ?? true,
          _forMs: trigger === "any" ? 0 : parseDuration(e.for),
          enabled: e.enabled ?? true,
        };
        cfg.key = watcherKey(cfg, occurrences);
        return cfg;
      }),
    };
    this._watchers = new Map(this._config.entities
      .filter(cfg => cfg.enabled && cfg.entity)
      .map(cfg => [cfg.key, cfg]));
    for (const key of this._previousStates.keys()) {
      if (changedId || !this._watchers.has(key)) {
        this._previousStates.delete(key);
        this._cancelTimer(key);
      }
    }
    this._reconcile = true;
    if (changedId) {
      this._cancelTouch();
      this._cancelAnimations();
      this._expandedId = null;
      this._expanded = false;
      this._store?.disconnect();
      this._store = new NotificationStore(cardId);
      if (this.isConnected) {
        this._store.connect(() => this._withStore());
        this._reloadFromStore();
      }
    }
  }

  getCardSize() {
    const active = this._notifications.reduce((count, n) =>
      this._dismissed[n.id] ? count : count + 1, 0);
    const count = Math.min(
      active,
      this._config?.visible_count ?? DEFAULT_VISIBLE
    );
    return Math.max(1, count + 1);
  }

  static getConfigElement() {
    return document.createElement("notification-card-editor");
  }

  static getStubConfig() {
    return {
      title: "Notifications",
      visible_count: 4,
      expiry_minutes: 0,
      entities: [
        {
          entity: "",
          trigger: "any",
          severity: "info",
          message: "{name} changed to {state}",
        },
      ],
    };
  }

  /* ----- Lifecycle ----- */

  connectedCallback() {
    super.connectedCallback();
    this._reconcile = true;
    this._reloadFromStore();
    this._startExpiryTimer();
    this._store?.connect(() => this._withStore());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._stopExpiryTimer();
    for (const key of this._pendingForTimers.keys()) this._cancelTimer(key);
    this._previousStates.clear();
    this._cancelTouch();
    this._cancelAnimations();
    clearTimeout(this._clickTimer);
    this._store?.disconnect();
  }

  /**
   * Adopt state persisted by another card/tab sharing this card_id.
   * Reload only — never write — so this can't echo back over the channel.
   */
  _reloadFromStore() {
    if (!this._store) return;
    this._notifications = this._store.load();
    this._dismissed = this._store.loadDismissed();
    this._legacyDismissals = Object.keys(this._dismissed).length > 0;
    this._muted = this._store.loadMuted();
    this._acked = this._store.loadAcked();
    if (this._expandedId && (this._dismissed[this._expandedId] ||
        !this._notifications.some(n => n.id === this._expandedId))) this._expandedId = null;
  }

  _withStore(change) {
    const store = this._store;
    return store.update(() => {
      if (this._store !== store || !this.isConnected) return;
      this._reloadFromStore();
      change?.();
    });
  }

  /**
   * Only re-render / re-evaluate when a *configured* entity actually changed
   * (or when internal reactive state changed). Without this the card does a
   * full filter+sort+render on every state change of every entity in HA.
   */
  shouldUpdate(changedProps) {
    if (!this._config) return false;
    // Any internal reactive-state change (expand, dismiss, mute, ...) renders.
    for (const key of changedProps.keys()) {
      if (key !== "hass") return true;
    }
    const oldHass = changedProps.get("hass");
    if (!oldHass || !this.hass) return true;
    // hass changed — only re-render if a *configured* entity actually changed.
    for (const entCfg of this._watchers.values()) {
      if (oldHass.states[entCfg.entity] !== this.hass.states[entCfg.entity]) {
        return true;
      }
    }
    return false;
  }

  willUpdate(changedProps) {
    if (this.isConnected && this.hass && (this._reconcile || changedProps.has("hass"))) {
      this._evaluateEntities();
    }
  }

  /** HA sections layout sizing (avoids the fragile parent-poking path). */
  getGridOptions() {
    return { columns: 12, min_columns: 6, min_rows: 1 };
  }

  /* ----- Entity evaluation ----- */

  _evaluateEntities() {
    const additions = [];
    const resolved = new Set();
    const initial = this._reconcile;
    this._reconcile = false;
    for (const cfg of this._watchers.values()) {
      const { entity, key } = cfg;
      const obj = this.hass.states[entity];
      const prev = this._previousStates.get(key);
      if (!obj) {
        this._cancelTimer(key);
        this._previousStates.delete(key);
        continue;
      }

      const current = obj.state;
      this._previousStates.set(key, current);
      if (!initial && current === prev) continue;
      if (!isInTriggeredState(cfg, current)) {
        this._cancelTimer(key);
        if (!cfg.keep_on_change || (isBand(cfg) &&
            (initial || this._acked[key] || isInTriggeredState(cfg, prev)))) resolved.add(key);
        continue;
      }

      const first = prev === undefined;
      if (first && cfg.trigger === "any") continue;
      if (!first && !checkTrigger(cfg, current, prev)) continue;
      const changed = entityLastChanged(obj);
      // HA cannot reconstruct a threshold crossing before the last sample.
      // Once observed live, keep the original deadline across in-band changes.
      const elapsed = first && changed ? Math.max(0, Date.now() - changed) : 0;
      const remaining = cfg._forMs - elapsed;
      if (remaining > 0) {
        this._scheduleTimer(key, prev, Date.now() + remaining, changed);
      } else {
        additions.push({ cfg, obj, prev, first });
      }
    }
    if (additions.length || resolved.size || initial) {
      this._applyChanges(additions, resolved);
    }
  }

  _cancelTimer(key) {
    clearTimeout(this._pendingForTimers.get(key));
    this._pendingForTimers.delete(key);
  }

  _scheduleTimer(key, prev, deadline, crossing) {
    // Browsers use a signed 32-bit delay. Split longer durations into chunks.
    const delay = Math.min(2147483647, Math.max(1, deadline - Date.now()));
    const timer = setTimeout(() => {
      this._pendingForTimers.delete(key);
      const cfg = this._watchers.get(key);
      if (!cfg || !this.isConnected) return;
      if (Date.now() < deadline) {
        this._scheduleTimer(key, prev, deadline, crossing);
        return;
      }
      const obj = this.hass?.states[cfg.entity];
      if (obj && isInTriggeredState(cfg, obj.state)) {
        this._applyChanges([{ cfg, obj, prev, first: prev === undefined, delayed: true, crossing }]);
      }
    }, delay);
    this._pendingForTimers.set(key, timer);
  }

  // Older rows lack a rule identifier. Only adopt unambiguous matches.
  _migrateRows() {
    let changed = false;
    for (const row of this._notifications) {
      if (row.rule) continue;
      const matches = [...this._watchers.values()].filter(cfg =>
        cfg.entity === row.entity && cfg.severity === row.severity &&
        isInTriggeredState(cfg, row.state));
      if (matches.length === 1) {
        row.rule = matches[0].key;
        const obj = this.hass?.states[row.entity];
        if (obj?.state === row.state && (!row.timestamp || entityLastChanged(obj) <= row.timestamp)) {
          row.lastChanged = entityLastChanged(obj);
        }
        changed = true;
      }
    }
    return changed;
  }

  // One transaction per HA update, even when dozens of rules fire together.
  _applyChanges(additions, resolved = new Set()) {
    this._withStore(() => {
      let changed = this._migrateRows();
      let buzz = false;
      const dismissed = this._notifications.filter(n =>
        !this._dismissed[n.id] && (this._expired(n) ||
          (resolved.has(n.rule) && this._watchers.get(n.rule)?.keep_on_change === false)));
      let ackChanged = this._acknowledge(dismissed);
      // Readings can drift while a threshold remains true. Re-arm only
      // after an observed recovery, including one seen on dashboard load.
      for (const key of resolved) {
        if (isBand(this._watchers.get(key)) && this._acked[key]) {
          delete this._acked[key];
          ackChanged = true;
        }
      }
      if (ackChanged) this._store.saveAcked(this._acked);
      if (Object.keys(this._dismissed).length) {
        this._notifications = this._notifications.filter(n => !this._dismissed[n.id]);
        changed = true;
      }
      const active = new Map(this._notifications.map(n => [n.rule, n]));
      const replaced = new Set();

      for (const { cfg: original, obj, prev, first, delayed, crossing } of additions) {
        const cfg = this._watchers.get(original.key);
        if (!cfg || this._isMuted(cfg.entity)) continue;
        const lastChanged = entityLastChanged(obj);
        const eventTime = crossing || lastChanged;
        const ack = this._acked[cfg.key];
        if (first && isBand(cfg) && ack?.inBand) continue;
        if (eventTime && ack?.crossing === eventTime) continue;
        if ((first || lastChanged) && ackSuppresses(ack, obj.state, lastChanged)) continue;
        if (first && !ack && ackSuppresses(this._acked[cfg.entity], obj.state, lastChanged) &&
            this._config.entities.filter(e => e.entity === cfg.entity).length === 1) continue;

        const existing = active.get(cfg.key);
        if (existing) {
          if (eventTime && (existing.crossing || existing.lastChanged) === eventTime) continue;
          if (first && (!existing.lastChanged || !lastChanged || isBand(cfg))) continue;
        }

        const n = this._buildNotification(cfg, obj, obj.state, prev ?? "unknown");
        if (crossing) n.crossing = crossing;
        if (existing && this._config.group_repeated) {
          if (this._expandedId === existing.id) this._expandedId = n.id;
          n.count = (existing.count || 1) + 1;
          replaced.add(existing);
        }
        this._notifications.push(n);
        changed = true;
        buzz ||= !first || delayed;
      }

      if (replaced.size) this._notifications = this._notifications.filter(n => !replaced.has(n));
      if (changed || this._notifications.length > this._config.max_stored) {
        this._notifications = this._store.save(this._notifications.slice(-this._config.max_stored));
      }
      this._clearDismissals();
      const expired = Object.keys(this._muted).filter(entity => !this._isMuted(entity));
      if (expired.length) {
        for (const entity of expired) delete this._muted[entity];
        this._store.saveMuted(this._muted);
      }
      if (buzz) this._buzz();
    });
  }

  /* ----- Notification factory / store mutation ----- */

  _resolveExpiry(entCfg) {
    // Per-entity 0 or null means "inherit the global expiry" (matches the
    // editor's "0=global" label).
    const per = entCfg.expiry_minutes;
    return per != null && per > 0 ? per : this._config.expiry_minutes;
  }

  _buildNotification(entCfg, stateObj, currentState, prevState) {
    const friendlyName =
      entCfg.name || stateObj.attributes?.friendly_name || entCfg.entity;

    const message = entCfg.message
      ? interpolate(entCfg.message, {
          name: friendlyName,
          state: currentState,
          previous: prevState,
          entity: entCfg.entity,
        })
      : `${friendlyName}: ${currentState}`;

    return {
      id: uid(),
      rule: entCfg.key,
      lastChanged: entityLastChanged(stateObj),
      entity: entCfg.entity,
      severity: entCfg.severity,
      message,
      state: currentState,
      previous: prevState,
      timestamp: Date.now(),
      icon: entCfg.icon || stateObj.attributes?.icon || null,
      expiry_minutes: this._resolveExpiry(entCfg),
      count: 1,
    };
  }

  _buzz() {
    if (this._config.vibrate && navigator.vibrate) navigator.vibrate(100);
  }

  _isMuted(entity) {
    const until = this._muted[entity];
    return until != null && until > Date.now();
  }

  /* ----- Expiry ----- */

  _startExpiryTimer() {
    this._stopExpiryTimer();
    this._expiryTimer = setInterval(() => this._purgeExpired(), 30000);
  }

  _stopExpiryTimer() {
    clearInterval(this._expiryTimer);
    this._expiryTimer = null;
  }

  _expired(n) {
    return n.expiry_minutes > 0 && Date.now() - n.timestamp >= n.expiry_minutes * 60000;
  }

  _purgeExpired() {
    if (!this._store) return;
    const active = this._notifications.filter(n => !this._dismissed[n.id]);
    if (active.some(n => this._expired(n))) {
      this._withStore(() => this._markDismissed(this._notifications.filter(n => this._expired(n))));
    } else if (active.length && (this._config.show_timestamp || this._expandedId)) {
      this.requestUpdate();
    }
  }

  /* ----- Active notifications ----- */

  _activeNotifications() {
    let active = this._notifications.filter((n) => !this._dismissed[n.id]);

    switch (this._config?.sort_by) {
      case "oldest":
        active.sort((a, b) => a.timestamp - b.timestamp);
        break;
      case "severity":
        active.sort(
          (a, b) =>
            SEVERITY_ORDER.indexOf(a.severity) -
            SEVERITY_ORDER.indexOf(b.severity)
        );
        break;
      default:
        active.sort((a, b) => b.timestamp - a.timestamp);
    }
    return active;
  }

  /* ----- Actions ----- */

  _dismiss(id) {
    this._withStore(() => this._markDismissed(this._notifications.filter(n => n.id === id)));
  }

  _dismissAll() {
    this._withStore(() => this._markDismissed(this._notifications));
    this._expanded = false;
    this._expandedId = null;
  }

  _markDismissed(rows) {
    if (this._legacyDismissals) this._migrateRows();
    if (!this._acknowledge(rows)) return;
    // Erase the message and previous state, keeping only the acknowledgement.
    const remaining = this._notifications.filter(n => !this._dismissed[n.id]);
    this._notifications = this._store.save(remaining);
    this._store.saveAcked(this._acked);
    this._clearDismissals();
  }

  _clearDismissals() {
    if (this._legacyDismissals) this._store.saveDismissed({});
    this._legacyDismissals = false;
    this._dismissed = {};
  }

  _acknowledge(rows) {
    // Import old dismissals before deleting their rows. An entity-wide
    // acknowledgement cannot identify which of several rules was dismissed.
    if (this._legacyDismissals) {
      const legacy = this._notifications.filter(n => this._dismissed[n.id]);
      rows = new Set([...legacy, ...rows]);
    }
    let changed = false;
    for (const n of rows) {
      const legacy = this._dismissed[n.id];
      this._dismissed[n.id] = true;
      if (this._expandedId === n.id) this._expandedId = null;
      changed = true;
      // Never acknowledge a later reading or a pending timer for a new cycle.
      if (!n.rule || (this._acked[n.rule]?.lastChanged || 0) > (n.lastChanged || 0)) continue;
      const cfg = this._watchers.get(n.rule);
      const current = this.hass?.states[n.entity]?.state;
      this._acked[n.rule] = {
        state: n.state,
        lastChanged: n.lastChanged || 0,
        crossing: n.crossing,
        inBand: isBand(cfg) && isInTriggeredState(cfg, current) &&
          (Boolean(legacy) || !this._pendingForTimers.has(n.rule)),
      };
    }
    return changed;
  }

  _muteEntity(entity, minutes = 60) {
    this._withStore(() => {
      this._muted[entity] = Date.now() + minutes * 60000;
      this._store.saveMuted(this._muted);
    });
  }

  _unmuteEntity(entity) {
    this._withStore(() => {
      delete this._muted[entity];
      this._store.saveMuted(this._muted);
    });
  }

  _toggleExpand() {
    this._expanded = !this._expanded;
  }

  _toggleDetail(id) {
    this._expandedId = this._expandedId === id ? null : id;
  }

  /* ----- Swipe handling ----- */

  /**
   * Toggle detail via mouse/keyboard (desktop parity for long-press).
   * The synthetic click that follows a touch swipe/long-press is suppressed
   * via _ignoreNextClick.
   */
  _onRowActivate(id, event) {
    if (this._ignoreNextClick === id && event.detail !== 0) {
      this._ignoreNextClick = false;
      return;
    }
    this._toggleDetail(id);
  }

  _cancelTouch() {
    clearTimeout(this._longPressTimer);
    const row = this._swipeState.row;
    if (row) {
      row.style.transform = "";
      row.style.opacity = "";
    }
    this._swipeState = {};
    this._longPressFired = false;
    this._ignoreNextClick = false;
  }

  _suppressNextClick(id) {
    this._ignoreNextClick = id;
    // Safety net: if no synthetic click arrives, clear the flag so a later
    // genuine click isn't swallowed.
    clearTimeout(this._clickTimer);
    this._clickTimer = setTimeout(() => {
      this._ignoreNextClick = false;
    }, 400);
  }

  _cancelAnimations() {
    for (const [row, timer] of this._animations) {
      clearTimeout(timer);
      row.style.transform = row.style.opacity = row.style.transition = "";
    }
    this._animations.clear();
  }

  _finishSwipe(row, id) {
    row.style.transition = "transform 0.2s ease, opacity 0.2s ease";
    this._animations.set(row, setTimeout(() => {
      this._animations.delete(row);
      row.style.transition = "";
      if (id) this._dismiss(id);
    }, 200));
  }

  _onTouchStart(e, id) {
    this._cancelTouch();
    if (this._animations.has(e.currentTarget)) return;
    if (e.touches.length !== 1 || e.target.closest(".notif-dismiss, .detail-btn")) return;
    const touch = e.touches[0];
    this._swipeState = {
      id,
      row: e.currentTarget,
      startX: touch.clientX,
      startY: touch.clientY,
      currentX: 0,
      swiping: false,
    };
    this._longPressFired = false;

    this._longPressTimer = setTimeout(() => {
      this._longPressFired = true;
      this._toggleDetail(id);
      this._swipeState = {};
    }, LONG_PRESS_MS);
  }

  _onTouchMove(e, id) {
    if (!this._swipeState.id || this._swipeState.id !== id) return;
    if (e.touches.length !== 1) return this._cancelTouch();
    const touch = e.touches[0];
    const dx = touch.clientX - this._swipeState.startX;
    const dy = touch.clientY - this._swipeState.startY;

    // Any real finger movement cancels the long-press (including vertical
    // scroll, which previously popped the detail view open).
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
      clearTimeout(this._longPressTimer);
    }
    if (!this._swipeState.swiping && Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
      return this._cancelTouch();
    }
    // Only treat predominantly-horizontal movement as a swipe.
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      this._swipeState.swiping = true;
    }

    if (this._swipeState.swiping) {
      if (e.cancelable) e.preventDefault();
      this._swipeState.currentX = dx;
      const el = this._swipeState.row;
      if (el) {
        const opacity = Math.max(0, 1 - Math.abs(dx) / 200);
        el.style.transform = `translateX(${dx}px)`;
        el.style.opacity = opacity;
      }
    }
  }

  _onTouchEnd(e, id) {
    clearTimeout(this._longPressTimer);
    if (this._longPressFired) this._suppressNextClick(id);
    if (!this._swipeState.id || this._swipeState.id !== id) return;

    const swiped = this._swipeState.swiping;
    const el = this._swipeState.row;

    if (Math.abs(this._swipeState.currentX) > SWIPE_THRESHOLD) {
      this._suppressNextClick(id);
      if (el) {
        const dir = this._swipeState.currentX > 0 ? 1 : -1;
        el.style.transform = `translateX(${dir * 400}px)`;
        el.style.opacity = "0";
        this._finishSwipe(el, id);
      } else {
        this._dismiss(id);
      }
    } else if (el) {
      if (swiped) this._suppressNextClick(id);
      el.style.transform = "";
      el.style.opacity = "";
      if (swiped) this._finishSwipe(el);
    }

    this._swipeState = {};
  }

  /* ----- Visibility ----- */

  _setHidden(hidden) {
    // The dashboard owns its wrapper and may reuse it for a different card.
    this.toggleAttribute("data-empty", hidden);
  }

  /* ----- Render ----- */

  render() {
    if (!this._config) return html``;

    const active = this._activeNotifications();

    // Hide entire card when no active notifications
    if (active.length === 0 && this._config.hide_when_empty) {
      this._setHidden(true);
      return html``;
    }
    this._setHidden(false);

    const visible = this._expanded
      ? active
      : active.slice(0, this._config.visible_count);
    const hasMore = active.length > this._config.visible_count;
    const remaining = active.length - this._config.visible_count;

    return html`
      <ha-card>
        ${this._config.show_header
          ? html`
              <div class="card-header">
                <div class="header-left">
                  <span class="title">${this._config.title}</span>
                  ${this._config.show_badge && active.length > 0
                    ? html`<span class="badge">${active.length}</span>`
                    : nothing}
                </div>
                <div class="header-right">
                  ${this._config.show_clear_all && active.length > 0
                    ? html`
                        <button type="button"
                          class="clear-all"
                          @click=${this._dismissAll}
                          title="Clear all"
                        >
                          Clear all
                        </button>
                      `
                    : nothing}
                </div>
              </div>
            `
          : nothing}

        <div class="card-content" aria-live="polite" aria-relevant="additions">
          ${active.length === 0 && this._config.show_empty
            ? html`
                <div class="empty">
                  <ha-icon icon="mdi:bell-check-outline"></ha-icon>
                  <span>${this._config.empty_text}</span>
                </div>
              `
            : nothing}
          ${repeat(
            visible,
            (n) => n.id,
            (n) => this._renderNotification(n)
          )}
          ${hasMore && !this._expanded
            ? html`
                <button type="button" class="show-more" @click=${this._toggleExpand}>
                  Show ${remaining} more
                </button>
              `
            : nothing}
          ${this._expanded && hasMore
            ? html`
                <button type="button" class="show-more" @click=${this._toggleExpand}>
                  Show less
                </button>
              `
            : nothing}
        </div>
      </ha-card>
    `;
  }

  _renderNotification(n) {
    const isExpanded = this._expandedId === n.id;
    const icon = n.icon || severityIcon(n.severity);
    const color = severityCSSVar(n.severity);
    const stateObj = this.hass?.states[n.entity];

    return html`
      <div
        class="notification severity-${n.severity}${isExpanded
          ? " expanded"
          : ""}"
        data-id="${n.id}"
        @touchstart=${(e) => this._onTouchStart(e, n.id)}
        @touchmove=${(e) => this._onTouchMove(e, n.id)}
        @touchcancel=${this._cancelTouch}
        @touchend=${(e) => this._onTouchEnd(e, n.id)}
      >
        <div class="notif-row">
          <button
            class="notif-main"
            type="button"
            aria-expanded=${isExpanded ? "true" : "false"}
            @click=${e => this._onRowActivate(n.id, e)}
          >
            <div class="notif-icon" style="color: ${color}">
              <ha-icon icon="${icon}"></ha-icon>
            </div>
            <div class="notif-body">
              <div class="notif-message">${n.message}</div>
              <div class="notif-meta">
                ${this._config.show_timestamp
                  ? html`<span class="notif-time"
                      >${friendlyTimestamp(n.timestamp)}</span
                    >`
                  : nothing}
                ${n.count > 1
                  ? html`<span class="notif-count">×${n.count}</span>`
                  : nothing}
              </div>
            </div>
          </button>
          <button type="button"
            class="notif-dismiss"
            aria-label=${"Dismiss " + n.message}
            @click=${(e) => {
              e.stopPropagation();
              this._dismiss(n.id);
            }}
            title="Dismiss"
          >
            <ha-icon icon="mdi:close"></ha-icon>
          </button>
        </div>

        ${isExpanded
          ? html`
              <div class="notif-detail">
                <div class="detail-row">
                  <span class="detail-label">Entity</span>
                  <span class="detail-value">${n.entity}</span>
                </div>
                <div class="detail-row">
                  <span class="detail-label">State</span>
                  <span class="detail-value">${n.state}</span>
                </div>
                <div class="detail-row">
                  <span class="detail-label">Previous</span>
                  <span class="detail-value">${n.previous}</span>
                </div>
                ${stateObj
                  ? html`
                      <div class="detail-row">
                        <span class="detail-label">Current live</span>
                        <span class="detail-value">${stateObj.state}</span>
                      </div>
                    `
                  : nothing}
                <div class="detail-row">
                  <span class="detail-label">Triggered</span>
                  <span class="detail-value"
                    >${new Date(n.timestamp).toLocaleString()}</span
                  >
                </div>
                <div class="detail-actions">
                  ${this._isMuted(n.entity)
                    ? html`
                        <span class="detail-muted"
                          >Muted until
                          ${new Date(
                            this._muted[n.entity]
                          ).toLocaleTimeString()}</span
                        >
                        <button type="button"
                          class="detail-btn"
                          @click=${(e) => {
                            e.stopPropagation();
                            this._unmuteEntity(n.entity);
                          }}
                        >
                          Unmute
                        </button>
                      `
                    : html`
                        <button type="button"
                          class="detail-btn"
                          @click=${(e) => {
                            e.stopPropagation();
                            this._muteEntity(n.entity, 60);
                          }}
                        >
                          Mute 1h
                        </button>
                        <button type="button"
                          class="detail-btn"
                          @click=${(e) => {
                            e.stopPropagation();
                            this._muteEntity(n.entity, 1440);
                          }}
                        >
                          Mute 24h
                        </button>
                      `}
                </div>
              </div>
            `
          : nothing}
      </div>
    `;
  }

  /* ----- Styles ----- */

  static get styles() {
    return css`
      :host {
        display: block;
      }

      :host([data-empty]) { display: none !important; }

      ha-card {
        background: var(--ha-card-background, var(--card-background-color));
        border-radius: var(--ha-card-border-radius, 12px);
        overflow: hidden;
      }

      .card-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 16px 8px 16px;
      }

      .header-left {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .title {
        font-size: 16px;
        font-weight: 500;
        color: var(--primary-text-color);
      }

      .badge {
        background: var(--primary-color, #03a9f4);
        color: #fff;
        font-size: 11px;
        font-weight: 600;
        min-width: 20px;
        height: 20px;
        border-radius: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0 6px;
      }

      .header-right {
        display: flex;
        align-items: center;
      }

      .clear-all {
        background: none;
        border: none;
        color: var(--primary-color, #03a9f4);
        font-size: 13px;
        cursor: pointer;
        padding: 4px 8px;
        border-radius: 6px;
        transition: background 0.15s;
      }

      .clear-all:hover {
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.1);
      }

      .card-content {
        padding: 0 16px 16px 16px;
      }

      .empty {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 24px 0;
        color: var(--secondary-text-color);
        font-size: 14px;
      }

      .empty ha-icon {
        --mdc-icon-size: 20px;
        color: var(--secondary-text-color);
      }

      /* --- Notification row --- */

      .notification {
        position: relative;
        border-bottom: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
        padding: 12px 0;
        touch-action: pan-y;
        user-select: none;
      }

      .notification:last-child {
        border-bottom: none;
      }

      .notif-row {
        display: flex;
        align-items: flex-start;
      }

      .notif-main {
        flex: 1;
        min-width: 0;
        background: none;
        border: 0;
        padding: 0;
        font: inherit;
        text-align: start;
        display: flex;
        align-items: flex-start;
        gap: 12px;
        cursor: pointer;
        outline: none;
      }

      .notif-main:focus-visible {
        outline: 2px solid var(--primary-color, #03a9f4);
        outline-offset: 2px;
        border-radius: 4px;
      }

      .notif-icon {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        background: rgba(0, 0, 0, 0.05);
      }

      .notif-icon ha-icon {
        --mdc-icon-size: 20px;
      }

      /* Severity backgrounds */
      .severity-critical .notif-icon {
        background: rgba(var(--rgb-red, 219, 68, 55), 0.12);
      }
      .severity-error .notif-icon {
        background: rgba(var(--rgb-red, 219, 68, 55), 0.12);
      }
      .severity-warning .notif-icon {
        background: rgba(var(--rgb-orange, 255, 167, 38), 0.12);
      }
      .severity-success .notif-icon {
        background: rgba(var(--rgb-green, 67, 160, 71), 0.12);
      }
      .severity-info .notif-icon {
        background: rgba(var(--rgb-blue, 3, 155, 229), 0.12);
      }

      /* Critical pulsing border */
      .severity-critical {
        border-left: 3px solid var(--error-color, #db4437);
        padding-left: 8px;
        animation: pulse-critical 2s ease-in-out infinite;
      }

      @keyframes pulse-critical {
        0%,
        100% {
          border-left-color: var(--error-color, #db4437);
        }
        50% {
          border-left-color: transparent;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .severity-critical { animation: none; }
      }

      .notif-body {
        flex: 1;
        min-width: 0;
      }

      .notif-message {
        font-size: 14px;
        color: var(--primary-text-color);
        line-height: 1.4;
        word-break: break-word;
      }

      .notif-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 2px;
      }

      .notif-time {
        font-size: 12px;
        color: var(--secondary-text-color);
      }

      .notif-count {
        font-size: 11px;
        font-weight: 600;
        color: var(--secondary-text-color);
        background: rgba(0, 0, 0, 0.06);
        padding: 1px 6px;
        border-radius: 8px;
      }

      .notif-dismiss {
        flex-shrink: 0;
        background: none;
        border: none;
        color: var(--secondary-text-color);
        cursor: pointer;
        padding: 4px;
        border-radius: 50%;
        opacity: 0;
        transition: opacity 0.15s, background 0.15s;
        --mdc-icon-size: 18px;
      }

      .notification:focus-within .notif-dismiss,
      .notification:hover .notif-dismiss {
        opacity: 1;
      }

      /* Always visible on touch */
      @media (hover: none) {
        .notif-dismiss {
          opacity: 0.6;
        }
      }

      .notif-dismiss:hover {
        background: rgba(0, 0, 0, 0.08);
      }

      /* --- Detail expand --- */

      .notif-detail {
        margin-top: 8px;
        padding: 8px 0 0 48px;
        border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.08));
      }

      .detail-row {
        display: flex;
        justify-content: space-between;
        padding: 3px 0;
        font-size: 12px;
      }

      .detail-label {
        color: var(--secondary-text-color);
        flex-shrink: 0;
        margin-right: 12px;
      }

      .detail-value {
        color: var(--primary-text-color);
        text-align: right;
        word-break: break-all;
      }

      .detail-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 8px;
        padding-bottom: 4px;
      }

      .detail-muted {
        font-size: 12px;
        color: var(--secondary-text-color);
        margin-right: auto;
      }

      .detail-btn {
        background: none;
        border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
        color: var(--primary-text-color);
        font-size: 12px;
        padding: 4px 12px;
        border-radius: 6px;
        cursor: pointer;
        transition: background 0.15s;
      }

      .detail-btn:hover {
        background: rgba(0, 0, 0, 0.05);
      }

      /* --- Show more --- */

      .show-more {
        display: block;
        width: 100%;
        background: none;
        border: none;
        color: var(--primary-color, #03a9f4);
        font-size: 13px;
        padding: 10px 0 2px 0;
        cursor: pointer;
        text-align: center;
      }

      .show-more:hover {
        text-decoration: underline;
      }
    `;
  }
}

/* ------------------------------------------------------------------ */
/*  Visual Editor                                                      */
/* ------------------------------------------------------------------ */

class HaNotificationCardEditor extends LitElement {
  static get properties() {
    return {
      _config: { type: Object, state: true },
    };
  }

  setConfig(config) {
    this._config = { ...config };
  }

  _dispatch() {
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: this._config },
        bubbles: true,
        composed: true,
      })
    );
  }

  _commitNumber(input, field, index) {
    const config = index == null ? this._config : this._config.entities[index];
    const defaults = { max_stored: 100, visible_count: 4, expiry_minutes: 0 };
    if (!input.validity.valid || (index == null && !input.value)) {
      input.value = config[field] ?? (index == null ? defaults[field] : "");
      return;
    }
    const value = input.value === "" ? null : input.valueAsNumber;
    if (index == null) this._updateField(field, value);
    else this._updateEntity(index, field, value);
  }

  _updateField(field, value) {
    this._config = { ...this._config, [field]: value };
    this._dispatch();
  }

  _updateEntity(index, field, value) {
    const entities = [...(this._config.entities || [])];
    entities[index] = { ...entities[index], [field]: value };
    this._config = { ...this._config, entities };
    this._dispatch();
  }

  _addEntity() {
    const entities = [
      ...(this._config.entities || []),
      {
        entity: "",
        trigger: "any",
        severity: "info",
        message: "{name} changed to {state}",
      },
    ];
    this._config = { ...this._config, entities };
    this._dispatch();
  }

  _removeEntity(index) {
    const entities = [...(this._config.entities || [])];
    entities.splice(index, 1);
    this._config = { ...this._config, entities };
    this._dispatch();
  }

  render() {
    if (!this._config) return html``;

    return html`
      <div class="editor">
        <div class="field">
          <label>Title</label>
          <input aria-label="Title"
            type="text"
            .value=${this._config.title || ""}
            @input=${(e) => this._updateField("title", e.target.value)}
          />
        </div>

        <div class="field">
          <label>Card ID (for storage isolation)</label>
          <input aria-label="Card ID (for storage isolation)"
            type="text"
            .value=${this._config.card_id || "default"}
            @change=${(e) => {
              const id = e.target.value.trim() || "default";
              e.target.value = id;
              this._updateField("card_id", id);
            }}
          />
        </div>

        <div class="row">
          <div class="field half">
            <label>Visible count</label>
            <input aria-label="Visible count"
              type="number"
              min="1"
              max="50"
              .value=${this._config.visible_count ?? 4}
              @change=${e => this._commitNumber(e.target, "visible_count")}
            />
          </div>
          <div class="field half">
            <label>Auto-expiry (min, 0=off)</label>
            <input aria-label="Auto-expiry (min, 0=off)"
              type="number"
              min="0"
              .value=${this._config.expiry_minutes ?? 0}
              @change=${e => this._commitNumber(e.target, "expiry_minutes")}
            />
          </div>
        </div>

        <div class="row">
          <div class="field half">
            <label>Sort by</label>
            <select aria-label="Sort by"
              @change=${(e) => this._updateField("sort_by", e.target.value)}
            >
              ${[
                ["newest", "Newest first"],
                ["oldest", "Oldest first"],
                ["severity", "Severity"],
              ].map(
                ([v, label]) => html`<option
                  value="${v}"
                  .selected=${(this._config.sort_by || "newest") === v}
                >
                  ${label}
                </option>`
              )}
            </select>
          </div>
          <div class="field half">
            <label>Max stored</label>
            <input aria-label="Max stored"
              type="number"
              min="10"
              max="500"
              .value=${this._config.max_stored ?? 100}
              @change=${e => this._commitNumber(e.target, "max_stored")}
            />
          </div>
        </div>

        <div class="toggles">
          ${[
            ["hide_when_empty", "Hide card when empty", false],
            ["show_header", "Show header", true],
            ["show_badge", "Show badge", true],
            ["show_clear_all", "Show clear all", true],
            ["show_timestamp", "Show timestamps", true],
            ["show_empty", "Show empty state", true],
            ["group_repeated", "Group repeated", true],
            ["keep_on_change", "Keep alerts after recovery", true],
            ["vibrate", "Vibrate on new", false],
          ].map(
            ([field, label, defaultVal]) => html`
              <label class="toggle">
                <input
                  type="checkbox"
                  .checked=${this._config[field] ?? defaultVal}
                  @change=${(e) => this._updateField(field, e.target.checked)}
                />
                ${label}
              </label>
            `
          )}
        </div>

        <div class="field">
          <label>Empty message</label>
          <input aria-label="Empty message" type="text" .value=${this._config.empty_text ?? ""}
            placeholder="No notifications"
            @input=${e => this._updateField("empty_text", e.target.value)} />
        </div>

        <div class="section-title">Entities</div>

        ${(this._config.entities || []).map(
          (ent, i) => html`
            <div class="entity-card">
              <div class="entity-header">
                <span class="entity-num">#${i + 1}</span>
                <label class="toggle entity-enabled">
                  <input
                    type="checkbox"
                    .checked=${ent.enabled ?? true}
                    @change=${(e) =>
                      this._updateEntity(i, "enabled", e.target.checked)}
                  />
                  Enabled
                </label>
                <button type="button"
                  aria-label=${"Remove watcher " + (i + 1)}
                  class="remove-btn"
                  @click=${() => this._removeEntity(i)}
                >
                  ✕
                </button>
              </div>

              <div class="field">
                <label>Entity</label>
                <input aria-label="Entity"
                  type="text"
                  .value=${ent.entity || ""}
                  @input=${(e) =>
                    this._updateEntity(i, "entity", e.target.value)}
                  placeholder="sensor.temperature"
                />
              </div>

              <div class="row">
                <div class="field half">
                  <label>Trigger</label>
                  <select aria-label="Trigger"
                    @change=${(e) =>
                      this._updateEntity(i, "trigger", e.target.value)}
                  >
                    ${TRIGGER_TYPES.map(
                      (t) =>
                        html`<option
                          value="${t.value}"
                          .selected=${(ent.trigger || "any") === t.value}
                        >
                          ${t.label}
                        </option>`
                    )}
                  </select>
                </div>
                <div class="field half">
                  <label>Severity</label>
                  <select aria-label="Severity"
                    @change=${(e) =>
                      this._updateEntity(i, "severity", e.target.value)}
                  >
                    ${SEVERITY_LEVELS.map(
                      (s) =>
                        html`<option
                          value="${s.value}"
                          .selected=${(ent.severity || "info") === s.value}
                        >
                          ${s.label}
                        </option>`
                    )}
                  </select>
                </div>
              </div>

              ${ent.trigger === "state"
                ? html`
                    <div class="field">
                      <label>Target state</label>
                      <input aria-label="Target state"
                        type="text"
                        .value=${ent.state ?? ""}
                        @input=${(e) =>
                          this._updateEntity(i, "state", e.target.value)}
                      />
                    </div>
                  `
                : nothing}
              ${ent.trigger === "above" || ent.trigger === "below"
                ? html`
                    <div class="field">
                      <label>Threshold</label>
                      <input aria-label="Threshold"
                        type="number"
                        step="any"
                        .value=${ent.threshold ?? ""}
                        @change=${e => this._commitNumber(e.target, "threshold", i)}
                      />
                    </div>
                  `
                : nothing}

              <div class="field">
                <label
                  >Message template
                  <small>({name} {state} {previous} {entity})</small></label
                >
                <input
                  type="text"
                  aria-label="Message template"
                  .value=${ent.message || ""}
                  @input=${(e) =>
                    this._updateEntity(i, "message", e.target.value)}
                  placeholder="{name} changed to {state}"
                />
              </div>

              ${ent.trigger && ent.trigger !== "any"
                ? html`
                    <div class="field">
                      <label>When the condition ends</label>
                      <select aria-label="When the condition ends"
                        @change=${e => this._updateEntity(i, "keep_on_change",
                          e.target.value === "inherit" ? null : e.target.value === "keep")}>
                        <option value="inherit" .selected=${ent.keep_on_change == null}>Use card setting</option>
                        <option value="keep" .selected=${ent.keep_on_change === true}>Keep alert</option>
                        <option value="clear" .selected=${ent.keep_on_change === false}>Clear alert</option>
                      </select>
                    </div>
                    <div class="field">
                      <label
                        >For duration
                        <small
                          >(e.g. "10m", "1h", "00:10:00" — blank =
                          instant)</small
                        ></label
                      >
                      <input
                        type="text"
                        aria-label="For duration"
                        .value=${ent.for || ""}
                        @input=${(e) =>
                          this._updateEntity(
                            i,
                            "for",
                            e.target.value || null
                          )}
                        placeholder="10m"
                      />
                    </div>
                  `
                : nothing}

              <div class="row">
                <div class="field half">
                  <label>Icon (optional)</label>
                  <input aria-label="Icon (optional)"
                    type="text"
                    .value=${ent.icon || ""}
                    @input=${(e) =>
                      this._updateEntity(i, "icon", e.target.value)}
                    placeholder="mdi:thermometer"
                  />
                </div>
                <div class="field half">
                  <label>Expiry min (0=global)</label>
                  <input aria-label="Expiry min (0=global)"
                    type="number"
                    min="0"
                    .value=${ent.expiry_minutes ?? ""}
                    @change=${e => this._commitNumber(e.target, "expiry_minutes", i)}
                  />
                </div>
              </div>

              <div class="field">
                <label>Custom name (optional)</label>
                <input aria-label="Custom name (optional)"
                  type="text"
                  .value=${ent.name || ""}
                  @input=${(e) =>
                    this._updateEntity(i, "name", e.target.value)}
                  placeholder="Override friendly name"
                />
              </div>
            </div>
          `
        )}

        <button type="button" class="add-btn" @click=${this._addEntity}>
          + Add entity
        </button>
      </div>
    `;
  }

  static get styles() {
    return css`
      .editor {
        padding: 16px;
      }

      .field {
        margin-bottom: 12px;
      }

      .field label {
        display: block;
        font-size: 12px;
        font-weight: 500;
        color: var(--secondary-text-color);
        margin-bottom: 4px;
      }

      .field label small {
        font-weight: 400;
        opacity: 0.7;
      }

      .field input,
      .field select {
        width: 100%;
        padding: 8px;
        border: 1px solid var(--divider-color, #ccc);
        border-radius: 6px;
        font-size: 14px;
        background: var(--ha-card-background, #fff);
        color: var(--primary-text-color);
        box-sizing: border-box;
      }

      .row {
        display: flex;
        gap: 12px;
      }

      .half {
        flex: 1;
      }

      .toggles {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        margin-bottom: 16px;
      }

      .toggle {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 13px;
        color: var(--primary-text-color);
        cursor: pointer;
      }

      .section-title {
        font-size: 14px;
        font-weight: 600;
        color: var(--primary-text-color);
        margin: 16px 0 12px 0;
        padding-bottom: 4px;
        border-bottom: 1px solid var(--divider-color, #eee);
      }

      .entity-card {
        border: 1px solid var(--divider-color, #ddd);
        border-radius: 8px;
        padding: 12px;
        margin-bottom: 12px;
        background: rgba(0, 0, 0, 0.02);
      }

      .entity-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
      }

      .entity-enabled {
        margin-left: auto;
        font-size: 12px;
      }

      .entity-num {
        font-size: 12px;
        font-weight: 600;
        color: var(--secondary-text-color);
      }

      .remove-btn {
        background: none;
        border: none;
        color: var(--error-color, #db4437);
        font-size: 16px;
        cursor: pointer;
        padding: 2px 6px;
        border-radius: 4px;
      }

      .remove-btn:hover {
        background: rgba(var(--rgb-red, 219, 68, 55), 0.1);
      }

      .add-btn {
        display: block;
        width: 100%;
        padding: 10px;
        border: 2px dashed var(--divider-color, #ccc);
        border-radius: 8px;
        background: none;
        color: var(--primary-color, #03a9f4);
        font-size: 14px;
        cursor: pointer;
        transition: background 0.15s;
      }

      .add-btn:hover {
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.05);
      }
    `;
  }
}

/* ------------------------------------------------------------------ */
/*  Registration                                                       */
/* ------------------------------------------------------------------ */

customElements.define("notification-card", HaNotificationCard);
customElements.define("notification-card-editor", HaNotificationCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "notification-card",
  name: "Notification Card",
  description:
    "Entity-driven notification center with swipe dismiss, severity levels, auto-expiry, and grouped alerts.",
  preview: true,
  documentationURL:
    "https://github.com/robmarkoski/ha-notification-card",
});

console.info(
  `%c NOTIFICATION-CARD %c v${CARD_VERSION} `,
  "color: white; background: #03a9f4; font-weight: bold; padding: 2px 6px; border-radius: 4px 0 0 4px;",
  "color: #03a9f4; background: white; font-weight: bold; padding: 2px 6px; border-radius: 0 4px 4px 0; border: 1px solid #03a9f4;"
);
