import type { RefObject } from "react";
import { type GestureResponderEvent, StyleSheet, Text, View } from "react-native";
import type { WebView } from "react-native-webview";
import type { PadTouchPhase, PadTouchPoint } from "@nomadvnc/viewer-shell";
import type { Theme } from "../screens/HomeScreen";
import { sendViewerCommand } from "./ViewerKeysBar";

interface TrackpadPadProps {
  theme: Theme;
  webViewRef: RefObject<WebView | null>;
}

function points(event: GestureResponderEvent): PadTouchPoint[] {
  return Array.from(event.nativeEvent.changedTouches ?? [], (t) => ({
    id: Number(t.identifier),
    x: t.pageX,
    y: t.pageY,
  }));
}

/**
 * Laptop trackpad below the crease of a folded phone. Raw touches go to
 * the viewer's gesture engine in trackpad mode (`padTouch`), so the
 * gestures match the on-screen trackpad mode: tap clicks, two-finger tap
 * right-clicks, two-finger drag scrolls, tap-then-drag drags.
 */
export function TrackpadPad({ theme, webViewRef }: TrackpadPadProps) {
  const styles = makeStyles(theme);

  function send(phase: PadTouchPhase, event: GestureResponderEvent): void {
    sendViewerCommand(webViewRef, { type: "padTouch", phase, touches: points(event) });
  }

  return (
    <View
      style={styles.pad}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onTouchStart={(e) => send("start", e)}
      onTouchMove={(e) => send("move", e)}
      onTouchEnd={(e) => send("end", e)}
      onTouchCancel={(e) => send("cancel", e)}
      accessible
      accessibilityLabel="Trackpad"
      accessibilityHint="Move one finger to move the pointer. Tap to click, two-finger tap to right-click, two-finger drag to scroll."
    >
      <Text style={styles.hint} pointerEvents="none">
        Trackpad
      </Text>
    </View>
  );
}

function makeStyles(theme: Theme) {
  return StyleSheet.create({
    pad: {
      flex: 1,
      margin: 12,
      borderRadius: 18,
      backgroundColor: theme.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      alignItems: "center",
      justifyContent: "center",
    },
    hint: {
      color: theme.muted,
      fontSize: 13,
      fontWeight: "600",
    },
  });
}
