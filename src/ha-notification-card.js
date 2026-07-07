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
 *  - Sound/vibration option on new notifications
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
} from "./helpers.js";
import { NotificationStore } from "./store.js";

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const CARD_VERSION = "2.2.0";
const DEFAULT_VISIBLE = 4;
const DEFAULT_EXPIRY_MINUTES = 0; // 0 = no auto-expiry
const SWIPE_THRESHOLD = 80; // px
const LONG_PRESS_MS = 500;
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
      _previousStates: { type: Object, state: true },
      _dismissed: { type: Object, state: true },
      _muted: { type: Object, state: true },
    };
  }

  constructor() {
    super();
    this._notifications = [];
    this._expanded = false;
    this._expandedId = null;
    this._previousStates = {};
    this._dismissed = {};
    this._muted = {};
    this._acked = {}; // entity -> last dismissed state (suppresses re-notify on reload)
    this._swipeState = {}; // plain field: gesture is applied via direct style writes, not templates
    this._ignoreNextClick = false;
    this._store = null;
    this._expiryTimer = null;
    this._longPressTimer = null;
    this._longPressFired = false;
    this._initialized = false;
    this._pendingForTimers = {}; // timerKey -> { timerId, entCfg, state }
  }

  /* ----- Config ----- */

  setConfig(config) {
    if (!config.entities || !Array.isArray(config.entities)) {
      throw new Error("You need to define entities");
    }
    // Reconfiguring: drop any pending "for:" timers bound to the old config so
    // they can't fire notifications under stale rules.
    this._clearAllForTimers();
    this._config = {
      title: config.title || "Notifications",
      card_id: config.card_id || "default",
      visible_count: config.visible_count ?? DEFAULT_VISIBLE,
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
      max_stored: config.max_stored ?? 100,
      entities: config.entities.map((e) => {
        let threshold = e.threshold != null ? Number(e.threshold) : null;
        if (threshold != null && isNaN(threshold)) {
          console.warn(
            `notification-card: entity "${e.entity}" has a non-numeric threshold "${e.threshold}" — above/below triggers will never fire.`
          );
          threshold = null;
        }
        return {
          entity: e.entity,
          name: e.name || null,
          trigger: e.trigger || "any",
          state: e.state || null,
          threshold,
          severity: e.severity || "info",
          message: e.message || null,
          icon: e.icon || null,
          expiry_minutes: e.expiry_minutes ?? null,
          for: e.for || null,
          _forMs: parseDuration(e.for),
          enabled: e.enabled ?? true,
        };
      }),
    };
    // Rebuild the store; if the card_id changed we must swap the sync channel.
    if (this._store) this._store.disconnect();
    this._store = new NotificationStore(this._config.card_id);
    if (this.isConnected) {
      this._store.connect(() => this._reloadFromStore());
    }
    this._notifications = this._store.load();
    this._dismissed = this._store.loadDismissed();
    this._muted = this._store.loadMuted();
    this._acked = this._store.loadAcked();
    this._pruneDismissed();
  }

  getCardSize() {
    const active = this._activeNotifications().length;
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
    this._startExpiryTimer();
    this._store?.connect(() => this._reloadFromStore());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._stopExpiryTimer();
    this._clearAllForTimers();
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
    this._muted = this._store.loadMuted();
    this._acked = this._store.loadAcked();
    this.requestUpdate();
  }

  _clearAllForTimers() {
    for (const key of Object.keys(this._pendingForTimers)) {
      clearTimeout(this._pendingForTimers[key].timerId);
    }
    this._pendingForTimers = {};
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
    for (const entCfg of this._config.entities) {
      if (oldHass.states[entCfg.entity] !== this.hass.states[entCfg.entity]) {
        return true;
      }
    }
    return false;
  }

  updated(changedProps) {
    if (changedProps.has("hass") && this.hass && this._config) {
      this._evaluateEntities();
    }
  }

  /** HA sections layout sizing (avoids the fragile parent-poking path). */
  getGridOptions() {
    return { columns: 12, min_columns: 6, min_rows: 1 };
  }

  /* ----- Entity evaluation ----- */

  _evaluateEntities() {
    if (!this.hass || !this._config) return;

    for (const entCfg of this._config.entities) {
      if (!entCfg.enabled) continue;

      const stateObj = this.hass.states[entCfg.entity];
      if (!stateObj) continue;

      const currentState = stateObj.state;
      const prevState = this._previousStates[entCfg.entity];
      // Always record the latest state — even while muted — so unmuting does
      // not diff against a stale pre-mute value.
      this._previousStates[entCfg.entity] = currentState;

      // Respect mute (auto-clear expired mutes)
      if (this._muted[entCfg.entity]) {
        if (this._muted[entCfg.entity] > Date.now()) continue;
        delete this._muted[entCfg.entity];
        this._store.saveMuted(this._muted);
      }

      // Skip first evaluation (no previous state to compare)
      if (!this._initialized) continue;
      if (prevState === undefined) continue;
      if (prevState === currentState) continue;

      const forMs = entCfg._forMs || 0;
      const timerKey = entCfg.entity + "|" + (entCfg.trigger || "any");

      // --- "for:" duration handling ---
      if (forMs > 0) {
        // The timer must count continuously while the entity stays in the
        // triggered condition; only cancel when it actually leaves. Using the
        // edge-triggered check here would cancel on any in-band fluctuation.
        if (!this._isInTriggeredState(entCfg, currentState)) {
          if (this._pendingForTimers[timerKey]) {
            clearTimeout(this._pendingForTimers[timerKey].timerId);
            delete this._pendingForTimers[timerKey];
          }
          continue;
        }
        // In the triggered state — arm a timer on the entering edge only.
        if (!this._pendingForTimers[timerKey]) {
          this._pendingForTimers[timerKey] = {
            timerId: setTimeout(() => {
              this._fireForNotification(entCfg, timerKey);
            }, forMs),
            entCfg,
            state: currentState,
            prevState,
            startedAt: Date.now(),
          };
        }
        continue;
      }

      // No "for:" — edge-triggered immediate notification.
      if (!this._checkTrigger(entCfg, currentState, prevState)) continue;

      this._addNotification(
        this._buildNotification(entCfg, stateObj, currentState, prevState)
      );
    }

    if (!this._initialized) {
      this._initialized = true;
      this._checkInitialStates();
    }
  }

  _checkInitialStates() {
    if (!this.hass || !this._config) return;

    for (const entCfg of this._config.entities) {
      if (!entCfg.enabled) continue;

      // Muted entities must not resurface on reload.
      if (this._isMuted(entCfg.entity)) continue;

      const stateObj = this.hass.states[entCfg.entity];
      if (!stateObj) continue;

      const currentState = stateObj.state;
      if (!this._isInTriggeredState(entCfg, currentState)) continue;

      const lastChanged = entityLastChanged(stateObj);

      // Already acknowledged this exact state *and* it hasn't changed since —
      // don't re-notify on reload. A later off->on cycle advances last_changed
      // and so is treated as a fresh event.
      if (ackSuppresses(this._acked[entCfg.entity], currentState, lastChanged))
        continue;

      // "for:" duration check on initial load — use HA's last_changed
      const forMs = entCfg._forMs || 0;
      if (forMs > 0) {
        const elapsed = Date.now() - lastChanged;

        if (elapsed < forMs) {
          // Not long enough yet — start a timer for the remainder
          const timerKey = entCfg.entity + "|" + (entCfg.trigger || "any");
          const remaining = forMs - elapsed;
          if (!this._pendingForTimers[timerKey]) {
            this._pendingForTimers[timerKey] = {
              timerId: setTimeout(() => {
                this._fireForNotification(entCfg, timerKey);
              }, remaining),
              entCfg,
              state: currentState,
              prevState: "unknown",
              startedAt: Date.now(),
            };
          }
          continue;
        }
        // Else: already been in state long enough — fall through and notify
      }

      // Skip if this entity already has an active (undismissed) notification.
      const activeForEntity = this._notifications.find(
        (n) => n.entity === entCfg.entity && !this._dismissed[n.id]
      );
      if (activeForEntity) continue;

      this._addNotification(
        this._buildNotification(entCfg, stateObj, currentState, "unknown"),
        { buzz: false }
      );
    }
  }

  /**
   * Called when a "for:" timer expires. Verifies entity is still in the
   * triggered state before creating the notification.
   */
  _fireForNotification(entCfg, timerKey) {
    delete this._pendingForTimers[timerKey];
    if (!this.hass || !this._config) return;

    const stateObj = this.hass.states[entCfg.entity];
    if (!stateObj) return;

    const currentState = stateObj.state;

    // Verify still in triggered state
    if (!this._isInTriggeredState(entCfg, currentState)) return;

    // Respect mute
    if (this._isMuted(entCfg.entity)) return;

    this._addNotification(
      this._buildNotification(entCfg, stateObj, currentState, "unknown")
    );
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
      entCfg.name || stateObj.attributes.friendly_name || entCfg.entity;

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
      entity: entCfg.entity,
      severity: entCfg.severity,
      message,
      state: currentState,
      previous: prevState,
      timestamp: Date.now(),
      icon: entCfg.icon || stateObj.attributes.icon || null,
      expiry_minutes: this._resolveExpiry(entCfg),
      count: 1,
    };
  }

  _addNotification(n, { buzz = true } = {}) {
    const merged = [...this._notifications];

    if (this._config.group_repeated) {
      const existing = merged.find(
        (m) =>
          m.entity === n.entity &&
          m.severity === n.severity &&
          !this._dismissed[m.id]
      );
      if (existing) {
        existing.message = n.message;
        existing.state = n.state;
        existing.previous = n.previous;
        existing.timestamp = n.timestamp;
        existing.count = (existing.count || 1) + 1;
        this._notifications = merged;
        this._persistNotifications();
        if (buzz) this._buzz();
        this.requestUpdate();
        return;
      }
    }

    merged.push(n);
    this._notifications = this._trimNotifications(merged);
    this._persistNotifications();
    if (buzz) this._buzz();
    this.requestUpdate();
  }

  _buzz() {
    if (this._config.vibrate && navigator.vibrate) navigator.vibrate(100);
  }

  /**
   * Clamp to max_stored, dropping dismissed tombstones (oldest first) before
   * ever discarding an active notification.
   */
  _trimNotifications(list) {
    const max = this._config.max_stored;
    if (list.length <= max) return list;

    const active = list.filter((n) => !this._dismissed[n.id]);
    if (active.length >= max) {
      return active.slice(-max);
    }
    const dismissed = list.filter((n) => this._dismissed[n.id]);
    const keepDismissed = dismissed.slice(-(max - active.length));
    const keep = new Set([...active, ...keepDismissed]);
    return list.filter((n) => keep.has(n));
  }

  _persistNotifications() {
    this._store.save(this._notifications);
    this._pruneDismissed();
  }

  /** Drop dismissed-tombstone ids that no longer reference a stored notification. */
  _pruneDismissed() {
    if (!this._store) return;
    const ids = new Set(this._notifications.map((n) => n.id));
    let changed = false;
    for (const id of Object.keys(this._dismissed)) {
      if (!ids.has(id)) {
        delete this._dismissed[id];
        changed = true;
      }
    }
    if (changed) this._store.saveDismissed(this._dismissed);
  }

  _isMuted(entity) {
    const until = this._muted[entity];
    return until != null && until > Date.now();
  }

  _isInTriggeredState(cfg, current) {
    return isInTriggeredState(cfg, current);
  }

  _checkTrigger(cfg, current, prev) {
    return checkTrigger(cfg, current, prev);
  }

  /* ----- Expiry ----- */

  _startExpiryTimer() {
    this._expiryTimer = setInterval(() => this._purgeExpired(), 30000);
  }

  _stopExpiryTimer() {
    if (this._expiryTimer) clearInterval(this._expiryTimer);
  }

  _purgeExpired() {
    const now = Date.now();
    let changed = false;

    for (const n of this._notifications) {
      if (this._dismissed[n.id]) continue;
      const expiry = n.expiry_minutes || 0;
      if (expiry > 0 && now - n.timestamp > expiry * 60000) {
        this._dismissed[n.id] = true;
        changed = true;
      }
    }

    if (changed) {
      this._store.saveDismissed(this._dismissed);
      this.requestUpdate();
    } else if (
      this._config?.show_timestamp &&
      this._notifications.some((n) => !this._dismissed[n.id])
    ) {
      // Nothing expired, but keep relative timestamps ("5m ago") fresh.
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
    this._dismissed[id] = true;
    this._ackState(id);
    this._store.saveDismissed(this._dismissed);
    if (this._expandedId === id) this._expandedId = null;
    this.requestUpdate();
  }

  _dismissAll() {
    for (const n of this._notifications) {
      this._dismissed[n.id] = true;
      this._ackState(n.id);
    }
    this._store.saveDismissed(this._dismissed);
    this._store.saveAcked(this._acked);
    this._expanded = false;
    this._expandedId = null;
    this.requestUpdate();
  }

  /**
   * Record the live entity state + its HA `last_changed` at dismiss time, so
   * the same still-triggered condition isn't re-notified on reload — but a
   * later state cycle (which advances `last_changed`) still notifies.
   */
  _ackState(id) {
    const n = this._notifications.find((x) => x.id === id);
    if (!n) return;
    const stateObj = this.hass?.states?.[n.entity];
    this._acked[n.entity] = {
      state: stateObj ? stateObj.state : n.state,
      lastChanged: entityLastChanged(stateObj),
    };
    this._store.saveAcked(this._acked);
  }

  _muteEntity(entity, minutes = 60) {
    this._muted[entity] = Date.now() + minutes * 60000;
    this._store.saveMuted(this._muted);
    this.requestUpdate();
  }

  _unmuteEntity(entity) {
    if (this._muted[entity] != null) {
      delete this._muted[entity];
      this._store.saveMuted(this._muted);
      this.requestUpdate();
    }
  }

  _toggleExpand() {
    this._expanded = !this._expanded;
    this.requestUpdate();
  }

  _toggleDetail(id) {
    this._expandedId = this._expandedId === id ? null : id;
    this.requestUpdate();
  }

  /* ----- Swipe handling ----- */

  /**
   * Toggle detail via mouse/keyboard (desktop parity for long-press).
   * The synthetic click that follows a touch swipe/long-press is suppressed
   * via _ignoreNextClick.
   */
  _onRowActivate(e, id) {
    if (this._ignoreNextClick) {
      this._ignoreNextClick = false;
      return;
    }
    this._toggleDetail(id);
  }

  _onRowKeydown(e, id) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this._toggleDetail(id);
    }
  }

  _suppressNextClick() {
    this._ignoreNextClick = true;
    // Safety net: if no synthetic click arrives, clear the flag so a later
    // genuine click isn't swallowed.
    setTimeout(() => {
      this._ignoreNextClick = false;
    }, 400);
  }

  _onTouchStart(e, id) {
    const touch = e.touches[0];
    this._swipeState = {
      id,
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
    const touch = e.touches[0];
    const dx = touch.clientX - this._swipeState.startX;
    const dy = touch.clientY - this._swipeState.startY;

    // Any real finger movement cancels the long-press (including vertical
    // scroll, which previously popped the detail view open).
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
      clearTimeout(this._longPressTimer);
    }
    // Only treat predominantly-horizontal movement as a swipe.
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      this._swipeState.swiping = true;
    }

    if (this._swipeState.swiping) {
      e.preventDefault();
      this._swipeState.currentX = dx;
      const el = this.shadowRoot.querySelector(`[data-id="${id}"]`);
      if (el) {
        const opacity = Math.max(0, 1 - Math.abs(dx) / 200);
        el.style.transform = `translateX(${dx}px)`;
        el.style.opacity = opacity;
      }
    }
  }

  _onTouchEnd(e, id) {
    clearTimeout(this._longPressTimer);
    if (this._longPressFired) this._suppressNextClick();
    if (!this._swipeState.id || this._swipeState.id !== id) return;

    const swiped = this._swipeState.swiping;
    const el = this.shadowRoot.querySelector(`[data-id="${id}"]`);

    if (Math.abs(this._swipeState.currentX) > SWIPE_THRESHOLD) {
      this._suppressNextClick();
      if (el) {
        const dir = this._swipeState.currentX > 0 ? 1 : -1;
        el.style.transform = `translateX(${dir * 400}px)`;
        el.style.opacity = "0";
        el.style.transition = "transform 0.2s ease, opacity 0.2s ease";
        setTimeout(() => this._dismiss(id), 200);
      } else {
        this._dismiss(id);
      }
    } else if (el) {
      if (swiped) this._suppressNextClick();
      el.style.transform = "";
      el.style.opacity = "";
      el.style.transition = "transform 0.2s ease, opacity 0.2s ease";
      setTimeout(() => {
        if (el) el.style.transition = "";
      }, 200);
    }

    this._swipeState = {};
  }

  /* ----- Visibility ----- */

  _setHidden(hidden) {
    if (hidden) {
      this.hidden = true;
      this.style.setProperty("display", "none", "important");
      this.style.setProperty("margin", "0", "important");
      this.style.setProperty("padding", "0", "important");
      // Only hide the direct parent wrapper if it has no other visible card children
      const parent = this.parentElement;
      if (parent) {
        const siblings = [...parent.children].filter(
          (c) => c !== this && !c.hidden
        );
        if (siblings.length === 0) {
          parent.style.setProperty("display", "none", "important");
          parent.dataset.hiddenByNotifCard = "1";
        }
      }
    } else {
      this.hidden = false;
      this.style.removeProperty("display");
      this.style.removeProperty("margin");
      this.style.removeProperty("padding");
      const parent = this.parentElement;
      if (parent?.dataset.hiddenByNotifCard) {
        parent.style.removeProperty("display");
        delete parent.dataset.hiddenByNotifCard;
      }
    }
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
                        <button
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
                <button class="show-more" @click=${this._toggleExpand}>
                  Show ${remaining} more
                </button>
              `
            : nothing}
          ${this._expanded && hasMore
            ? html`
                <button class="show-more" @click=${this._toggleExpand}>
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
        @touchend=${(e) => this._onTouchEnd(e, n.id)}
      >
        <div
          class="notif-main"
          role="button"
          tabindex="0"
          aria-expanded=${isExpanded ? "true" : "false"}
          @click=${(e) => this._onRowActivate(e, n.id)}
          @keydown=${(e) => this._onRowKeydown(e, n.id)}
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
          <button
            class="notif-dismiss"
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
                      ${Object.entries(stateObj.attributes)
                        .filter(
                          ([k]) =>
                            !["friendly_name", "icon", "entity_picture"].includes(k)
                        )
                        .slice(0, 8)
                        .map(
                          ([k, v]) => html`
                            <div class="detail-row">
                              <span class="detail-label">${k}</span>
                              <span class="detail-value"
                                >${typeof v === "object"
                                  ? JSON.stringify(v)
                                  : v}</span
                              >
                            </div>
                          `
                        )}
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
                        <button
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
                        <button
                          class="detail-btn"
                          @click=${(e) => {
                            e.stopPropagation();
                            this._muteEntity(n.entity, 60);
                          }}
                        >
                          Mute 1h
                        </button>
                        <button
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
        will-change: transform, opacity;
      }

      .notification:last-child {
        border-bottom: none;
      }

      .notif-main {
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
      hass: { type: Object },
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
          <input
            type="text"
            .value=${this._config.title || ""}
            @input=${(e) => this._updateField("title", e.target.value)}
          />
        </div>

        <div class="field">
          <label>Card ID (for storage isolation)</label>
          <input
            type="text"
            .value=${this._config.card_id || "default"}
            @input=${(e) => this._updateField("card_id", e.target.value)}
          />
        </div>

        <div class="row">
          <div class="field half">
            <label>Visible count</label>
            <input
              type="number"
              min="1"
              max="50"
              .value=${this._config.visible_count ?? 4}
              @input=${(e) =>
                this._updateField("visible_count", Number(e.target.value))}
            />
          </div>
          <div class="field half">
            <label>Auto-expiry (min, 0=off)</label>
            <input
              type="number"
              min="0"
              .value=${this._config.expiry_minutes ?? 0}
              @input=${(e) =>
                this._updateField("expiry_minutes", Number(e.target.value))}
            />
          </div>
        </div>

        <div class="row">
          <div class="field half">
            <label>Sort by</label>
            <select
              @change=${(e) => this._updateField("sort_by", e.target.value)}
            >
              ${[
                ["newest", "Newest first"],
                ["oldest", "Oldest first"],
                ["severity", "Severity"],
              ].map(
                ([v, label]) => html`<option
                  value="${v}"
                  ?selected=${(this._config.sort_by || "newest") === v}
                >
                  ${label}
                </option>`
              )}
            </select>
          </div>
          <div class="field half">
            <label>Max stored</label>
            <input
              type="number"
              min="10"
              max="500"
              .value=${this._config.max_stored ?? 100}
              @input=${(e) =>
                this._updateField("max_stored", Number(e.target.value))}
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
                <button
                  class="remove-btn"
                  @click=${() => this._removeEntity(i)}
                >
                  ✕
                </button>
              </div>

              <div class="field">
                <label>Entity</label>
                <input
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
                  <select
                    @change=${(e) =>
                      this._updateEntity(i, "trigger", e.target.value)}
                  >
                    ${TRIGGER_TYPES.map(
                      (t) =>
                        html`<option
                          value="${t.value}"
                          ?selected=${(ent.trigger || "any") === t.value}
                        >
                          ${t.label}
                        </option>`
                    )}
                  </select>
                </div>
                <div class="field half">
                  <label>Severity</label>
                  <select
                    @change=${(e) =>
                      this._updateEntity(i, "severity", e.target.value)}
                  >
                    ${SEVERITY_LEVELS.map(
                      (s) =>
                        html`<option
                          value="${s.value}"
                          ?selected=${(ent.severity || "info") === s.value}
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
                      <input
                        type="text"
                        .value=${ent.state || ""}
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
                      <input
                        type="number"
                        .value=${ent.threshold ?? ""}
                        @input=${(e) =>
                          this._updateEntity(
                            i,
                            "threshold",
                            e.target.value ? Number(e.target.value) : null
                          )}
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
                  .value=${ent.message || ""}
                  @input=${(e) =>
                    this._updateEntity(i, "message", e.target.value)}
                  placeholder="{name} changed to {state}"
                />
              </div>

              ${ent.trigger !== "any"
                ? html`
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
                  <input
                    type="text"
                    .value=${ent.icon || ""}
                    @input=${(e) =>
                      this._updateEntity(i, "icon", e.target.value)}
                    placeholder="mdi:thermometer"
                  />
                </div>
                <div class="field half">
                  <label>Expiry min (0=global)</label>
                  <input
                    type="number"
                    min="0"
                    .value=${ent.expiry_minutes ?? ""}
                    @input=${(e) =>
                      this._updateEntity(
                        i,
                        "expiry_minutes",
                        e.target.value ? Number(e.target.value) : null
                      )}
                  />
                </div>
              </div>

              <div class="field">
                <label>Custom name (optional)</label>
                <input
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

        <button class="add-btn" @click=${this._addEntity}>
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
