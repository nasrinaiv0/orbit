import XCTest
final class WorkspaceTests: XCTestCase {
    func testNativeAppLinksMenu() {
        let app = XCUIApplication(); app.launch()
        let links = app.webViews.buttons.matching(NSPredicate(format: "label == %@", "App links"))
        let quick = links.firstMatch
        XCTAssertTrue(quick.waitForExistence(timeout: 30))
        XCTAssertEqual(links.count, 1, "Quick app links control must be unique")
        XCTAssertTrue(quick.isHittable)
        quick.tap()
        XCTAssertTrue(app.alerts["App links"].waitForExistence(timeout: 10))
        let screenshot = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); screenshot.name = "Orbit native app links"; screenshot.lifetime = .keepAlways; add(screenshot)
        app.alerts.buttons["Done"].tap()
    }
    func testBundledWorkspaceLoads() {
        let app = XCUIApplication(); app.launch()
        XCTAssertTrue(app.webViews.buttons["Universal Search"].waitForExistence(timeout: 30))
        XCTAssertTrue(app.webViews.buttons["Focus"].waitForExistence(timeout: 20), "TypeScript workspace did not initialize")
        let search = app.webViews.buttons["Universal Search"]
        if search.isHittable { search.tap(); XCTAssertTrue(app.webViews.textFields.firstMatch.waitForExistence(timeout: 10)) }
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); attachment.name = "Orbit workspace"; attachment.lifetime = .keepAlways; add(attachment)
    }
}
