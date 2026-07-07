/**
 * Pure helpers for ha-notification-card.
 *
 * Kept DOM-free and side-effect-free so they can be unit tested in Node
 * without a browser environment (no lit / customElements imports here).
 */

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function interpolate(template, vars) {
  if (!template) return "";
  return template.replace(/\{(\w+)\}/g, (_, k) =>
    vars[k] !== undefined ? vars[k] : `{${k}}`
  );
}

export function friendlyTimestamp(ts, now = Date.now()) {
  const d = new Date(ts);
  const diff = now - d.getTime();
  if (diff < 60000) return "just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function severityIcon(severity) {
  switch (severity) {
    case "critical":
      return "mdi:alert-octagon";
    case "error":
      return "mdi:alert-circle";
    case "warning":
      return "mdi:alert";
    case "success":
      return "mdi:check-circle";
    default:
      return "mdi:information";
  }
}

export function severityCSSVar(severity) {
  switch (severity) {
    case "critical":
      return "var(--error-color, #db4437)";
    case "error":
      return "var(--error-color, #db4437)";
    case "warning":
      return "var(--warning-color, #ffa726)";
    case "success":
      return "var(--success-color, #43a047)";
    default:
      return "var(--info-color, #039be5)";
  }
}

/**
 * Parse a "for" duration string into milliseconds.
 * Accepts:
 *   - HH:MM:SS or MM:SS  (e.g. "00:10:00", "5:00")
 *   - Shorthand: "30s", "10m", "2h", "1d", "1w"
 *   - Plain number = seconds
 * Returns 0 if falsy/unparseable (meaning disabled).
 */
export function parseDuration(val) {
  if (val == null || val === "" || val === false) return 0;
  if (typeof val === "number") return val > 0 ? val * 1000 : 0;

  const str = String(val).trim().toLowerCase();
  if (!str) return 0;

  // HH:MM:SS or MM:SS
  const colons = str.match(/^(\d+):(\d+)(?::(\d+))?$/);
  if (colons) {
    if (colons[3] !== undefined) {
      // HH:MM:SS
      return (
        (Number(colons[1]) * 3600 +
          Number(colons[2]) * 60 +
          Number(colons[3])) *
        1000
      );
    }
    // MM:SS
    return (Number(colons[1]) * 60 + Number(colons[2])) * 1000;
  }

  // Shorthand: number + unit
  const shorthand = str.match(/^(\d+(?:\.\d+)?)\s*(s|m|h|d|w)$/);
  if (shorthand) {
    const n = parseFloat(shorthand[1]);
    switch (shorthand[2]) {
      case "s":
        return n * 1000;
      case "m":
        return n * 60 * 1000;
      case "h":
        return n * 3600 * 1000;
      case "d":
        return n * 86400 * 1000;
      case "w":
        return n * 604800 * 1000;
    }
  }

  // Plain number = seconds
  const plain = parseFloat(str);
  if (!isNaN(plain) && plain > 0) return plain * 1000;

  return 0;
}

/**
 * Does `current` satisfy the trigger condition, independent of the previous
 * state? Used for "for:" verification and initial-state checks.
 */
export function isInTriggeredState(cfg, current) {
  switch (cfg.trigger) {
    case "any":
      return true;
    case "state":
      return current === cfg.state;
    case "on":
      return current === "on";
    case "off":
      return current === "off";
    case "unavailable":
      return current === "unavailable" || current === "unknown";
    case "above":
      return (
        cfg.threshold != null &&
        !isNaN(Number(current)) &&
        Number(current) > cfg.threshold
      );
    case "below":
      return (
        cfg.threshold != null &&
        !isNaN(Number(current)) &&
        Number(current) < cfg.threshold
      );
    default:
      return false;
  }
}

/**
 * HA `last_changed` (ISO string) as epoch ms, or 0 if missing/unparseable.
 * `last_changed` only moves when the entity's *state* changes, which is exactly
 * the signal we want for reload-suppression.
 */
export function entityLastChanged(stateObj) {
  const lc = stateObj && stateObj.last_changed;
  if (!lc) return 0;
  const t = new Date(lc).getTime();
  return isNaN(t) ? 0 : t;
}

/**
 * Should a dismissed-and-acknowledged entity stay suppressed on reload?
 * Only when BOTH the state and its `last_changed` still match the ack — so a
 * later off->on cycle (new `last_changed`) is treated as a fresh event and
 * notifies. `acked` may be a legacy bare-string value from older versions, in
 * which case we never suppress (safe direction: at worst one extra notice).
 */
export function ackSuppresses(acked, currentState, lastChangedMs) {
  if (!acked || typeof acked !== "object") return false;
  return acked.state === currentState && acked.lastChanged === lastChangedMs;
}

/**
 * Edge-triggered check: `current` satisfies the condition AND `prev` did not.
 * Used for live state-change evaluation.
 */
export function checkTrigger(cfg, current, prev) {
  switch (cfg.trigger) {
    case "any":
      return true;
    case "state":
      return current === cfg.state && prev !== cfg.state;
    case "on":
      return current === "on" && prev !== "on";
    case "off":
      return current === "off" && prev !== "off";
    case "unavailable":
      return (
        (current === "unavailable" || current === "unknown") &&
        prev !== "unavailable" &&
        prev !== "unknown"
      );
    case "above":
      return (
        cfg.threshold != null &&
        !isNaN(Number(current)) &&
        Number(current) > cfg.threshold &&
        (isNaN(Number(prev)) || Number(prev) <= cfg.threshold)
      );
    case "below":
      return (
        cfg.threshold != null &&
        !isNaN(Number(current)) &&
        Number(current) < cfg.threshold &&
        (isNaN(Number(prev)) || Number(prev) >= cfg.threshold)
      );
    default:
      return false;
  }
}
