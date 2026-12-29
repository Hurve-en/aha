import UIKit
import XCTest

/// Goes through the main screens like a person would, and saves a picture of each one.
/// It finds things by the words VoiceOver reads. A screen that doesn't appear fails the test.
final class WalkThrough: XCTestCase {
  @MainActor private var app: XCUIApplication { XCUIApplication(bundleIdentifier: "host.exp.Exponent") }

  @MainActor func testMainScreens() throws {
    openExpoGo()

    // The first screen waits for Expo Go to load the whole app.
    find("Meet somewhere fair for everyone", wait: 240)
    try save("1-home")

    button("Start a plan").tap()
    find("Who's coming?")
    chooseArea("Mango, Sample City", for: "you")
    let friends = [("Ana", "Coconut"), ("Ben", "Guava"), ("Carlo", "Papaya, Sample City")]
    for (index, (name, area)) in friends.enumerated() {
      button("Add a friend").tap()
      let field = app.textFields.matching(NSPredicate(format: "label == %@", "Friend's name")).element(boundBy: index)
      check(field, "the name field of \(name)", wait: 60)
      enter(name, into: field)
      field.typeText("\n")
      chooseArea(area, for: name)
    }
    try save("2-group")

    button("Choose what to do").tap()
    for (stop, position) in [("Malls", "1st"), ("Cafes", "2nd"), ("Games and activities", "3rd")] {
      find("\(stop), ").tap()
      find("\(stop), \(position) stop")
    }
    try save("3-choose")

    // Ben has the longest travel in the made-up answer.
    button("Find fair outings").tap()
    let fairest = button("1, fairest. Stop 1, Sample Mall. Stop 2, Sample Cafe. Stop 3, Sample Bowl")
    XCTAssertTrue(fairest.label.contains("49 minutes, Ben"), fairest.label)
    try save("4-results", mapFrom: 0.8)

    fairest.tap()
    find("Longest travel: about 49 minutes")
    find("Carlo, 33 minutes in total")
    try save("5-opened-outing")

    button("Show a bigger map").tap()
    button("Back to the list")
    try save("6-map", mapFrom: 0.4)
  }

  /// GitHub's Mac can be too busy to bring the app to the front in the time Xcode gives it. Only that may be tried again.
  @MainActor private func openExpoGo() {
    let end = Date().addingTimeInterval(240)
    XCTExpectFailure("Expo Go was slow to open", strict: false) {
      repeat { app.activate() } while !app.wait(for: .runningForeground, timeout: 20) && Date() < end
    }
    continueAfterFailure = false
    XCTAssertEqual(app.state, .runningForeground, "Expo Go didn't open")
  }

  @MainActor private func chooseArea(_ area: String, for person: String) {
    button("Choose an area for \(person)").tap()
    let search = app.textFields["Search areas"]
    check(search, "the area search", wait: 60)
    enter(area, into: search)
    button("\(area), ").tap()
    button("Area for \(person): \(area)")
  }

  /// One letter at a time, like a person. All at once, the app can still be busy with the first letter when the last one arrives.
  @MainActor private func enter(_ text: String, into field: XCUIElement) {
    field.tap()
    for end in text.indices {
      let typed = String(text[...end])
      field.typeText(String(text[end]))
      let isShown = XCTNSPredicateExpectation(predicate: NSPredicate(format: "value == %@", typed), object: field)
      if XCTWaiter().wait(for: [isShown], timeout: 30) != .completed {
        XCTFail("Typed “\(typed)”, but the field shows “\(field.value ?? "nothing")”")
      }
    }
  }

  /// The first thing whose VoiceOver words start with `words`.
  @MainActor @discardableResult private func find(_ words: String, wait: TimeInterval = 60) -> XCUIElement {
    let element = app.descendants(matching: .any).matching(startsWith(words)).firstMatch
    check(element, "“\(words)”", wait: wait)
    return element
  }

  /// Use this for a tap: the box around a button can have the same words, and its middle can be elsewhere.
  @MainActor @discardableResult private func button(_ words: String) -> XCUIElement {
    let element = app.buttons.matching(startsWith(words)).firstMatch
    check(element, "the button “\(words)”", wait: 60)
    return element
  }

  private func startsWith(_ words: String) -> NSPredicate {
    NSPredicate(format: "label BEGINSWITH %@", words)
  }

  @MainActor private func check(_ element: XCUIElement, _ name: String, wait: TimeInterval) {
    if element.waitForExistence(timeout: wait) { return }
    try? XCUIScreen.main.screenshot().pngRepresentation.write(to: folder().appendingPathComponent("failed.png"))
    try? app.debugDescription.write(to: folder().appendingPathComponent("failed.txt"), atomically: true, encoding: .utf8)
    XCTFail("Couldn't find \(name)")
  }

  /// With `mapFrom`, everything below that part of the screen is a map, and it must have drawn something.
  @MainActor private func save(_ name: String, mapFrom top: CGFloat? = nil) throws {
    // Long enough for a screen or sheet to stop moving.
    sleep(2)
    let isOpen = app.state == .runningForeground
    let messages = XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.count + app.alerts.count

    var picture = XCUIScreen.main.screenshot()
    var isDrawn = true
    if let top {
      let end = Date().addingTimeInterval(60)
      repeat {
        sleep(3)
        picture = XCUIScreen.main.screenshot()
        isDrawn = !isPlain(picture.image, from: top)
      } while !isDrawn && Date() < end
    }
    try picture.pngRepresentation.write(to: folder().appendingPathComponent("\(name).png"))
    XCTAssertTrue(isOpen, "Expo Go isn't open at \(name)")
    XCTAssertEqual(messages, 0, "A message covers \(name)")
    XCTAssertTrue(isDrawn, "The map in \(name) stayed empty")
  }

  /// Nearly one colour, as the map is before it loads.
  private func isPlain(_ image: UIImage, from top: CGFloat) -> Bool {
    guard let whole = image.cgImage else { return true }
    let start = CGFloat(whole.height) * top
    let area = CGRect(x: 0, y: start, width: CGFloat(whole.width), height: CGFloat(whole.height) - start)
    let side = 60
    guard let part = whole.cropping(to: area),
      let context = CGContext(
        data: nil, width: side, height: side, bitsPerComponent: 8, bytesPerRow: side * 4,
        space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue),
      let pixels = context.data?.bindMemory(to: UInt32.self, capacity: side * side)
    else { return true }
    context.interpolationQuality = .none
    context.draw(part, in: CGRect(x: 0, y: 0, width: side, height: side))

    // Without the last bits, so that nearly the same colour counts as the same.
    var counts: [UInt32: Int] = [:]
    for pixel in UnsafeBufferPointer(start: pixels, count: side * side) { counts[pixel & 0xF8F8_F8F8, default: 0] += 1 }
    return (counts.values.max() ?? 0) > side * side * 9 / 10
  }

  private func folder() -> URL {
    URL(fileURLWithPath: ProcessInfo.processInfo.environment["SCREENSHOTS"] ?? NSTemporaryDirectory())
  }
}
