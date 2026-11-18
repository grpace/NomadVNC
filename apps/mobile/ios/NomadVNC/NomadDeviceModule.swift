import GameController
import React
import UIKit

/// Device shape for the JS layout: where a fold crosses the window
/// (iPhone Duo) and whether a hardware keyboard is attached (iPad Magic
/// Keyboard, Bluetooth keyboards).
///
/// Event `NomadDeviceEvent` / `getDeviceState()` body:
///   { hardwareKeyboard: Bool,
///     fold: null | { state: "halfOpened" | "flat",
///                    orientation: "horizontal" | "vertical",
///                    x, y, width, height } }   // window points
///
/// `orientation` is the direction of the crease line: "horizontal" with
/// the phone held like a laptop (screen above, keyboard below).
@objc(NomadDeviceModule)
final class NomadDeviceModule: RCTEventEmitter {
  private var observing = false
  private var lastPayload: NSDictionary?
  private var keyboardObservers: [NSObjectProtocol] = []
  private var foldTracker: AnyObject?

  override func supportedEvents() -> [String] {
    ["NomadDeviceEvent"]
  }

  override static func requiresMainQueueSetup() -> Bool {
    false
  }

  // Everything here touches UIKit.
  override var methodQueue: DispatchQueue {
    .main
  }

  override func startObserving() {
    observing = true
    let center = NotificationCenter.default
    for name in [Notification.Name.GCKeyboardDidConnect, .GCKeyboardDidDisconnect] {
      keyboardObservers.append(
        center.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
          self?.emitIfChanged()
        })
    }
    attachFoldTracker(attempt: 0)
    emitIfChanged()
  }

  override func stopObserving() {
    observing = false
    keyboardObservers.forEach(NotificationCenter.default.removeObserver)
    keyboardObservers.removeAll()
    foldTracker = nil
    lastPayload = nil
  }

  @objc func getDeviceState(_ resolve: @escaping RCTPromiseResolveBlock,
                            rejecter reject: @escaping RCTPromiseRejectBlock) {
    resolve(currentPayload())
  }

  // MARK: - State

  private func currentPayload() -> NSDictionary {
    var fold: Any = NSNull()
#if canImport(UIKit, _version: 9127.0.85)
    if #available(iOS 27.1, *), let tracker = foldTracker as? FoldTracker,
       let value = tracker.foldPayload() {
      fold = value
    }
#endif
    return [
      "hardwareKeyboard": GCKeyboard.coalesced != nil,
      "fold": fold,
    ]
  }

  private func emitIfChanged() {
    guard observing else { return }
    let payload = currentPayload()
    if let last = lastPayload, last.isEqual(payload) { return }
    lastPayload = payload
    sendEvent(withName: "NomadDeviceEvent", body: payload)
  }

  /// The scene's window may not exist yet when JS subscribes.
  private func attachFoldTracker(attempt: Int) {
#if canImport(UIKit, _version: 9127.0.85)
    guard observing, foldTracker == nil else { return }
    guard #available(iOS 27.1, *) else { return }
    let window = UIApplication.shared.connectedScenes
      .compactMap { ($0 as? UIWindowScene)?.windows.first(where: \.isKeyWindow) ?? ($0 as? UIWindowScene)?.windows.first }
      .first
    guard let window else {
      if attempt < 20 {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { [weak self] in
          self?.attachFoldTracker(attempt: attempt + 1)
        }
      }
      return
    }
    foldTracker = FoldTracker(window: window) { [weak self] in self?.emitIfChanged() }
#endif
  }
}

#if canImport(UIKit, _version: 9127.0.85)
/// iPhone Duo (iOS 27.1 SDK): hinge status from `UIHingeInteraction`, the
/// crease from the window's active `.division` reserved region. A layout
/// probe re-reads the region on rotation and window resizes.
@available(iOS 27.1, *)
private final class FoldTracker {
  private weak var window: UIWindow?
  private var interaction: UIHingeInteraction?
  private let probe = LayoutProbe()
  private var partiallyOpen = false

  init(window: UIWindow, onChange: @escaping () -> Void) {
    self.window = window
    let interaction = UIHingeInteraction { [weak self] update in
      // Apple: treat an unknown status as fully open.
      self?.partiallyOpen = update.hinge?.status == .partiallyOpen
      onChange()
    }
    window.addInteraction(interaction)
    self.interaction = interaction

    probe.frame = window.bounds
    probe.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    probe.isUserInteractionEnabled = false
    probe.backgroundColor = .clear
    probe.onLayout = onChange
    window.insertSubview(probe, at: 0)
  }

  deinit {
    probe.removeFromSuperview()
    if let interaction { window?.removeInteraction(interaction) }
  }

  func foldPayload() -> [String: Any]? {
    guard let window,
          let region = window.reservedRegions(kind: .division).first(where: { $0.isActive })
    else { return nil }
    let frame = region.frame
    return [
      "state": partiallyOpen ? "halfOpened" : "flat",
      "orientation": frame.width >= frame.height ? "horizontal" : "vertical",
      "x": frame.origin.x,
      "y": frame.origin.y,
      "width": frame.width,
      "height": frame.height,
    ]
  }
}

private final class LayoutProbe: UIView {
  var onLayout: (() -> Void)?

  override func layoutSubviews() {
    super.layoutSubviews()
    onLayout?()
  }
}
#endif
