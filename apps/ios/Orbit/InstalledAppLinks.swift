import UIKit

/// iOS exposes declared link handlers, not an installed-app inventory.
/// Save only user-entered universal links on this device; never send links to a server.
final class InstalledAppLinks {
    private weak var host: UIViewController?
    private let handlers = ["shortcuts", "obsidian", "linear", "figma", "spotify"]
    private let key = "orbit.savedAppLinks.v1"
    private var saved: [String] { Array((UserDefaults.standard.stringArray(forKey: key) ?? []).prefix(30)) }
    init(host: UIViewController) { self.host = host }
    private func safeURL(_ raw: String) -> URL? {
        guard raw.utf8.count <= 2048, !raw.unicodeScalars.contains(where: { CharacterSet.controlCharacters.contains($0) || $0 == "\\" }),
              let parts = URLComponents(string: raw), let scheme = parts.scheme?.lowercased(), parts.user == nil, parts.password == nil else { return nil }
        if scheme == "https" { guard let host = parts.host, !host.isEmpty else { return nil } }
        else { guard handlers.contains(scheme) else { return nil } }
        return parts.url
    }
    private func present(_ menu: UIAlertController) {
        guard let host = host else { return }
        if let current = host.presentedViewController {
            guard current is UIAlertController else { return }
            current.dismiss(animated: true) { [weak host] in host?.present(menu, animated: true) }
        } else { host.present(menu, animated: true) }
    }
    private func alert(_ title: String, _ message: String) {
        let alert = UIAlertController(title: title, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default)); present(alert)
    }
    private func open(_ raw: String, save: Bool = false) {
        guard let url = safeURL(raw) else { alert("Invalid app link", "Use an HTTPS universal link or a supported app URL scheme."); return }
        let universal = url.scheme?.lowercased() == "https"
        if !universal && !UIApplication.shared.canOpenURL(url) { alert("No link handler", "Install an app that supports this link first."); return }
        let options: [UIApplication.OpenExternalURLOptionsKey: Any] = universal ? [.universalLinksOnly: true] : [:]
        UIApplication.shared.open(url, options: options) { [weak self] success in
            guard let self = self else { return }
            if success && save {
                var links = self.saved
                if !links.contains(url.absoluteString) && links.count < 30 { links.append(url.absoluteString); UserDefaults.standard.set(links, forKey: self.key) }
            }
            if !success { self.alert("App unavailable", "No installed app accepted this link. Orbit did not open a website instead.") }
        }
    }
    func show() {
        guard let host = host, host.presentedViewController == nil else { return }
        let menu = UIAlertController(title: "App links", message: "iOS does not expose a full app list. Open available link handlers or save an app's universal link.", preferredStyle: .alert)
        for scheme in handlers {
            let raw = scheme + "://"
            if let url = safeURL(raw), UIApplication.shared.canOpenURL(url) {
                menu.addAction(UIAlertAction(title: "Open \(scheme) link handler", style: .default) { [weak self] _ in self?.open(raw) })
            }
        }
        if !saved.isEmpty { menu.addAction(UIAlertAction(title: "Saved app links (\(saved.count))", style: .default) { [weak self] _ in self?.showSaved() }) }
        menu.addAction(UIAlertAction(title: "Add app link", style: .default) { [weak self] _ in self?.addLink() })
        menu.addAction(UIAlertAction(title: "Done", style: .cancel)); present(menu)
    }
    private func addLink() {
        guard host != nil else { return }
        let menu = UIAlertController(title: "Add app link", message: "Paste an app's HTTPS universal link or supported URL scheme. It is saved only if an installed app opens it.", preferredStyle: .alert)
        menu.addTextField { $0.placeholder = "https://…"; $0.keyboardType = .URL; $0.autocapitalizationType = .none; $0.autocorrectionType = .no }
        menu.addAction(UIAlertAction(title: "Open and save", style: .default) { [weak self, weak menu] _ in self?.open(menu?.textFields?.first?.text ?? "", save: true) })
        menu.addAction(UIAlertAction(title: "Cancel", style: .cancel)); present(menu)
    }
    private func showSaved() {
        guard host != nil else { return }
        let menu = UIAlertController(title: "Saved app links", message: "Choose a saved link to open or remove it.", preferredStyle: .alert)
        for raw in saved { let label = safeURL(raw)?.host ?? safeURL(raw)?.scheme ?? "App link"; menu.addAction(UIAlertAction(title: String(label.prefix(80)), style: .default) { [weak self] _ in self?.manage(raw) }) }
        menu.addAction(UIAlertAction(title: "Done", style: .cancel)); present(menu)
    }
    private func manage(_ raw: String) {
        guard host != nil else { return }
        let menu = UIAlertController(title: "App link", message: String(raw.prefix(150)), preferredStyle: .alert)
        menu.addAction(UIAlertAction(title: "Open installed app", style: .default) { [weak self] _ in self?.open(raw) })
        menu.addAction(UIAlertAction(title: "Remove", style: .destructive) { [weak self] _ in guard let self = self else { return }; UserDefaults.standard.set(self.saved.filter { $0 != raw }, forKey: self.key) })
        menu.addAction(UIAlertAction(title: "Cancel", style: .cancel)); present(menu)
    }
}
