import ObjectiveC
import XCTest

private let skipIdleWaits: Void = {
  guard let cls = NSClassFromString("XCUIApplicationProcess") else { return }
  let two: @convention(block) (AnyObject, Bool, Bool) -> Void = { _, _, _ in }
  let one: @convention(block) (AnyObject, Bool) -> Void = { _, _ in }
  if let m = class_getInstanceMethod(cls, NSSelectorFromString("waitForQuiescenceIncludingAnimationsIdle:isPreEvent:")) {
    method_setImplementation(m, imp_implementationWithBlock(two))
    print("E2E| idle waits off (2)")
  }
  if let m = class_getInstanceMethod(cls, NSSelectorFromString("waitForQuiescenceIncludingAnimationsIdle:")) {
    method_setImplementation(m, imp_implementationWithBlock(one))
    print("E2E| idle waits off (1)")
  }
}()

final class TabBarTests: XCTestCase {
  let app = XCUIApplication(bundleIdentifier: ProcessInfo.processInfo.environment["APP_ID"] ?? "co.audius.audiusmusic")
  var size = CGSize.zero
  var failures: [String] = []
  let tabs = ["feed", "trending", "explore", "library", "notifications"]

  override func setUp() { continueAfterFailure = true; _ = skipIdleWaits; started = Date() }
  var started = Date()

  func log(_ s: String) { print("E2E| \(Int(Date().timeIntervalSince(started)))s \(s.replacingOccurrences(of: "\n", with: "\nE2E|   "))") }
  func state() -> String {
    let el = app.staticTexts["e2e-log"].firstMatch
    return el.waitForExistence(timeout: 5) ? el.label : "(no overlay)"
  }
  func path() -> String { String(state().split(separator: "\n").first ?? "") }
  func shot(_ name: String) {
    let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    a.name = name
    a.lifetime = .keepAlways
    add(a)
  }
  func wait(_ s: Double) { Thread.sleep(forTimeInterval: s) }
  func point(_ x: CGFloat, _ y: CGFloat) -> XCUICoordinate {
    app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: x, dy: y))
  }
  func still(_ x: CGFloat, _ y: CGFloat) { point(x, y).tap() }
  func moving(_ x: CGFloat, _ y: CGFloat) {
    point(x, y).press(forDuration: 0.06, thenDragTo: point(x + 3, y + 2), withVelocity: .slow, thenHoldForDuration: 0.02)
  }
  func swipeDown() {
    point(size.width / 2, size.height * 0.2).press(
      forDuration: 0.05, thenDragTo: point(size.width / 2, size.height * 0.95), withVelocity: .fast, thenHoldForDuration: 0)
  }
  func all(_ label: String) -> [XCUIElement] {
    app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label)).allElementsBoundByIndex
  }
  func pressTabs(_ label: String, order: [Int], movingTaps: Bool) {
    let w = (size.width - 32) / 5
    for i in order {
      let x = 16 + w * (CGFloat(i) + 0.5)
      let y = size.height - 42
      if movingTaps { moving(x, y) } else { still(x, y) }
      wait(1.2)
      let ok = path().contains("/\(tabs[i])")
      log("\(label) \(movingTaps ? "moving" : "still") tap \(tabs[i]) -> \(ok ? "OK" : "DEAD") | \(path())")
      if !ok { failures.append("\(label) \(tabs[i])") }
    }
    log("\(label) events\n\(state())")
    shot(label)
  }
  func dismissSystem() {
    let sb = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    for label in ["Allow", "Not Now", "OK"] where sb.buttons[label].exists {
      log("system prompt: \(label)")
      sb.buttons[label].tap()
      wait(1)
    }
  }
  func launch() {
    app.launch()
    XCTAssertTrue(app.staticTexts["e2e-log"].firstMatch.waitForExistence(timeout: 60))
    wait(8)
    dismissSystem()
    size = app.frame.size
    log("size \(size) \(path())")
    shot("launched")
  }
  func openSignOn() {
    still(16 + (size.width - 32) / 10, size.height - 42)
    wait(2.5)
    log("feed tapped as guest: \(path())")
    shot("sign-on")
  }
  func signIn() {
    all("Sign In").last(where: { $0.isHittable })?.tap()
    wait(1.5)
    shot("sign-in-form")
    if let f = app.textFields.allElementsBoundByIndex.first { f.tap(); f.typeText("e2e@example.com") }
    let secure = app.secureTextFields.firstMatch
    if secure.waitForExistence(timeout: 5) { secure.tap(); secure.typeText("Passw0rd!x") }
    wait(0.5)
    shot("typed")
    all("Sign In").last(where: { $0.isHittable })?.tap()
    for _ in 0..<20 {
      wait(0.5)
      dismissSystem()
      if !path().contains("SignOnStack") { break }
    }
    log("signed in: \(path())")
    wait(3)
    dismissSystem()
    shot("signed-in")
  }

  func test1GuestSignIn() {
    launch()
    pressTabs("guest", order: [2, 1], movingTaps: false)
    pressTabs("guest-moving", order: [2, 1], movingTaps: true)
    openSignOn()
    signIn()
    pressTabs("signed-in", order: [0, 1, 2, 3, 4], movingTaps: false)
    pressTabs("signed-in-moving", order: [0, 1, 2, 3, 4], movingTaps: true)
    still(6, 336)
    wait(5)
    log("signed out: \(path())")
    pressTabs("signed-out", order: [2, 1], movingTaps: false)
    openSignOn()
    signIn()
    pressTabs("signed-in-again", order: [0, 1, 2, 3, 4], movingTaps: false)
    pressTabs("signed-in-again-moving", order: [0, 1, 2, 3, 4], movingTaps: true)
    XCTAssertEqual(failures, [])
  }

  func test2GuestClosesSignOn() {
    launch()
    openSignOn()
    let close = app.buttons["Close"].firstMatch
    if close.exists { close.tap() }
    wait(2)
    log("closed: \(path())")
    pressTabs("closed", order: [2, 1], movingTaps: false)
    pressTabs("closed-moving", order: [2, 1], movingTaps: true)
    XCTAssertEqual(failures, [])
  }

  func test3NowPlaying() {
    launch()
    still(size.width / 2, size.height * 0.45)
    wait(6)
    log("playing? \(path())")
    shot("play-bar")
    let barY = size.height - 107
    for delay in [0.25, 0.6, 1.2, 2.5] {
      moving(size.width * 0.4, barY)
      wait(delay)
      let queue = all("Queue")
      log("delay \(delay) queue buttons \(queue.map { $0.frame })")
      if let q = queue.max(by: { $0.frame.width < $1.frame.width }) { moving(q.frame.midX, q.frame.midY) }
      wait(2)
      shot("queue-after-\(delay)")
      log("after queue tap\n\(state())")
      swipeDown()
      wait(2.5)
      swipeDown()
      wait(delay)
      moving(size.width * 0.4, barY)
      wait(2)
      shot("bar-after-\(delay)")
      log("after bar tap\n\(state())")
      swipeDown()
      wait(2.5)
    }
  }
}
