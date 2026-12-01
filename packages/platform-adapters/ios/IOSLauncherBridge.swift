import Foundation
import UIKit

/// App-Store-Compliant iOS & iPadOS Platform Adapter.
/// - Respects Apple sandbox boundaries (no private APIs or unauthorized app enumeration).
/// - Uses Universal Links, allowlisted LSApplicationQueriesSchemes, and iPadOS UIWindowScene multitasking.
@MainActor
public final class IOSLauncherBridge {

    public init() {}

    public func canOpenScheme(_ urlString: String) -> Bool {
        guard let url = URL(string: urlString) else { return false }
        return UIApplication.shared.canOpenURL(url)
    }

    public func openUniversalOrDeepLink(_ urlString: String, completion: @escaping (Bool) -> Void) {
        guard let url = URL(string: urlString),
              let scheme = url.scheme?.lowercased(),
              ["https", "http", "shortcuts", "obsidian", "linear", "figma", "spotify"].contains(scheme) else {
            completion(false)
            return
        }
        UIApplication.shared.open(url, options: [.universalLinksOnly: false], completionHandler: completion)
    }

    public func supportsMultipleScenes() -> Bool {
        return UIApplication.shared.supportsMultipleScenes
    }
}
