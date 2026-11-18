import { useEffect, useState } from "react";
import { NativeEventEmitter, NativeModules } from "react-native";
import { NO_SHAPE, parseDeviceShape, type DeviceShape } from "../foldLayout";

export type { DeviceShape, FoldInfo } from "../foldLayout";

interface RawDeviceModule {
  getDeviceState(): Promise<DeviceShape>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

function rawModule(): RawDeviceModule | undefined {
  return NativeModules.NomadDeviceModule as RawDeviceModule | undefined;
}

/**
 * Live device shape: fold posture (iPhone Duo, Android foldables) and
 * hardware keyboard presence. Without the native module it reports a
 * plain phone.
 */
export function useDeviceShape(): DeviceShape {
  const [shape, setShape] = useState<DeviceShape>(NO_SHAPE);
  useEffect(() => {
    const mod = rawModule();
    if (!mod) return;
    let alive = true;
    const emitter = new NativeEventEmitter(NativeModules.NomadDeviceModule);
    const sub = emitter.addListener("NomadDeviceEvent", (event: unknown) => {
      if (alive) setShape(parseDeviceShape(event));
    });
    mod
      .getDeviceState()
      .then((state) => {
        if (alive) setShape(parseDeviceShape(state));
      })
      .catch(() => {});
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return shape;
}
