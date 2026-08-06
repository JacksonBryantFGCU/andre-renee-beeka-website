import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPreviewEngine, type AudioLike, type PreviewEngine } from "../audio-engine";

/**
 * A minimal stand-in for `HTMLAudioElement`.
 *
 * Media events are the browser's, not the caller's, so the engine only ever
 * learns about playback through events — this fake makes that explicit by
 * requiring the test to `emit()` them, exactly as a real element would.
 */
class FakeAudio implements AudioLike {
  src = "";
  currentTime = 0;
  duration = 0;
  paused = true;
  preload = "";
  loadCount = 0;
  playCount = 0;
  /** When set, the next `play()` rejects — a blocked or unsupported source. */
  failNextPlay = false;

  private listeners = new Map<string, Set<() => void>>();

  play() {
    this.playCount += 1;
    if (this.failNextPlay) {
      this.failNextPlay = false;
      return Promise.reject(new Error("NotSupportedError"));
    }
    this.paused = false;
    return Promise.resolve();
  }

  pause() {
    this.paused = true;
    this.emit("pause");
  }

  load() {
    // A fresh source has no known duration until metadata arrives, exactly as
    // in a browser.
    this.loadCount += 1;
    this.duration = 0;
    this.currentTime = 0;
  }

  removeAttribute(name: string) {
    if (name === "src") this.src = "";
  }

  addEventListener(type: string, listener: () => void) {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }

  removeEventListener(type: string, listener: () => void) {
    this.listeners.get(type)?.delete(listener);
  }

  /** Dispatches a media event, as the browser would. */
  emit(type: string) {
    // A finished clip is a paused clip.
    if (type === "ended") this.paused = true;
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener();
  }

  /** Convenience: the element reports metadata, then starts playing. */
  startPlaying(duration: number) {
    this.duration = duration;
    this.emit("loadedmetadata");
    this.paused = false;
    this.emit("play");
  }
}

const A = "https://cdn.sanity.io/files/x/y/a.mp3";
const B = "https://cdn.sanity.io/files/x/y/b.mp3";

let audio: FakeAudio;
let engine: PreviewEngine;

beforeEach(() => {
  audio = new FakeAudio();
  engine = createPreviewEngine(() => audio);
});

/** Lets a rejected `play()` promise settle. */
const flush = () => Promise.resolve().then(() => undefined);

describe("no autoplay", () => {
  it("creates no element and plays nothing until something is selected or played", () => {
    expect(engine.peekElement()).toBeNull();
    expect(engine.getSnapshot()).toEqual({
      ownerId: null,
      trackId: null,
      status: "idle",
      currentTime: 0,
      duration: 0,
    });
  });

  it("loads metadata on select without ever calling play", () => {
    engine.select("owner-1", "t1", A);

    expect(audio.playCount).toBe(0);
    expect(audio.preload).toBe("metadata");
    expect(audio.src).toBe(A);
    expect(engine.getSnapshot().status).toBe("loading");
  });

  it("ignores a missing source entirely", () => {
    engine.play("owner-1", "t1", null);

    expect(engine.peekElement()).toBeNull();
    expect(engine.getSnapshot().status).toBe("idle");
  });
});

describe("play, pause and end", () => {
  it("plays and reports playing once the element says so", () => {
    engine.play("owner-1", "t1", A);
    expect(audio.playCount).toBe(1);
    expect(engine.getSnapshot().status).toBe("loading");

    audio.startPlaying(90);

    expect(engine.getSnapshot()).toMatchObject({
      ownerId: "owner-1",
      trackId: "t1",
      status: "playing",
      duration: 90,
    });
  });

  it("pauses only for the owner that is playing", () => {
    engine.play("owner-1", "t1", A);
    audio.startPlaying(90);

    engine.pause("owner-2");
    expect(engine.getSnapshot().status).toBe("playing");

    engine.pause("owner-1");
    expect(engine.getSnapshot().status).toBe("paused");
    expect(audio.paused).toBe(true);
  });

  it("resumes from the same position rather than restarting", () => {
    engine.play("owner-1", "t1", A);
    audio.startPlaying(90);
    audio.currentTime = 30;
    audio.emit("timeupdate");
    engine.pause("owner-1");

    const loadsBefore = audio.loadCount;
    engine.play("owner-1", "t1", A);

    expect(audio.loadCount).toBe(loadsBefore);
    expect(engine.getSnapshot().currentTime).toBe(30);
  });

  it("reports ended and resets the position", () => {
    engine.play("owner-1", "t1", A);
    audio.startPlaying(90);
    audio.currentTime = 90;
    audio.emit("timeupdate");

    audio.emit("ended");

    expect(engine.getSnapshot().status).toBe("ended");
    expect(engine.getSnapshot().currentTime).toBe(0);
  });

  it("restarts a finished clip from the beginning", () => {
    engine.play("owner-1", "t1", A);
    audio.startPlaying(90);
    audio.emit("ended");

    const loadsBefore = audio.loadCount;
    engine.play("owner-1", "t1", A);

    expect(audio.loadCount).toBe(loadsBefore + 1);
    expect(engine.getSnapshot().currentTime).toBe(0);
  });

  it("ignores a duplicate play command for a track already playing", () => {
    engine.play("owner-1", "t1", A);
    audio.startPlaying(90);

    engine.play("owner-1", "t1", A);
    engine.play("owner-1", "t1", A);

    expect(audio.playCount).toBe(1);
  });
});

describe("one preview at a time", () => {
  it("hands the element to a new owner and leaves only one playing", () => {
    engine.play("owner-1", "t1", A);
    audio.startPlaying(90);

    engine.play("owner-2", "t9", B);
    audio.startPlaying(60);

    const snapshot = engine.getSnapshot();
    expect(snapshot.ownerId).toBe("owner-2");
    expect(snapshot.trackId).toBe("t9");
    expect(audio.src).toBe(B);
  });

  it("switching track resets progress and duration", () => {
    engine.play("owner-1", "t1", A);
    audio.startPlaying(90);
    audio.currentTime = 42;
    audio.emit("timeupdate");

    audio.duration = 0;
    engine.play("owner-1", "t2", B);

    expect(engine.getSnapshot()).toMatchObject({ trackId: "t2", currentTime: 0, duration: 0 });
  });

  it("refuses to steal the element for a metadata preload while audio is playing", () => {
    engine.play("owner-1", "t1", A);
    audio.startPlaying(90);

    engine.select("owner-2", "t9", B);

    expect(engine.getSnapshot().ownerId).toBe("owner-1");
    expect(audio.src).toBe(A);
  });
});

describe("errors and retry", () => {
  it("records an error when the element fails and does not trap the player", () => {
    engine.play("owner-1", "t1", A);
    audio.emit("error");

    expect(engine.getSnapshot().status).toBe("error");
  });

  it("records an error when play() rejects", async () => {
    audio.failNextPlay = true;
    engine.play("owner-1", "t1", A);
    await flush();

    expect(engine.getSnapshot().status).toBe("error");
  });

  it("recovers on retry by re-attaching the source", () => {
    engine.play("owner-1", "t1", A);
    audio.emit("error");
    const loadsBefore = audio.loadCount;

    engine.retry("owner-1", "t1", A);
    audio.startPlaying(90);

    expect(audio.loadCount).toBe(loadsBefore + 1);
    expect(engine.getSnapshot().status).toBe("playing");
  });

  it("does not let a stale rejected play overwrite a newer successful one", async () => {
    audio.failNextPlay = true;
    engine.play("owner-1", "t1", A);
    engine.play("owner-1", "t2", B); // supersedes the failing attempt
    audio.startPlaying(60);
    await flush();

    expect(engine.getSnapshot().status).toBe("playing");
  });

  it("leaves other tracks playable after one fails", () => {
    engine.play("owner-1", "t1", A);
    audio.emit("error");

    engine.play("owner-1", "t2", B);
    audio.startPlaying(60);

    expect(engine.getSnapshot()).toMatchObject({ trackId: "t2", status: "playing" });
  });
});

describe("seeking", () => {
  beforeEach(() => {
    engine.play("owner-1", "t1", A);
    audio.startPlaying(90);
  });

  it("seeks within the clip", () => {
    engine.seek("owner-1", 45);

    expect(audio.currentTime).toBe(45);
    expect(engine.getSnapshot().currentTime).toBe(45);
  });

  it("clamps a seek beyond either end", () => {
    engine.seek("owner-1", 5000);
    expect(audio.currentTime).toBe(90);

    engine.seek("owner-1", -20);
    expect(audio.currentTime).toBe(0);
  });

  it("ignores a seek from a component that does not own playback", () => {
    engine.seek("owner-2", 45);
    expect(audio.currentTime).toBe(0);
  });

  it("ignores a seek before the duration is known", () => {
    engine.release("owner-1");
    engine.select("owner-1", "t1", A);

    engine.seek("owner-1", 20);
    expect(audio.currentTime).toBe(0);
  });
});

describe("release", () => {
  it("stops playback, detaches the source and resets state", () => {
    engine.play("owner-1", "t1", A);
    audio.startPlaying(90);

    engine.release("owner-1");

    expect(audio.paused).toBe(true);
    expect(audio.src).toBe("");
    expect(engine.getSnapshot()).toMatchObject({ ownerId: null, trackId: null, status: "idle" });
  });

  it("does nothing when another component owns playback", () => {
    engine.play("owner-1", "t1", A);
    audio.startPlaying(90);

    engine.release("owner-2");

    expect(engine.getSnapshot().ownerId).toBe("owner-1");
    expect(audio.paused).toBe(false);
  });

  it("is not resurrected by the element's own late pause event", () => {
    engine.play("owner-1", "t1", A);
    audio.startPlaying(90);

    engine.release("owner-1");
    audio.emit("pause"); // browsers dispatch this asynchronously

    expect(engine.getSnapshot().status).toBe("idle");
  });
});

describe("subscribers", () => {
  it("notifies on change and stops after unsubscribe", () => {
    const listener = vi.fn();
    const unsubscribe = engine.subscribe(listener);

    engine.play("owner-1", "t1", A);
    expect(listener).toHaveBeenCalled();

    unsubscribe();
    const callsBefore = listener.mock.calls.length;
    audio.startPlaying(90);

    expect(listener.mock.calls.length).toBe(callsBefore);
  });

  it("does not notify when nothing actually changed", () => {
    engine.play("owner-1", "t1", A);
    audio.startPlaying(90);

    const listener = vi.fn();
    engine.subscribe(listener);
    audio.emit("play"); // same status again

    expect(listener).not.toHaveBeenCalled();
  });

  it("returns a stable idle snapshot on the server", () => {
    expect(engine.getServerSnapshot()).toMatchObject({ ownerId: null, status: "idle" });
  });
});
