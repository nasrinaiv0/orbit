import XCTest
final class WorkspaceTests: XCTestCase {
    func testBundledWorkspaceLoads() {
        let app = XCUIApplication(); app.launch()
        XCTAssertTrue(app.webViews.buttons["Universal Search"].waitForExistence(timeout: 30))
        XCTAssertTrue(app.webViews.buttons["Focus"].waitForExistence(timeout: 20), "TypeScript workspace did not initialize")
        let search = app.webViews.buttons["Universal Search"]
        if search.isHittable { search.tap(); XCTAssertTrue(app.webViews.textFields.firstMatch.waitForExistence(timeout: 10)) }
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); attachment.name = "Orbit workspace"; attachment.lifetime = .keepAlways; add(attachment)
    }
}
