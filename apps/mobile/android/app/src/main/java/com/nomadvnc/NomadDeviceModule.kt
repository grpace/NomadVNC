package com.nomadvnc

import android.app.Activity
import android.content.res.Configuration
import androidx.core.util.Consumer
import androidx.window.java.layout.WindowInfoTrackerCallbackAdapter
import androidx.window.layout.FoldingFeature
import androidx.window.layout.WindowInfoTracker
import androidx.window.layout.WindowLayoutInfo
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule

/**
 * Device shape for the JS layout, same contract as the iOS module:
 * where a fold crosses the window (Jetpack WindowManager FoldingFeature)
 * and whether a hardware keyboard is attached.
 *
 * Event `NomadDeviceEvent` / `getDeviceState()`:
 *   { hardwareKeyboard, fold: null | { state: "halfOpened" | "flat",
 *     orientation: "horizontal" | "vertical", x, y, width, height } }
 * Fold bounds are in window dp (React Native's units).
 */
class NomadDeviceModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext), LifecycleEventListener {

    private var listeners = 0
    private var trackedActivity: Activity? = null
    private var tracker: WindowInfoTrackerCallbackAdapter? = null
    private var fold: WritableMap? = null
    private var lastSent: String? = null

    private val layoutConsumer = Consumer<WindowLayoutInfo> { info ->
        fold = foldFrom(info)
        emitIfChanged()
    }

    init {
        reactContext.addLifecycleEventListener(this)
        instance = this
    }

    override fun getName(): String = "NomadDeviceModule"

    @ReactMethod
    fun addListener(@Suppress("UNUSED_PARAMETER") eventName: String) {
        listeners += 1
        reactContext.runOnUiQueueThread { track() }
    }

    @ReactMethod
    fun removeListeners(count: Double) {
        listeners = (listeners - count.toInt()).coerceAtLeast(0)
        if (listeners == 0) reactContext.runOnUiQueueThread { untrack() }
    }

    @ReactMethod
    fun getDeviceState(promise: Promise) {
        reactContext.runOnUiQueueThread { promise.resolve(payload()) }
    }

    override fun onHostResume() {
        if (listeners > 0) track()
        emitIfChanged()
    }

    override fun onHostPause() {}

    override fun onHostDestroy() {
        untrack()
    }

    override fun invalidate() {
        untrack()
        reactContext.removeLifecycleEventListener(this)
        if (instance === this) instance = null
        super.invalidate()
    }

    /** MainActivity forwards keyboard configuration changes here. */
    fun onConfigurationChanged() {
        reactContext.runOnUiQueueThread { emitIfChanged() }
    }

    private fun track() {
        val activity = reactContext.currentActivity ?: return
        if (activity === trackedActivity) return
        untrack()
        val adapter = WindowInfoTrackerCallbackAdapter(WindowInfoTracker.getOrCreate(activity))
        adapter.addWindowLayoutInfoListener(activity, activity.mainExecutor, layoutConsumer)
        tracker = adapter
        trackedActivity = activity
    }

    private fun untrack() {
        tracker?.removeWindowLayoutInfoListener(layoutConsumer)
        tracker = null
        trackedActivity = null
        fold = null
        lastSent = null
    }

    private fun foldFrom(info: WindowLayoutInfo): WritableMap? {
        val feature = info.displayFeatures.filterIsInstance<FoldingFeature>().firstOrNull()
            ?: return null
        val density = reactContext.resources.displayMetrics.density
        val b = feature.bounds
        return Arguments.createMap().apply {
            putString(
                "state",
                if (feature.state == FoldingFeature.State.HALF_OPENED) "halfOpened" else "flat",
            )
            putString(
                "orientation",
                if (feature.orientation == FoldingFeature.Orientation.HORIZONTAL) "horizontal" else "vertical",
            )
            putDouble("x", (b.left / density).toDouble())
            putDouble("y", (b.top / density).toDouble())
            putDouble("width", (b.width() / density).toDouble())
            putDouble("height", (b.height() / density).toDouble())
        }
    }

    private fun hardwareKeyboard(): Boolean {
        val config = reactContext.resources.configuration
        return config.keyboard == Configuration.KEYBOARD_QWERTY &&
            config.hardKeyboardHidden == Configuration.HARDKEYBOARDHIDDEN_NO
    }

    private fun payload(): WritableMap = Arguments.createMap().apply {
        putBoolean("hardwareKeyboard", hardwareKeyboard())
        val current = fold
        if (current == null) putNull("fold") else putMap("fold", current.copy())
    }

    private fun emitIfChanged() {
        if (listeners == 0 || !reactContext.hasActiveReactInstance()) return
        val body = payload()
        val key = body.toHashMap().toString()
        if (key == lastSent) return
        lastSent = key
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("NomadDeviceEvent", body)
    }

    companion object {
        @Volatile
        var instance: NomadDeviceModule? = null
    }
}
