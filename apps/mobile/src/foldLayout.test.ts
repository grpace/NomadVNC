import { describe, expect, it } from "vitest";
import { laptopSplit, parseDeviceShape, type FoldInfo } from "./foldLayout";

const crease: FoldInfo = { state: "halfOpened", orientation: "horizontal", x: 0, y: 500, width: 800, height: 40 };

describe("laptopSplit", () => {
  it("puts the screen above the crease and controls below it", () => {
    expect(laptopSplit(crease, { y: 60, height: 940 })).toEqual({ top: 440, crease: 40, bottom: 460 });
  });

  it("ignores a flat or book-style fold", () => {
    expect(laptopSplit({ ...crease, state: "flat" }, { y: 0, height: 1000 })).toBeNull();
    expect(laptopSplit({ ...crease, orientation: "vertical" }, { y: 0, height: 1000 })).toBeNull();
  });

  it("ignores a crease that leaves one half too small", () => {
    expect(laptopSplit({ ...crease, y: 900 }, { y: 0, height: 1000 })).toBeNull();
    expect(laptopSplit(crease, { y: 450, height: 600 })).toBeNull();
  });

  it("waits for the container to be measured", () => {
    expect(laptopSplit(crease, null)).toBeNull();
    expect(laptopSplit(null, { y: 0, height: 1000 })).toBeNull();
  });
});

describe("parseDeviceShape", () => {
  it("reads a native payload", () => {
    expect(parseDeviceShape({ hardwareKeyboard: true, fold: crease })).toEqual({ hardwareKeyboard: true, fold: crease });
  });

  it("drops malformed folds and missing payloads", () => {
    expect(parseDeviceShape({ fold: { ...crease, y: "500" } })).toEqual({ hardwareKeyboard: false, fold: null });
    expect(parseDeviceShape(undefined)).toEqual({ hardwareKeyboard: false, fold: null });
  });
});
