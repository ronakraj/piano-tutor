import UIKit
import WebKit
import CoreAudioKit

/// Hosts the web app and handles what the page asks of the iPad: MIDI, Bluetooth pairing, saving backup files, dialogs.
final class WebController: UIViewController, WKScriptMessageHandler, WKUIDelegate, WKNavigationDelegate {
    private var web: WKWebView!
    private let midi = MIDIBridge()
    static let scheme = "pianotutor"

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.97, green: 0.95, blue: 0.91, alpha: 1)

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()                       // progress is kept between launches
        config.mediaTypesRequiringUserActionForPlayback = []       // the metronome and "listen" can play sound
        config.allowsInlineMediaPlayback = true
        let root = Bundle.module.url(forResource: "web", withExtension: nil)!
        config.setURLSchemeHandler(LocalFiles(root: root), forURLScheme: Self.scheme)

        let ucc = config.userContentController
        ucc.add(self, name: "native")
        if let url = Bundle.module.url(forResource: "native-midi", withExtension: "js"),
           let js = try? String(contentsOf: url) {
            ucc.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }

        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.uiDelegate = self
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = view.backgroundColor
        web.scrollView.contentInsetAdjustmentBehavior = .never
        view.addSubview(web)

        midi.send = { [weak self] js in self?.web.evaluateJavaScript(js) }
        web.load(URLRequest(url: URL(string: "\(Self.scheme)://localhost/index.html")!))
    }

    // Messages from native-midi.js
    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let type = body["type"] as? String else { return }
        switch type {
        case "list":
            midi.publishPorts()
        case "send":
            let port = (body["port"] as? NSNumber)?.int32Value ?? 0
            let data = (body["data"] as? [NSNumber])?.map { $0.uint8Value } ?? []
            let delay = (body["delay"] as? NSNumber)?.doubleValue ?? 0
            midi.send(port: port, bytes: data, delayMs: delay)
        case "pair":
            showPairing()
        case "share":
            shareFile(name: body["name"] as? String ?? "piano-tutor-backup.json", text: body["text"] as? String ?? "")
        default: break
        }
    }

    /// Apple's Bluetooth MIDI screen: find "FP-10" and tap it.
    private func showPairing() {
        guard presentedViewController == nil else { return }
        let bt = CABTMIDICentralViewController()
        bt.navigationItem.rightBarButtonItem = UIBarButtonItem(systemItem: .done, primaryAction: UIAction { [weak self] _ in
            self?.dismiss(animated: true) { self?.midi.refresh() }
        })
        let nav = UINavigationController(rootViewController: bt)
        nav.modalPresentationStyle = .formSheet
        present(nav, animated: true)
    }

    /// Backup files: the share sheet, so the file can go to Files or iCloud Drive.
    private func shareFile(name: String, text: String) {
        let safe = name.replacingOccurrences(of: "/", with: "-")
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(safe)
        do { try text.write(to: url, atomically: true, encoding: .utf8) } catch { return }
        let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        sheet.popoverPresentationController?.permittedArrowDirections = []
        present(sheet, animated: true)
    }

    // Links to other websites open in Safari, not inside the app.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = action.request.url, url.scheme == "https" || url.scheme == "http", action.targetFrame?.isMainFrame != false {
            UIApplication.shared.open(url); decisionHandler(.cancel); return
        }
        decisionHandler(.allow)
    }

    // The page's confirm() and alert() boxes.
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        present(a, animated: true)
    }
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(a, animated: true)
    }
}

/// Serves the bundled web files at pianotutor://localhost/… so the page has a normal origin
/// (its security policy, saved progress and automatic backups all work as on the website).
final class LocalFiles: NSObject, WKURLSchemeHandler {
    private let root: URL
    init(root: URL) { self.root = root.standardizedFileURL }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            task.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: [:])!)
            task.didFinish(); return
        }
        let types = ["html": "text/html", "js": "text/javascript", "json": "application/json", "css": "text/css",
                     "svg": "image/svg+xml", "png": "image/png", "mp3": "audio/mpeg", "wav": "audio/wav"]
        let type = types[file.pathExtension.lowercased()] ?? "application/octet-stream"
        let headers = ["Content-Type": type + (type.hasPrefix("text") || type.hasSuffix("json") ? "; charset=utf-8" : ""),
                       "Content-Length": String(data.count), "Cache-Control": "no-cache"]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
