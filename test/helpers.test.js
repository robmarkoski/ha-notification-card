import { describe, it, expect } from "vitest";
import {
  interpolate,
  friendlyTimestamp,
  severityIcon,
  severityCSSVar,
  parseDuration,
  isInTriggeredState,
  checkTrigger,
  entityLastChanged,
  ackSuppresses,
} from "../src/helpers.js";

describe("interpolate", () => {
  it("substitutes known variables", () => {
    expect(
      interpolate("{name} is {state}", { name: "Door", state: "open" })
    ).toBe("Door is open");
  });

  it("leaves unknown variables as literal braces", () => {
    expect(interpolate("{name} {missing}", { name: "X" })).toBe("X {missing}");
  });

  it("returns empty string for falsy templates", () => {
    expect(interpolate("", {})).toBe("");
    expect(interpolate(null, {})).toBe("");
  });

  it("interpolates a value of 0", () => {
    expect(interpolate("{state}", { state: 0 })).toBe("0");
  });
});

describe("parseDuration", () => {
  it("returns 0 for empty / disabled inputs", () => {
    expect(parseDuration(null)).toBe(0);
    expect(parseDuration("")).toBe(0);
    expect(parseDuration(false)).toBe(0);
    expect(parseDuration("nonsense")).toBe(0);
  });

  it("treats a plain number as seconds", () => {
    expect(parseDuration(30)).toBe(30000);
    expect(parseDuration("45")).toBe(45000);
  });

  it("parses shorthand units", () => {
    expect(parseDuration("30s")).toBe(30000);
    expect(parseDuration("10m")).toBe(600000);
    expect(parseDuration("2h")).toBe(7200000);
    expect(parseDuration("1d")).toBe(86400000);
    expect(parseDuration("1w")).toBe(604800000);
    expect(parseDuration("1.5h")).toBe(5400000);
  });

  it("parses HH:MM:SS and MM:SS", () => {
    expect(parseDuration("00:10:00")).toBe(600000);
    expect(parseDuration("1:00:00")).toBe(3600000);
    expect(parseDuration("5:00")).toBe(300000);
  });

  it("ignores negative or zero numeric durations", () => {
    expect(parseDuration(0)).toBe(0);
    expect(parseDuration(-5)).toBe(0);
  });

  it("rejects partial numbers and non-finite durations", () => {
    for (const invalid of ["5minutes", "10s!", "1:2:3:4", Infinity, "Infinity"]) {
      expect(parseDuration(invalid)).toBe(0);
    }
  });
});

describe("severity helpers", () => {
  it("maps icons per severity with an info default", () => {
    expect(severityIcon("critical")).toBe("mdi:alert-octagon");
    expect(severityIcon("success")).toBe("mdi:check-circle");
    expect(severityIcon("anything-else")).toBe("mdi:information");
  });

  it("maps colours per severity with an info default", () => {
    expect(severityCSSVar("warning")).toContain("--warning-color");
    expect(severityCSSVar("unknown")).toContain("--info-color");
  });
});

describe("friendlyTimestamp", () => {
  const now = 1_000_000_000_000;
  it('shows "just now" under a minute', () => {
    expect(friendlyTimestamp(now - 30_000, now)).toBe("just now");
  });
  it("shows minutes then hours", () => {
    expect(friendlyTimestamp(now - 5 * 60_000, now)).toBe("5m ago");
    expect(friendlyTimestamp(now - 3 * 3_600_000, now)).toBe("3h ago");
  });
});

describe("isInTriggeredState", () => {
  it("any always matches", () => {
    expect(isInTriggeredState({ trigger: "any" }, "whatever")).toBe(true);
  });
  it("state / on / off / unavailable", () => {
    expect(isInTriggeredState({ trigger: "state", state: "open" }, "open")).toBe(true);
    expect(isInTriggeredState({ trigger: "state", state: "open" }, "closed")).toBe(false);
    expect(isInTriggeredState({ trigger: "on" }, "on")).toBe(true);
    expect(isInTriggeredState({ trigger: "off" }, "off")).toBe(true);
    expect(isInTriggeredState({ trigger: "unavailable" }, "unknown")).toBe(true);
    expect(isInTriggeredState({ trigger: "unavailable" }, "unavailable")).toBe(true);
  });
  it("above / below thresholds", () => {
    expect(isInTriggeredState({ trigger: "above", threshold: 25 }, "26")).toBe(true);
    expect(isInTriggeredState({ trigger: "above", threshold: 25 }, "24")).toBe(false);
    expect(isInTriggeredState({ trigger: "below", threshold: 5 }, "3")).toBe(true);
    expect(isInTriggeredState({ trigger: "above", threshold: 25 }, "NaNish")).toBe(false);
    expect(isInTriggeredState({ trigger: "above", threshold: null }, "26")).toBe(false);
  });

  it("does not interpret blank readings as zero", () => {
    expect(isInTriggeredState({ trigger: "below", threshold: 5 }, " ")).toBe(false);
    expect(isInTriggeredState({ trigger: "below", threshold: 5 }, "0")).toBe(true);
  });
});

describe("entityLastChanged", () => {
  it("parses HA last_changed to epoch ms", () => {
    const iso = "2026-07-08T04:00:00.000Z";
    expect(entityLastChanged({ last_changed: iso })).toBe(
      new Date(iso).getTime()
    );
  });
  it("returns 0 for missing or unparseable values", () => {
    expect(entityLastChanged(null)).toBe(0);
    expect(entityLastChanged({})).toBe(0);
    expect(entityLastChanged({ last_changed: "not-a-date" })).toBe(0);
  });
});

describe("ackSuppresses (reload re-notify guard)", () => {
  const T1 = 1_000_000;
  const T3 = 2_000_000;

  it("suppresses when state and last_changed both still match the ack", () => {
    expect(ackSuppresses({ state: "on", lastChanged: T1 }, "on", T1)).toBe(true);
  });

  it("does NOT suppress after an off->on cycle (last_changed advanced)", () => {
    // Regression: dismiss door `on`, it later cycles off->on, reopen dashboard
    // — the new event must still notify even though the state string matches.
    expect(ackSuppresses({ state: "on", lastChanged: T1 }, "on", T3)).toBe(false);
  });

  it("does not suppress a different current state", () => {
    expect(ackSuppresses({ state: "on", lastChanged: T1 }, "off", T1)).toBe(false);
  });

  it("never suppresses with no ack or a legacy bare-string ack", () => {
    expect(ackSuppresses(undefined, "on", T1)).toBe(false);
    expect(ackSuppresses("on", "on", T1)).toBe(false);
  });
});

describe("checkTrigger (edge-triggered)", () => {
  it("state only fires on the entering edge", () => {
    const cfg = { trigger: "state", state: "open" };
    expect(checkTrigger(cfg, "open", "closed")).toBe(true);
    expect(checkTrigger(cfg, "open", "open")).toBe(false);
  });

  it("on / off edges", () => {
    expect(checkTrigger({ trigger: "on" }, "on", "off")).toBe(true);
    expect(checkTrigger({ trigger: "on" }, "on", "on")).toBe(false);
    expect(checkTrigger({ trigger: "off" }, "off", "on")).toBe(true);
  });

  it("unavailable does not re-fire between unavailable<->unknown", () => {
    const cfg = { trigger: "unavailable" };
    expect(checkTrigger(cfg, "unavailable", "on")).toBe(true);
    expect(checkTrigger(cfg, "unknown", "unavailable")).toBe(false);
  });

  it("above fires crossing the threshold, not on in-band moves", () => {
    const cfg = { trigger: "above", threshold: 25 };
    // crossing up
    expect(checkTrigger(cfg, "26", "24")).toBe(true);
    // already above, ticking higher — this is the case bug #2 mishandled
    expect(checkTrigger(cfg, "27", "26")).toBe(false);
    // isInTriggeredState still reports true so the "for:" timer keeps running
    expect(isInTriggeredState(cfg, "27")).toBe(true);
  });

  it("below fires crossing the threshold downward", () => {
    const cfg = { trigger: "below", threshold: 5 };
    expect(checkTrigger(cfg, "3", "6")).toBe(true);
    expect(checkTrigger(cfg, "2", "3")).toBe(false);
  });

  it("from a non-numeric previous state, above still fires", () => {
    expect(checkTrigger({ trigger: "above", threshold: 25 }, "26", "unknown")).toBe(true);
  });
});
