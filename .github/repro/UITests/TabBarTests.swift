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

  let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let env = ProcessInfo.processInfo.environment
  var key: String { env["KEY"] ?? "none" }
  var open: Bool { env["NAV"] == "280" }
  var nav: CGFloat { open && size.width < size.height ? 0 : CGFloat(Double(env["NAV"] ?? "0") ?? 0) }
  var dir: String { env["STATE_DIR"] ?? "/tmp" }
  func log(_ s: String) {
    print("E2E| \(Int(Date().timeIntervalSince(started)))s \(s.replacingOccurrences(of: "\n", with: "\nE2E|   "))")
  }
  func state() -> String {
    Thread.sleep(forTimeInterval: 0.35)
    return (try? String(contentsOfFile: "\(dir)/\(key).state", encoding: .utf8)) ?? "(no state)"
  }
  func command(_ c: String) { try? c.write(toFile: "\(dir)/\(key).cmd", atomically: true, encoding: .utf8) }
  func tail() -> String {
    let l = state().split(separator: "\n")
    return ([String(l.first ?? "")] + l.dropFirst().suffix(6).map(String.init)).joined(separator: "\n")
  }
  func path() -> String { String(state().split(separator: "\n").first ?? "") }
  func shot(_ name: String) {
    let test = self.name.filter { $0.isNumber }
    if !open {
      try? XCUIScreen.main.screenshot().pngRepresentation.write(
        to: URL(fileURLWithPath: "\(dir)/shots/\(key)-\(test)-\(shots)-\(name).png"))
      shots += 1
      return
    }
    try? "x".write(toFile: "\(dir)/shots/\(key)-\(test)-\(shots)-\(name).req", atomically: true, encoding: .utf8)
    wait(1)
    shots += 1
  }
  var shots = 0
  func wait(_ s: Double) { Thread.sleep(forTimeInterval: s) }
  func point(_ x: CGFloat, _ y: CGFloat) -> XCUICoordinate {
    (open || land ? app : springboard).coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: x, dy: y))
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
  var land: Bool { env["NAV"] == "281" }
  var playing = false
  var signedIn = false
  func bar() -> (CGFloat, CGFloat) {
    if !land || size.width < size.height { return land ? (0, size.width) : (nav, size.width - nav) }
    if playing { return (0, size.width - min(420, (size.width * 0.42).rounded())) }
    return signedIn ? (280, size.width - 280) : (0, size.width)
  }
  func pressTabs(_ label: String, order: [Int], movingTaps: Bool) {
    let (left, width) = bar()
    let w = (width - 32) / 5
    for i in order {
      let x = left + 16 + w * (CGFloat(i) + 0.5)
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
  func turn(_ o: UIDeviceOrientation) {
    XCUIDevice.shared.orientation = o
    wait(4)
    size = app.frame.size
    log("turned \(size)")
  }

  func test9TurnWhileSigningIn() {
    launch()
    turn(.portrait)
    still(16 + (size.width - 32) / 10, size.height - 42)
    wait(2.5)
    log("sign-on: \(path())")
    turn(.landscapeLeft)
    shot("turned-wide")
    submit(typing: false)
    bothWays("opened-while-signing-in", order: [3, 1, 4, 0, 2])
    XCTAssertEqual(failures, [])
  }

  func test10TurnBackWhileSigningIn() {
    launch()
    still(16 + (size.width - 32) / 10, size.height - 42)
    wait(2.5)
    log("sign-on: \(path())")
    turn(.portrait)
    shot("turned-narrow")
    submit(typing: false)
    bothWays("closed-while-signing-in", order: [3, 1, 4, 0, 2])
    XCTAssertEqual(failures, [])
  }

  func launch(signedIn: Bool = false) {
    try? FileManager.default.removeItem(atPath: "\(dir)/\(key).state")
    app.launchArguments = ["-e2eKey", key] + (signedIn ? ["-e2eSignedIn", "1"] : [])
    app.launch()
    for _ in 0..<60 where !path().contains("Trending") { wait(1) }
    wait(8)
    dismissSystem()
    if land {
      XCUIDevice.shared.orientation = .landscapeLeft
      wait(4)
    }
    size = app.frame.size
    log("size \(size) \(path())")
    shot("launched")
  }
  func openSignOn() {
    signedIn = false
    still(16 + (bar().1 - 32) / 10, size.height - 42)
    wait(2.5)
    log("feed tapped as guest: \(path())")
    shot("sign-on")
  }
  func signIn() {
    let wide = size.width > 450
    if size.width < 600 {
    still(size.width * (wide ? 0.70 : 0.736), size.height * (wide ? 0.749 : 0.729))
    wait(2)
    shot("sign-in-form")
    still(size.width * 0.4, size.height * (wide ? 0.448 : 0.496))
    wait(1.2)
    shot("email-focused")
    }
    command("json:" + #"[{"type":"SIGN_ON/SET_VALUE_FIELD","field":"email","value":"e2e@example.com"},{"type":"SIGN_ON/SET_VALUE_FIELD","field":"password","value":"Passw0rd!x"},{"type":"SIGN_ON/SIGN_IN","email":"e2e@example.com","password":"Passw0rd!x"}]"#)
    for _ in 0..<20 {
      wait(0.5)
      dismissSystem()
      if !path().contains("SignOnStack") { break }
    }
    signedIn = true
    log("signed in: \(path())")
    wait(3)
    dismissSystem()
    shot("signed-in")
  }

  func closeSheet(_ button: Bool) {
    guard path().contains("EnablePushNotifications") else { return }
    if button {
      still(size.width / 2, size.height * (size.width > 450 ? 0.865 : 0.896))
      wait(1.5)
      shot("sheet-button")
      dismissSystem()
    } else {
      swipeDown()
    }
    wait(1.5)
    log("sheet closed: \(path())")
    shot("sheet-closed")
  }

  func test4WideSignIn() {
    launch()
    openSignOn()
    signIn()
    closeSheet(false)
    bothWays("signed-in", order: [3, 1, 4, 0, 2])
    XCTAssertEqual(failures, [])
  }

  func test5Reopened() {
    launch(signedIn: true)
    bothWays("reopened", order: [3, 1, 4, 0, 2])
    XCTAssertEqual(failures, [])
  }

  func scroll(_ from: CGFloat, _ to: CGFloat) {
    point(size.width / 2, size.height * from).press(
      forDuration: 0.05, thenDragTo: point(size.width / 2, size.height * to), withVelocity: .fast, thenHoldForDuration: 0)
    wait(1.5)
  }
  func openSignInForm() {
    command("json:" + #"[{"type":"SIGN_ON/OPEN_SIGN_ON","signIn":true}]"#)
    wait(3)
    log("form open: \(path())")
    shot("form")
  }
  func submit(typing: Bool) {
    let wide = size.width > 450
    if typing {
      still(size.width * 0.4, size.height * (wide ? 0.448 : 0.496))
      wait(1.5)
      shot("email-focused")
    }
    command("json:" + #"[{"type":"SIGN_ON/SET_VALUE_FIELD","field":"email","value":"e2e@example.com"},{"type":"SIGN_ON/SET_VALUE_FIELD","field":"password","value":"Passw0rd!x"},{"type":"SIGN_ON/SIGN_IN","email":"e2e@example.com","password":"Passw0rd!x"}]"#)
    for _ in 0..<20 {
      wait(0.5)
      if !path().contains("SignOnStack") { break }
    }
    signedIn = true
    log("signed in: \(path())")
    wait(3)
    dismissSystem()
    shot("signed-in")
  }

  func type(_ text: String) {
    let cls = NSClassFromString("Typer") as AnyObject
    let r = cls.perform(NSSelectorFromString("type:"), with: text)?.takeUnretainedValue()
    log("\(r ?? "no typer" as AnyObject)")
    wait(1.5)
  }
  func submitTyped() {
    let wide = size.width > 450
    still(size.width * 0.4, size.height * (wide ? 0.448 : 0.496))
    wait(1.5)
    type("e2e@example.com")
    shot("email-typed")
    type("\n")
    shot("password-focused")
    type("Passw0rd!x")
    shot("password-typed")
    type("\n")
    for _ in 0..<20 {
      wait(0.5)
      if !path().contains("SignOnStack") { break }
    }
    signedIn = true
    log("signed in: \(path())")
    shot("after-submit")
    wait(3)
    shot("after-submit-later")
    let labels = springboard.buttons.allElementsBoundByIndex.prefix(12).map { $0.label }
    log("system buttons \(labels)")
  }

  func test8TypedSignIn() {
    launch()
    openSignInForm()
    submitTyped()
    pressTabs("typed", order: [3, 1, 4, 0, 2], movingTaps: false)
    closeSheet(false)
    bothWays("typed-later", order: [3, 1, 4, 0, 2])
    XCTAssertEqual(failures, [])
  }

  func test0Calibrate() {
    launch()
    for (name, o) in [("asis", UIDeviceOrientation.unknown), ("portrait", .portrait), ("left", .landscapeLeft), ("right", .landscapeRight)] {
      if o != .unknown { XCUIDevice.shared.orientation = o; wait(3) }
      log("\(name) app \(app.frame) springboard \(springboard.frame) device \(XCUIDevice.shared.orientation.rawValue)")
      shot(name)
      for (who, el) in [("app", app), ("springboard", springboard)] {
        for p in [CGVector(dx: 200, dy: 300), CGVector(dx: 400, dy: 300), CGVector(dx: 200, dy: 500)] {
          el.coordinate(withNormalizedOffset: .zero).withOffset(p).press(forDuration: 1.2)
          wait(0.4)
          log("\(name) \(who) \(p.dx),\(p.dy) -> \(state().split(separator: "\n").suffix(3).joined(separator: " | "))")
        }
      }
    }
  }

  func test6SignInCollapsed() {
    launch()
    scroll(0.75, 0.3)
    scroll(0.75, 0.3)
    shot("collapsed")
    openSignInForm()
    submit(typing: true)
    closeSheet(false)
    pressTabs("collapsed", order: [3, 1, 4, 0, 2], movingTaps: false)
    scroll(0.35, 0.6)
    shot("scrolled-up")
    bothWays("expanded", order: [3, 1, 4, 0, 2])
    XCTAssertEqual(failures, [])
  }

  func test7SignInAfterScroll() {
    launch()
    scroll(0.75, 0.3)
    scroll(0.4, 0.55)
    shot("scrolled-back")
    openSignInForm()
    submit(typing: true)
    closeSheet(false)
    bothWays("after-scroll", order: [3, 1, 4, 0, 2])
    XCTAssertEqual(failures, [])
  }

  func bothWays(_ label: String, order: [Int]) {
    pressTabs(label, order: order, movingTaps: true)
    pressTabs(label, order: order, movingTaps: false)
  }

  func test1GuestSignIn() {
    launch()
    openSignOn()
    signIn()
    closeSheet(false)
    bothWays("signed-in", order: [3, 1, 4, 0, 2])
    command("sign-out")
    wait(10)
    log("signed out: \(path())")
    openSignOn()
    signIn()
    closeSheet(true)
    bothWays("signed-in-again", order: [3, 1, 4, 0, 2])
    XCTAssertEqual(failures, [])
  }

  func test2PlayingSignIn() {
    launch()
    command("play")
    wait(12)
    playing = true
    shot("playing")
    openSignOn()
    signIn()
    closeSheet(false)
    bothWays("signed-in-playing", order: [3, 1, 4, 0, 2])
    moving(size.width * 0.4, size.height - 107)
    wait(2)
    log("play bar after sign-in -> \(path().contains("NowPlaying:true") ? "OK" : "DEAD") | \(tail())")
    XCTAssertEqual(failures, [])
  }

  func test3NowPlaying() {
    launch()
    command("play")
    wait(12)
    let barY = size.height - 107
    func check(_ label: String, _ want: String) {
      let ok = path().contains(want)
      log("\(label) -> \(ok ? "OK" : "DEAD") | \(tail())")
      if !ok { failures.append(label) }
    }
    moving(size.width * 0.4, barY)
    wait(3)
    check("open bar", "NowPlaying:true")
    let q = all("Queue").map { $0.frame }.filter { $0.minY < size.height && $0.width > 36 }.first ?? .zero
    log("queue frame \(q)")
    shot("open")
    swipeDown()
    wait(3)
    for round in 1...3 {
      for delay in [0.0, 0.3] {
        still(size.width * 0.4, barY)
        wait(delay)
        moving(q.midX, q.midY)
        wait(1.5)
        check("queue \(delay)s after open #\(round)", "Queue:true")
        if path().contains("Queue:true") { still(size.width / 2, size.height * 0.08); wait(1.5) }
        swipeDown()
        wait(delay)
        moving(size.width * 0.4, barY)
        wait(1.5)
        check("bar \(delay)s after close #\(round)", "NowPlaying:true")
        swipeDown()
        wait(2.5)
        log("closed? \(path())")
      }
    }
    for round in 1...3 {
      point(size.width / 2, size.height * 0.6).press(
        forDuration: 0.05, thenDragTo: point(size.width / 2, size.height * 0.3), withVelocity: .fast, thenHoldForDuration: 0)
      wait(round == 1 ? 0.4 : 2)
      shot("scrolled-\(round)")
      moving(size.width * 0.4, size.height - 46)
      wait(1.5)
      check("bar after scrolling #\(round)", "NowPlaying:true")
      shot("scrolled-bar-\(round)")
      if path().contains("NowPlaying:true") { swipeDown(); wait(2.5) }
    }
    XCTAssertEqual(failures, [])
  }
}
