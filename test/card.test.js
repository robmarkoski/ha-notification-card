// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import "../src/ha-notification-card.js";

const entity = "sensor.room";
const hot = { entity, trigger: "above", threshold: 38, severity: "warning" };
const critical = { ...hot, threshold: 42, severity: "critical" };
const door = { entity, trigger: "on" };
const now = Date.parse("2026-01-01T00:00:00Z");
const state = (value, time = Date.now()) => ({
  states: value == null ? {} : {
    [entity]: { state: String(value), attributes: {}, last_changed: new Date(time).toISOString() },
  },
});

async function update(card, hass) {
  card.hass = hass;
  await card.updateComplete;
  await card.updateComplete;
}

async function mount(entities, hass, config = {}) {
  const card = document.createElement("notification-card");
  card.setConfig({ entities, ...config });
  document.body.append(card);
  await update(card, hass);
  return card;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  localStorage.clear();
});
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("loads both thresholds, persists once and sorts the critical alert first", async () => {
  const writes = vi.spyOn(Storage.prototype, "setItem");
  const card = await mount([hot, critical], state(43), { sort_by: "severity" });
  expect(card._activeNotifications().map(n => n.severity)).toEqual(["critical", "warning"]);
  expect(writes).toHaveBeenCalledTimes(1);
});

it("evaluates two delayed crossings independently and only once per crossing", async () => {
  const card = await mount([{ ...hot, for: "2s" }, { ...critical, for: "4s" }], state(32));
  await update(card, state(43));
  vi.advanceTimersByTime(1000);
  await update(card, state(44));
  vi.advanceTimersByTime(1000);
  expect(card._activeNotifications()).toMatchObject([{ previous: "32", state: "44" }]);
  vi.advanceTimersByTime(2000);
  expect(card._activeNotifications()).toHaveLength(2);
  await update(card, state(45));
  vi.advanceTimersByTime(5000);
  expect(card._activeNotifications().map(n => n.count)).toEqual([1, 1]);
});

it("cancels on exit or disappearance and restarts after a fresh observation", async () => {
  const card = await mount([{ ...hot, for: "5s" }], state(42));
  vi.advanceTimersByTime(2000);
  await update(card, state(null));
  await update(card, state(40));
  vi.advanceTimersByTime(4000);
  expect(card._activeNotifications()).toHaveLength(0);
  await update(card, state(38));
  vi.advanceTimersByTime(5000);
  expect(card._activeNotifications()).toHaveLength(0);
  await update(card, state(40));
  vi.advanceTimersByTime(5000);
  expect(card._activeNotifications()).toHaveLength(1);
});

it("resumes remaining duration after reconfiguration and reconnect", async () => {
  const entities = [{ ...door, for: 10 }];
  const card = await mount(entities, state("on", now - 4000));
  vi.advanceTimersByTime(1000);
  card.setConfig({ entities, title: "Changed" });
  await card.updateComplete;
  card.remove();
  vi.advanceTimersByTime(2000);
  document.body.append(card);
  await card.updateComplete;
  vi.advanceTimersByTime(2999);
  expect(card._activeNotifications()).toHaveLength(0);
  vi.advanceTimersByTime(1);
  expect(card._activeNotifications()).toHaveLength(1);
});

it("drops disabled timers and evaluates newly enabled rules with unchanged hass", async () => {
  const card = await mount([{ ...door, for: 2 }], state("on"));
  card.setConfig({ entities: [{ ...door, enabled: false }] });
  await card.updateComplete;
  vi.advanceTimersByTime(3000);
  expect(card._activeNotifications()).toHaveLength(0);
  card.setConfig({ entities: [door] });
  await card.updateComplete;
  expect(card._activeNotifications()).toHaveLength(1);
});

it("does not overflow the browser timeout for multi-week rules", async () => {
  const card = await mount([{ ...door, for: "5w" }], state("on"));
  vi.advanceTimersByTime(1000);
  expect(card._activeNotifications()).toHaveLength(0);
});

it("treats any as a transition and ignores a stale duration from the editor", async () => {
  const card = await mount([{ entity, trigger: "any", for: 60 }], state("on"));
  expect(card._activeNotifications()).toHaveLength(0);
  await update(card, state("off"));
  expect(card._activeNotifications()).toMatchObject([{ previous: "on", state: "off" }]);
});

it("auto-clears only the resolved rule and keeps the live default of retaining alerts", async () => {
  const card = await mount([door, { ...door, keep_on_change: false }], state("off"));
  await update(card, state("on"));
  expect(card._activeNotifications()).toHaveLength(2);
  await update(card, state("off"));
  expect(card._activeNotifications()).toHaveLength(1);
});

it("inherits auto-clear, honours the override and reconciles on reload", async () => {
  const entities = [hot, { ...critical, keep_on_change: true }];
  const card = await mount(entities, state(45), { keep_on_change: false });
  card.remove();
  const next = await mount(entities, state(35), { keep_on_change: false });
  expect(next._activeNotifications().map(n => n.severity)).toEqual(["critical"]);
});

it("acknowledges expiry, then permits a later cycle", async () => {
  const hass = state("on");
  const card = await mount([door], hass, { expiry_minutes: 1 });
  vi.advanceTimersByTime(60000);
  expect(card._activeNotifications()).toHaveLength(0);
  card.remove();
  const next = await mount([door], hass);
  expect(next._activeNotifications()).toHaveLength(0);
  await update(next, state("off"));
  await update(next, state("on"));
  expect(next._activeNotifications()).toHaveLength(1);
});

it("dismisses many in two writes and does not acknowledge previously dismissed rows", async () => {
  const card = await mount([hot, critical], state(43));
  const writes = vi.spyOn(Storage.prototype, "setItem");
  card._dismissAll();
  expect(writes).toHaveBeenCalledTimes(2);
  card.remove();
  expect((await mount([hot, critical], state(43)))._activeNotifications()).toHaveLength(0);
});

it.each([true, false])("counts a shared transition once with grouping %s", async group_repeated => {
  const a = await mount([door], state("off"), { group_repeated });
  const b = await mount([door], state("off"), { group_repeated });
  await update(a, state("on"));
  b._reloadFromStore();
  await update(b, state("on"));
  expect(b._activeNotifications()).toMatchObject([{ count: 1 }]);
});

it("merges actions from peers before broadcasts arrive", async () => {
  const a = await mount([hot, critical], state(43));
  const b = await mount([hot, critical], state(43));
  a._dismiss(a._notifications[0].id);
  b._dismiss(b._notifications[1].id);
  a._reloadFromStore();
  expect(a._activeNotifications()).toHaveLength(0);
});

it("preserves the most recently refreshed group at the storage limit", async () => {
  const rules = ["a", "b", "c"].map(state => ({ entity, state, trigger: "state" }));
  const card = await mount(rules, state("a"), { max_stored: 2 });
  for (const value of ["b", "a", "c"]) {
    vi.advanceTimersByTime(1);
    await update(card, state(value));
  }
  expect(card._activeNotifications()).toMatchObject([{ state: "c" }, { state: "a", count: 2 }]);
});

it("keeps the dismiss button separate from the details control", async () => {
  const card = await mount([door], state("on"));
  const button = card.shadowRoot.querySelector(".notif-dismiss");
  expect(button.closest('[role="button"]')).toBeNull();
  button.click();
  await card.updateComplete;
  expect(card.shadowRoot.querySelector(".notification")).toBeNull();
});

it("keeps a pending threshold deadline when only its title changes", async () => {
  const entities = [{ ...hot, for: 5 }];
  const card = await mount(entities, state(37));
  await update(card, state(40));
  vi.advanceTimersByTime(4000);
  await update(card, state(41));
  card.setConfig({ title: "Climate", entities });
  await card.updateComplete;
  vi.advanceTimersByTime(1000);
  expect(card._activeNotifications()).toMatchObject([{ previous: "37", state: "41" }]);
});

it("retains a fresh event when expiring a previous cycle on reload", async () => {
  const card = await mount([door], state("on"), { expiry_minutes: 1 });
  card.remove();
  vi.advanceTimersByTime(65000);
  const next = await mount([door], state("on"));
  expect(next._activeNotifications()).toMatchObject([{ lastChanged: Date.now() }]);
});

it("does not revive an expired threshold on reload after in-band readings", async () => {
  const card = await mount([hot], state(39), { expiry_minutes: 1 });
  vi.advanceTimersByTime(10000);
  const hass = state(40);
  await update(card, hass);
  vi.advanceTimersByTime(50000);
  card.remove();
  expect((await mount([hot], hass))._activeNotifications()).toHaveLength(0);
});

it("deduplicates the second ungrouped cycle across two cards", async () => {
  const a = await mount([door], state("on"), { group_repeated: false });
  const b = await mount([door], state("on"), { group_repeated: false });
  for (const value of ["off", "on"]) {
    vi.advanceTimersByTime(1);
    const hass = state(value);
    await update(a, hass);
    await update(b, hass);
  }
  expect(b._activeNotifications()).toHaveLength(2);
});

it("does not render for unrelated entities or disabled watchers", async () => {
  const card = await mount([{ ...door, enabled: false }], state("off"));
  const render = vi.spyOn(card, "render");
  await update(card, state("on"));
  expect(render).not.toHaveBeenCalled();
});

it("keeps 100 simultaneous alerts and clears them with one broadcast per action", async () => {
  const entities = Array.from({ length: 100 }, (_, i) => ({ ...door, entity: "sensor.n" + i }));
  const card = await mount(entities, state(null));
  const send = vi.spyOn(card._store, "_announce");
  const writes = vi.spyOn(Storage.prototype, "setItem");
  await update(card, { states: Object.fromEntries(entities.map(rule =>
    [rule.entity, state("on").states[entity]])) });
  expect(card._notifications).toHaveLength(100);
  expect(writes).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledTimes(1);
  card._dismissAll();
  expect(writes).toHaveBeenCalledTimes(3);
  expect(send).toHaveBeenCalledTimes(2);
});

it("reads v2.2 notifications and acknowledgements without replaying them", async () => {
  const key = "ha-notification-card-default";
  localStorage.setItem(key, JSON.stringify([{ id: "old", entity, severity: "info", state: "on" }]));
  const card = await mount([door], state("on"));
  expect(card._activeNotifications()).toMatchObject([{ id: "old" }]);
  card._dismissAll();
  card.remove();
  expect((await mount([door], state("on")))._activeNotifications()).toHaveLength(0);
});

it("emits explicit clear, keep, and inherit choices from the visual editor", async () => {
  const editor = document.createElement("notification-card-editor");
  editor.setConfig({ entities: [door] });
  document.body.append(editor);
  await editor.updateComplete;
  const select = editor.shadowRoot.querySelector('select[aria-label="When the condition ends"]');
  let config;
  editor.addEventListener("config-changed", event => { config = event.detail.config; });
  for (const [choice, value] of [["clear", false], ["keep", true], ["inherit", null]]) {
    select.value = choice;
    select.dispatchEvent(new Event("change"));
    await editor.updateComplete;
    expect(config.entities[0].keep_on_change).toBe(value);
  }
  expect(door.keep_on_change).toBeUndefined();
});

it("keeps arbitrary HA attributes out of details and storage", async () => {
  const hass = state("on");
  hass.states[entity].attributes = { latitude: 12, data: { private: "sentinel" } };
  const card = await mount([door], hass);
  card.shadowRoot.querySelector(".notif-main").click();
  await card.updateComplete;
  const details = card.shadowRoot.querySelector(".notif-detail").textContent;
  expect(details).toContain("Current live");
  expect(details).not.toMatch(/latitude|sentinel/);
  expect(JSON.stringify(localStorage)).not.toContain("sentinel");
});

it("does not let dismissal of a previous cycle cancel a new delay", async () => {
  const card = await mount([{ ...door, for: 5 }], state("on", now - 6000));
  await update(card, state("off"));
  vi.advanceTimersByTime(100);
  await update(card, state("on"));
  card._dismissAll();
  vi.advanceTimersByTime(5000);
  expect(card._activeNotifications()).toHaveLength(1);
});

it("holds a dismissed threshold through drift until an observed recovery", async () => {
  const card = await mount([hot], state(39));
  card._dismissAll();
  await update(card, state(40, now + 1));
  card.remove();
  const next = await mount([hot], state(40, now + 1));
  expect(next._activeNotifications()).toHaveLength(0);
  await update(next, state(37, now + 2));
  next.remove();
  expect((await mount([hot], state(41, now + 3)))._activeNotifications()).toHaveLength(1);
});

it("uses the crossing time to deduplicate delayed alerts in a throttled tab", async () => {
  const rules = [{ ...hot, for: 5 }];
  const a = await mount(rules, state(37));
  const b = await mount(rules, state(37));
  const crossing = state(39);
  await update(a, crossing);
  vi.advanceTimersByTime(500);
  await update(b, crossing);
  vi.advanceTimersByTime(4500);
  await update(b, state(41));
  vi.advanceTimersByTime(500);
  expect(b._activeNotifications()).toMatchObject([{ count: 1 }]);
});

it("recovers matching legacy rows without suppressing a sibling rule", async () => {
  localStorage.setItem("ha-notification-card-default", JSON.stringify([
    { id: "old", entity, severity: "warning", state: "40" },
  ]));
  const cold = { ...hot, trigger: "below", threshold: 15 };
  const card = await mount([hot, cold], state(10), { keep_on_change: false });
  expect(card._activeNotifications()).toMatchObject([{ state: "10" }]);
});

it("keeps queued events through a title edit", async () => {
  const card = await mount([door], state("off"));
  const pending = [];
  vi.spyOn(card._store, "update").mockImplementation(cb => pending.push(cb));
  await update(card, state("on"));
  card.setConfig({ entities: [door], title: "Alerts" });
  await card.updateComplete;
  for (const run of pending) run();
  expect(card._activeNotifications()).toHaveLength(1);
});

it("only commits valid storage settings on change", async () => {
  const editor = document.createElement("notification-card-editor");
  editor.setConfig({ entities: [door], card_id: "feed", max_stored: 100 });
  document.body.append(editor);
  await editor.updateComplete;
  const input = editor.shadowRoot.querySelector('input[max="500"]');
  const id = editor.shadowRoot.querySelector('input[value="feed"]') ||
    editor.shadowRoot.querySelectorAll('input[type="text"]')[1];
  const changed = vi.fn();
  editor.addEventListener("config-changed", changed);
  for (const field of [input, id]) {
    field.value = "1";
    field.dispatchEvent(new Event("input"));
  }
  input.dispatchEvent(new Event("change"));
  expect(changed).not.toHaveBeenCalled();
  expect(input.value).toBe("100");
  id.value = "";
  id.dispatchEvent(new Event("change"));
  expect(changed.mock.calls[0][0].detail.config.card_id).toBe("default");
});

it("keeps trigger and severity selections after deleting an edited rule", async () => {
  const editor = document.createElement("notification-card-editor");
  editor.setConfig({ entities: [door, critical] });
  document.body.append(editor);
  await editor.updateComplete;
  const selects = () => [...editor.shadowRoot.querySelectorAll(".entity-card select")];
  for (const [i, value] of ["off", "error"].entries()) {
    const el = selects()[i];
    el.value = value;
    el.dispatchEvent(new Event("change"));
    await editor.updateComplete;
  }
  editor._removeEntity(0);
  await editor.updateComplete;
  expect(selects().slice(0, 2).map(s => s.value)).toEqual(["above", "critical"]);
});

it("migrates legacy dismissals to the matching rule before removing old rows", async () => {
  const key = "ha-notification-card-default";
  localStorage.setItem(key, JSON.stringify([
    { id: "old", entity, severity: "warning", state: "40", timestamp: now - 1000 },
  ]));
  localStorage.setItem(key + "-dismissed", JSON.stringify({ old: true }));
  localStorage.setItem(key + "-acked", JSON.stringify({ [entity]: { state: "40", lastChanged: now - 1000 } }));
  const card = await mount([hot, critical], state(43));
  expect(card._activeNotifications()).toMatchObject([{ severity: "critical" }]);
  expect(JSON.parse(localStorage.getItem(key + "-dismissed"))).toEqual({});
  expect(JSON.parse(localStorage.getItem(key))).toHaveLength(1);
  card.remove();
  const next = await mount([hot, critical], state(44, now + 1));
  expect(next._activeNotifications()).toMatchObject([{ severity: "critical" }]);
});

it("does not hide a newer discrete event when upgrading dismissed rows", async () => {
  const key = "ha-notification-card-default";
  localStorage.setItem(key, JSON.stringify([
    { id: "old", entity, severity: "info", state: "on", timestamp: now - 1000 },
  ]));
  localStorage.setItem(key + "-dismissed", JSON.stringify({ old: true }));
  const card = await mount([door], state("on"));
  expect(card._activeNotifications()).toMatchObject([{ lastChanged: now }]);
});

it("treats unknown and unavailable as one outage across reloads", async () => {
  const entities = [{ entity, trigger: "unavailable" }];
  const card = await mount(entities, state("unavailable"));
  card._dismissAll();
  card.remove();
  const next = await mount(entities, state("unknown", now + 1));
  expect(next._activeNotifications()).toHaveLength(0);
  await update(next, state("on", now + 2));
  await update(next, state("unavailable", now + 3));
  expect(next._activeNotifications()).toHaveLength(1);
});
