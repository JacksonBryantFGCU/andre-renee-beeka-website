import { describe, expect, it } from "vitest";
import { clampSeekTime, keyboardSeekTarget, progressPercent, ratioToSeekTime } from "../seek";

describe("clampSeekTime", () => {
  it("clamps to both ends of the clip", () => {
    expect(clampSeekTime(-10, 90)).toBe(0);
    expect(clampSeekTime(1000, 90)).toBe(90);
    expect(clampSeekTime(45, 90)).toBe(45);
  });

  it("returns null when there is no meaningful duration", () => {
    expect(clampSeekTime(10, 0)).toBeNull();
    expect(clampSeekTime(10, Number.NaN)).toBeNull();
    expect(clampSeekTime(10, Number.POSITIVE_INFINITY)).toBeNull();
    expect(clampSeekTime(Number.NaN, 90)).toBeNull();
  });
});

describe("ratioToSeekTime", () => {
  it("maps a pointer position along the bar to a time", () => {
    expect(ratioToSeekTime(0.5, 60)).toBe(30);
  });

  it("clamps a pointer that leaves the bar during a drag", () => {
    expect(ratioToSeekTime(-0.4, 60)).toBe(0);
    expect(ratioToSeekTime(1.8, 60)).toBe(60);
  });
});

describe("keyboardSeekTarget", () => {
  it("moves 5 seconds with the arrow keys", () => {
    expect(keyboardSeekTarget("ArrowRight", 10, 90)).toBe(15);
    expect(keyboardSeekTarget("ArrowUp", 10, 90)).toBe(15);
    expect(keyboardSeekTarget("ArrowLeft", 10, 90)).toBe(5);
    expect(keyboardSeekTarget("ArrowDown", 10, 90)).toBe(5);
  });

  it("moves 10 seconds with PageUp/PageDown and jumps with Home/End", () => {
    expect(keyboardSeekTarget("PageUp", 10, 90)).toBe(20);
    expect(keyboardSeekTarget("PageDown", 10, 90)).toBe(0);
    expect(keyboardSeekTarget("Home", 40, 90)).toBe(0);
    expect(keyboardSeekTarget("End", 40, 90)).toBe(90);
  });

  it("clamps at both ends rather than overshooting", () => {
    expect(keyboardSeekTarget("ArrowLeft", 2, 90)).toBe(0);
    expect(keyboardSeekTarget("ArrowRight", 88, 90)).toBe(90);
  });

  it("leaves non-seek keys alone so their default behavior survives", () => {
    expect(keyboardSeekTarget("Tab", 10, 90)).toBeNull();
    expect(keyboardSeekTarget("Enter", 10, 90)).toBeNull();
    expect(keyboardSeekTarget("a", 10, 90)).toBeNull();
  });

  it("does nothing before the duration is known", () => {
    expect(keyboardSeekTarget("ArrowRight", 0, 0)).toBeNull();
    expect(keyboardSeekTarget("End", 0, Number.NaN)).toBeNull();
  });
});

describe("progressPercent", () => {
  it("is zero before a duration is known", () => {
    expect(progressPercent(10, 0)).toBe(0);
    expect(progressPercent(10, Number.NaN)).toBe(0);
  });

  it("never exceeds 100", () => {
    expect(progressPercent(120, 60)).toBe(100);
    expect(progressPercent(30, 60)).toBe(50);
    expect(progressPercent(-5, 60)).toBe(0);
  });
});
