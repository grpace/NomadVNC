/** Where a fold crosses the window, in window points (dp on Android). */
export interface FoldInfo {
  state: "halfOpened" | "flat";
  /** Direction of the crease line: "horizontal" when held like a laptop. */
  orientation: "horizontal" | "vertical";
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DeviceShape {
  hardwareKeyboard: boolean;
  fold: FoldInfo | null;
}

export const NO_SHAPE: DeviceShape = { hardwareKeyboard: false, fold: null };

/** Normalizes whatever the native side sent (older builds send nothing). */
export function parseDeviceShape(value: unknown): DeviceShape {
  if (!value || typeof value !== "object") return NO_SHAPE;
  const v = value as Record<string, unknown>;
  const f = v.fold as Record<string, unknown> | null | undefined;
  const fold =
    f &&
    typeof f === "object" &&
    (f.state === "halfOpened" || f.state === "flat") &&
    (f.orientation === "horizontal" || f.orientation === "vertical") &&
    [f.x, f.y, f.width, f.height].every((n) => typeof n === "number" && Number.isFinite(n))
      ? ({
          state: f.state,
          orientation: f.orientation,
          x: f.x,
          y: f.y,
          width: f.width,
          height: f.height,
        } as FoldInfo)
      : null;
  return { hardwareKeyboard: v.hardwareKeyboard === true, fold };
}

/** Smallest useful height (pt) for each half of a laptop split. */
export const MIN_LAPTOP_HALF = 120;

export interface LaptopSplit {
  /** Height of the remote screen area, from the top of the container. */
  top: number;
  /** Gap kept clear over the crease. */
  crease: number;
  /** Height of the controls area below the crease. */
  bottom: number;
}

/**
 * Laptop posture: the device is half open with a horizontal crease that
 * crosses the container. The remote screen goes above the crease and
 * the controls (keys and trackpad) below it, like a laptop's lid and deck.
 *
 * `container` is the area the viewer body occupies, in window
 * coordinates (from `measureInWindow`). Returns null when the fold isn't
 * a laptop-style fold across it, so the normal layout is used.
 */
export function laptopSplit(
  fold: FoldInfo | null,
  container: { y: number; height: number } | null,
): LaptopSplit | null {
  if (!fold || !container || fold.state !== "halfOpened" || fold.orientation !== "horizontal") {
    return null;
  }
  const top = fold.y - container.y;
  const crease = Math.max(0, fold.height);
  const bottom = container.height - top - crease;
  if (top < MIN_LAPTOP_HALF || bottom < MIN_LAPTOP_HALF) return null;
  return { top, crease, bottom };
}
