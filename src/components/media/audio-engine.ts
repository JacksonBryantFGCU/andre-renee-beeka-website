import { clampSeekTime } from "./seek";

/**
 * The site's single audio-preview engine.
 *
 * There is exactly one `HTMLAudioElement` for the whole application, created
 * lazily on first use and owned by this module. Every player component binds to
 * it through `useAudioPreview`, which means:
 *
 * - Two previews can never overlap, even if two players are on one page.
 * - Starting a preview in one component stops whatever another component was
 *   playing, and that component's UI updates to match, because both read the
 *   same snapshot.
 * - Nothing ever plays without an explicit `play()` call from a user gesture.
 *   There is no autoplay path in this module.
 *
 * The element is injectable (`createPreviewEngine(factory)`) so the state
 * machine is tested in Node against a fake element, with no jsdom.
 */

/** Explicit playback states. `ended` is distinct from `paused` so the UI can reset the control. */
export type PlayerStatus = "idle" | "loading" | "playing" | "paused" | "ended" | "error";

/** The subset of `HTMLAudioElement` this engine uses. */
export interface AudioLike {
  src: string;
  currentTime: number;
  readonly duration: number;
  readonly paused: boolean;
  preload: string;
  play(): Promise<void>;
  pause(): void;
  load(): void;
  removeAttribute(name: string): void;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

export interface EngineSnapshot {
  /** Which component currently holds the element, or `null` when nobody does. */
  ownerId: string | null;
  /** The track the element is pointed at. */
  trackId: string | null;
  status: PlayerStatus;
  currentTime: number;
  duration: number;
}

/** The state before anything is loaded — also the server-render snapshot. */
export const IDLE_SNAPSHOT: EngineSnapshot = {
  ownerId: null,
  trackId: null,
  status: "idle",
  currentTime: 0,
  duration: 0,
};

/** A finite, non-negative duration, or `0` when the browser has not reported one. */
function safeDuration(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export interface PreviewEngine {
  subscribe(listener: () => void): () => void;
  getSnapshot(): EngineSnapshot;
  getServerSnapshot(): EngineSnapshot;
  /**
   * Points the element at a track and loads its metadata, without playing.
   * Politely declines if another owner is mid-playback, so a component
   * mounting elsewhere on the page cannot interrupt audio.
   */
  select(ownerId: string, trackId: string, url: string | null): void;
  /** Starts (or restarts) a track. Takes ownership from any other component. */
  play(ownerId: string, trackId: string, url: string | null): void;
  /** Pauses, but only if this owner is the one currently playing. */
  pause(ownerId: string): void;
  /** Re-attaches the source and plays again after an error. */
  retry(ownerId: string, trackId: string, url: string | null): void;
  /** Seeks within the current track. Ignored when the duration is unknown. */
  seek(ownerId: string, seconds: number): void;
  /** Called on unmount: stops playback and detaches if this owner held the element. */
  release(ownerId: string): void;
  /** Test seam: the element in use, or `null` before first use. */
  peekElement(): AudioLike | null;
}

export function createPreviewEngine(createElement: () => AudioLike = () => new Audio()): PreviewEngine {
  let element: AudioLike | null = null;
  let snapshot: EngineSnapshot = IDLE_SNAPSHOT;
  const listeners = new Set<() => void>();

  /**
   * Guards against duplicate rapid play commands: each `play()` takes a token,
   * and a resolved/rejected play promise only writes state if its token is
   * still the current one. Without this, a double-click's first (aborted)
   * promise rejection would flip a successfully playing track to `error`.
   */
  let playToken = 0;

  function emit() {
    // Copied because a listener may unsubscribe while being notified.
    for (const listener of [...listeners]) listener();
  }

  function set(patch: Partial<EngineSnapshot>) {
    const next = { ...snapshot, ...patch };
    if (
      next.ownerId === snapshot.ownerId &&
      next.trackId === snapshot.trackId &&
      next.status === snapshot.status &&
      next.currentTime === snapshot.currentTime &&
      next.duration === snapshot.duration
    ) {
      return;
    }
    snapshot = next;
    emit();
  }

  function ensureElement(): AudioLike {
    if (element) return element;

    const audio = createElement();
    // `metadata` gives us a duration for the seek bar without pulling the
    // whole clip down before anyone has asked to hear it.
    audio.preload = "metadata";

    audio.addEventListener("loadedmetadata", () => set({ duration: safeDuration(audio.duration) }));
    audio.addEventListener("durationchange", () => set({ duration: safeDuration(audio.duration) }));
    audio.addEventListener("timeupdate", () => set({ currentTime: audio.currentTime }));
    audio.addEventListener("play", () => set({ status: "playing" }));
    audio.addEventListener("playing", () => set({ status: "playing" }));
    audio.addEventListener("waiting", () => set({ status: "loading" }));
    audio.addEventListener("ended", () => set({ status: "ended", currentTime: 0 }));
    audio.addEventListener("error", () => set({ status: "error" }));
    audio.addEventListener("pause", () => {
      // A pause event also fires while tearing down a source or at the end of
      // a clip; neither should overwrite a more specific state.
      if (snapshot.status === "error" || snapshot.status === "ended" || snapshot.status === "idle") return;
      set({ status: "paused" });
    });
    audio.addEventListener("canplay", () => {
      // Settle a metadata-only load to "paused"; leave a requested play alone.
      if (snapshot.status === "loading" && audio.paused) set({ status: "paused" });
    });

    element = audio;
    return audio;
  }

  /** True when the element is committed to someone else's playback. */
  function isBusy() {
    return snapshot.status === "playing" || snapshot.status === "loading";
  }

  /**
   * The URL currently assigned to the element. Tracked here rather than read
   * back from `audio.src`, because the browser resolves a root-relative source
   * to an absolute URL and the two would never compare equal — which would
   * silently restart the clip on every resume.
   */
  let attachedUrl: string | null = null;

  function attach(ownerId: string, trackId: string, url: string): AudioLike {
    const audio = ensureElement();
    playToken += 1;

    audio.src = url;
    audio.load();
    attachedUrl = url;

    set({ ownerId, trackId, currentTime: 0, duration: safeDuration(audio.duration), status: "loading" });
    return audio;
  }

  function start(ownerId: string, trackId: string, url: string | null) {
    // A missing source is never playable. This is the last line of defense —
    // callers already hide or disable the control.
    if (!url) return;

    const audio = ensureElement();
    const isCurrent = snapshot.ownerId === ownerId && snapshot.trackId === trackId && attachedUrl === url;

    // Already playing this exact source — a repeated click must not restart it.
    // Only an actively-playing state qualifies: `ended` and `error` fall
    // through so they can be recovered from below.
    if (isCurrent && !audio.paused && (snapshot.status === "playing" || snapshot.status === "loading")) {
      return;
    }

    // Re-attaching resets a failed element (the error state survives a bare
    // play() call) and rewinds a finished clip to the start.
    if (!isCurrent || snapshot.status === "error" || snapshot.status === "ended") {
      attach(ownerId, trackId, url);
    } else {
      playToken += 1;
      set({ ownerId, trackId, status: "loading" });
    }

    const token = playToken;
    void Promise.resolve(audio.play()).then(
      () => {
        // The element fires `play`/`playing`; nothing to do here beyond
        // ignoring a stale resolution.
      },
      () => {
        if (token === playToken) set({ status: "error" });
      },
    );
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getSnapshot: () => snapshot,
    getServerSnapshot: () => IDLE_SNAPSHOT,

    select(ownerId, trackId, url) {
      if (!url) {
        // Nothing to preload. Only clear state we own.
        if (snapshot.ownerId === ownerId && !isBusy()) {
          set({ trackId, currentTime: 0, duration: 0, status: "idle" });
        }
        return;
      }

      // Never interrupt audio someone is actually listening to.
      if (snapshot.ownerId !== ownerId && isBusy()) return;
      if (snapshot.ownerId === ownerId && snapshot.trackId === trackId && isBusy()) return;

      const audio = attach(ownerId, trackId, url);
      // Metadata-only: no play() call anywhere on this path.
      set({ status: audio.duration > 0 ? "paused" : "loading" });
    },

    play(ownerId, trackId, url) {
      start(ownerId, trackId, url);
    },

    retry(ownerId, trackId, url) {
      if (!url) return;
      // `start` re-attaches whenever the current state is `error`, which is
      // what actually clears a failed element, so retry is a plain restart.
      start(ownerId, trackId, url);
    },

    pause(ownerId) {
      if (snapshot.ownerId !== ownerId) return;
      element?.pause();
      if (snapshot.status !== "ended" && snapshot.status !== "error") set({ status: "paused" });
    },

    seek(ownerId, seconds) {
      if (snapshot.ownerId !== ownerId || !element) return;
      const next = clampSeekTime(seconds, snapshot.duration);
      if (next === null) return;
      element.currentTime = next;
      set({ currentTime: next });
    },

    release(ownerId) {
      if (snapshot.ownerId !== ownerId) return;
      playToken += 1;
      // State is reset first so the element's own `pause` event — which the
      // browser dispatches asynchronously — cannot resurrect a "paused" status
      // for a player that no longer exists.
      snapshot = IDLE_SNAPSHOT;
      attachedUrl = null;
      emit();
      element?.pause();
      element?.removeAttribute("src");
    },

    peekElement: () => element,
  };
}

/**
 * The application-wide instance. Importing this module in a Node/SSR context is
 * safe: no element is constructed until a browser calls `select`/`play`.
 */
export const previewEngine = createPreviewEngine();
