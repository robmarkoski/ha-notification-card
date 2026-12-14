import { describe, it, expect, beforeEach, vi } from "vitest";
import { NotificationStore } from "../src/store.js";

/**
 * Minimal shared localStorage mock (Node has no global localStorage).
 * Both stores read/write the same backing map, mirroring two cards/tabs on
 * one origin.
 */
function installLocalStorage() {
  const map = new Map();
  globalThis.localStorage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
  return map;
}

const tick = () => new Promise((r) => setTimeout(r, 0));

describe("NotificationStore sync", () => {
  beforeEach(() => {
    installLocalStorage();
  });

  it("round-trips each state slice through localStorage", () => {
    const s = new NotificationStore("rt");
    s.save([{ id: "a" }]);
    s.saveDismissed({ a: true });
    s.saveMuted({ "light.x": 123 });
    s.saveAcked({ "light.x": "on" });
    expect(s.load()).toEqual([{ id: "a" }]);
    expect(s.loadDismissed()).toEqual({ a: true });
    expect(s.loadMuted()).toEqual({ "light.x": 123 });
    expect(s.loadAcked()).toEqual({ "light.x": "on" });
  });

  it("ignores malformed storage and wrong JSON shapes", () => {
    const s = new NotificationStore("broken");
    localStorage.setItem(s._key, JSON.stringify([null, {}, { id: "a" }]));
    localStorage.setItem(s._key + "-acked", "[]");
    localStorage.setItem(s._key + "-muted", "null");
    localStorage.setItem(s._key + "-dismissed", "{");
    expect(s.load()).toEqual([{ id: "a" }]);
    expect(s.loadAcked()).toEqual({});
    expect(s.loadMuted()).toEqual({});
    expect(s.loadDismissed()).toEqual({});
  });

  it("preserves the in-memory feed when the browser blocks storage", () => {
    const s = new NotificationStore("blocked");
    const announce = vi.spyOn(s, "_announce");
    localStorage.setItem = () => { throw new Error("blocked"); };
    s.save([{ id: "a" }, { id: "b" }]);
    s.saveDismissed({ a: true });
    expect(s.load()).toEqual([{ id: "a" }, { id: "b" }]);
    expect(s.loadDismissed()).toEqual({ a: true });
    expect(announce).not.toHaveBeenCalled();
  });

  it("notifies a peer store (same card_id) when one writes", async () => {
    const a = new NotificationStore("shared");
    const b = new NotificationStore("shared");
    const onB = vi.fn();
    a.connect(() => {});
    b.connect(onB);

    a.saveDismissed({ n1: true });
    await vi.waitFor(() => expect(onB).toHaveBeenCalled());

    // B was told to reload, and sees A's write in shared storage.
    expect(onB).toHaveBeenCalled();
    expect(b.loadDismissed()).toEqual({ n1: true });

    a.disconnect();
    b.disconnect();
  });

  it("does not notify itself (no echo loop)", async () => {
    const a = new NotificationStore("selftest");
    const onA = vi.fn();
    a.connect(onA);

    a.saveMuted({ e: 1 });
    await tick();

    expect(onA).not.toHaveBeenCalled();
    a.disconnect();
  });

  it("stops receiving after disconnect (no leak)", async () => {
    const a = new NotificationStore("discon");
    const b = new NotificationStore("discon");
    const onB = vi.fn();
    a.connect(() => {});
    b.connect(onB);
    b.disconnect();

    a.save([{ id: "z" }]);
    await tick();

    expect(onB).not.toHaveBeenCalled();
    a.disconnect();
  });

  it("isolates stores with different card_ids", async () => {
    const a = new NotificationStore("cardA");
    const b = new NotificationStore("cardB");
    const onB = vi.fn();
    a.connect(() => {});
    b.connect(onB);

    a.saveAcked({ e: "on" });
    await tick();

    expect(onB).not.toHaveBeenCalled();
    a.disconnect();
    b.disconnect();
  });
});

it("handles lock denial without retrying a failed transaction", async () => {
  const store = new NotificationStore("locks");
  const change = vi.fn();
  try {
    vi.stubGlobal("navigator", { locks: { request: () => Promise.reject(new Error("denied")) } });
    await store.update(change);
    vi.stubGlobal("navigator", { get locks() { throw new Error("blocked"); } });
    await store.update(change);
    vi.stubGlobal("navigator", { locks: { request: async (_, fn) => fn() } });
    await expect(store.update(() => { change(); throw new Error("failed"); })).rejects.toThrow("failed");
    expect(change).toHaveBeenCalledTimes(3);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("keeps active rows ahead of dismissed rows under storage pressure", () => {
  const store = new NotificationStore("quota");
  const write = localStorage.setItem;
  localStorage.setItem = (key, value) => {
    if (JSON.parse(value).length > 1) throw new Error("quota");
    write(key, value);
  };
  const saved = store.save([{ id: "active" }, { id: "old" }], { old: true });
  expect(store.load()).toEqual([{ id: "active" }]);
  expect(saved).toEqual(store.load());
});
