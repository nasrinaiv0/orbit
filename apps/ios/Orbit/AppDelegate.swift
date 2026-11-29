import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = WorkspaceController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
}

final class WorkspaceAssets: NSObject, WKURLSchemeHandler {
    private let root = Bundle.main.bundleURL.appendingPathComponent("Workspace", isDirectory: true).standardizedFileURL
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.scheme == "orbit-local", url.host == "localhost", url.user == nil, url.password == nil,
              task.request.httpMethod == "GET" else { task.didFailWithError(URLError(.badURL)); return }
        let file = root.appendingPathComponent(String(url.path.dropFirst())).standardizedFileURL.resolvingSymlinksInPath()
        guard file.path.hasPrefix(root.resolvingSymlinksInPath().path + "/"), let data = try? Data(contentsOf: file) else { task.didFailWithError(URLError(.fileDoesNotExist)); return }
        let types = ["html":"text/html", "js":"text/javascript", "css":"text/css", "json":"application/json", "svg":"image/svg+xml"]
        guard let mime = types[file.pathExtension] else { task.didFailWithError(URLError(.unsupportedURL)); return }
        task.didReceive(URLResponse(url: url, mimeType: mime, expectedContentLength: data.count, textEncodingName: "utf-8"))
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class WorkspaceController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    private let entry = URL(string: "orbit-local://localhost/apps/web/index.html")!
    private var workspace: WKWebView!
    private let assets = WorkspaceAssets()
    private lazy var appLinks = InstalledAppLinks(host: self)
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 16/255, green: 19/255, blue: 27/255, alpha: 1)
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(assets, forURLScheme: "orbit-local")
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        config.userContentController.add(WeakMessageHandler(self), name: "orbitNative")
        workspace = WKWebView(frame: .zero, configuration: config)
        workspace.navigationDelegate = self
        workspace.uiDelegate = self
        workspace.translatesAutoresizingMaskIntoConstraints = false
        workspace.isOpaque = false
        workspace.backgroundColor = view.backgroundColor
        view.addSubview(workspace)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([workspace.topAnchor.constraint(equalTo: safe.topAnchor), workspace.bottomAnchor.constraint(equalTo: safe.bottomAnchor), workspace.leadingAnchor.constraint(equalTo: safe.leadingAnchor), workspace.trailingAnchor.constraint(equalTo: safe.trailingAnchor)])
        workspace.load(URLRequest(url: entry))
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, let target = action.targetFrame else { decisionHandler(.cancel); return }
        if target.isMainFrame { decisionHandler(url == entry ? .allow : .cancel) }
        else { decisionHandler(url.scheme == "https" || url.absoluteString == "about:blank" ? .allow : .cancel) }
    }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "orbitNative", message.frameInfo.isMainFrame, message.frameInfo.request.url == entry, workspace.url == entry,
              let raw = message.body as? String, raw.utf8.count <= 8192, let data = raw.data(using: .utf8),
              let object = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return }
        switch object["action"] as? String {
        case "open": if let value = object["url"] as? String { openExternal(value) }
        case "pickInstalledApps": appLinks.show()
        default: break
        }
    }
    private func openExternal(_ raw: String) {
        guard !raw.isEmpty, raw.utf8.count <= 4096, !raw.unicodeScalars.contains(where: { CharacterSet.controlCharacters.contains($0) || $0 == "\\" }),
              let url = URL(string: raw), let scheme = url.scheme?.lowercased(), ["https","http","shortcuts","obsidian","linear","figma","spotify","mailto","tel"].contains(scheme) else { return }
        if ["https","http"].contains(scheme) && (url.host?.isEmpty != false || url.user != nil || url.password != nil) { return }
        UIApplication.shared.open(url, options: [:]) { [weak self] success in
            if !success { let alert = UIAlertController(title: "Cannot open link", message: "No compatible app is available.", preferredStyle: .alert); alert.addAction(UIAlertAction(title: "OK", style: .default)); self?.present(alert, animated: true) }
        }
    }
}
private final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    weak var delegate: WKScriptMessageHandler?
    init(_ delegate: WKScriptMessageHandler) { self.delegate = delegate }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) { delegate?.userContentController(controller, didReceive: message) }
}
