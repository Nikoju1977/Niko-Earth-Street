import UIKit
import WebKit
import ARKit
import RealityKit
import AVFoundation
import Metal
import simd

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let w = UIWindow(frame: UIScreen.main.bounds)
        w.rootViewController = GameController()
        w.makeKeyAndVisible()
        window = w
        return true
    }
}

// Only the exact first-party game page may request the native scanner.
// No camera access on launch; the web UI and system permission are required.
final class GameController: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
    private let gameURL = URL(string: "https://nikoju1977.github.io/Niko-Earth-Street/")!
    private var web: WKWebView!
    private var scanning = false
    private func trusted(_ url: URL?) -> Bool {
        guard let u = url else { return false }
        return u.scheme == "https" && u.host == gameURL.host &&
            (u.port == nil || u.port == 443) && u.path == gameURL.path
    }
    override func viewDidLoad() {
        super.viewDidLoad()
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.add(self, name: "nikoLidar")
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.translatesAutoresizingMaskIntoConstraints = false
        view.backgroundColor = .black
        view.addSubview(web)
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            web.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])
        web.load(URLRequest(url: gameURL))
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        // Block main-frame navigation outside the game, including popup navigations.
        if action.targetFrame?.isMainFrame == false { decisionHandler(.cancel); return }
        if trusted(action.request.url) { decisionHandler(.allow); return }
        decisionHandler(.cancel)
    }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "nikoLidar", message.frameInfo.isMainFrame,
              trusted(message.frameInfo.request.url), trusted(web.url),
              message.body as? String == "scan", !scanning else { return }
        guard ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh) else {
            cancel("Ce téléphone ne prend pas en charge le maillage LiDAR."); return
        }
        let alert = UIAlertController(title: "Scanner le décor réel",
            message: "Autorisez-vous la capture des surfaces et leur import dans le jeu ? Le maillage sera accessible au code du site NIKO chargé dans cette application. Aucune photo ni position GPS ne sera transmise par ce scanner.",
            preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Annuler", style: .cancel) { [weak self] _ in self?.cancel(nil) })
        alert.addAction(UIAlertAction(title: "Scanner", style: .default) { [weak self] _ in self?.authorizeCamera() })
        present(alert, animated: true)
    }
    private func authorizeCamera() {
        AVCaptureDevice.requestAccess(for: .video) { [weak self] granted in
            DispatchQueue.main.async {
                guard let self = self else { return }
                guard granted else { self.cancel("Accès caméra refusé."); return }
                guard self.trusted(self.web.url), !self.scanning else { self.cancel(nil); return }
                self.scanning = true
                let scanner = LidarController()
                scanner.modalPresentationStyle = .fullScreen
                scanner.finished = { [weak self] data in
                    guard let self = self else { return }
                    self.dismiss(animated: true) {
                        self.scanning = false
                        guard let data = data else { self.cancel(nil); return }
                        self.deliver(data)
                    }
                }
                self.present(scanner, animated: true)
            }
        }
    }
    private func cancel(_ reason: String?) {
        if trusted(web.url) {
            web.evaluateJavaScript("window.dispatchEvent(new Event('niko-lidar-cancel'))", completionHandler: nil)
        }
        if let reason = reason { notice(reason) }
    }
    private func notice(_ message: String) {
        let a = UIAlertController(title: "Reality Engine", message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default))
        present(a, animated: true)
    }
    private func deliver(_ data: Data) {
        guard trusted(web.url), data.count <= 8 * 1024 * 1024 else { cancel("Import indisponible."); return }
        web.callAsyncJavaScript(
            "return typeof window.nikoAcceptLidar === 'function' && window.nikoAcceptLidar(payload) === true;",
            arguments: ["payload": data.base64EncodedString()], in: nil, in: .page) { [weak self] result in
                DispatchQueue.main.async {
                    guard let self = self else { return }
                    switch result {
                    case .success(let value) where (value as? Bool) == true:
                        self.notice("Maillage importé. Touchez « Visiter le scan natif ».")
                    default:
                        self.cancel("Le jeu n’a pas accepté le relevé. Vérifiez la version du jeu et le consentement.")
                    }
                }
        }
    }
}

// The system reconstructs and updates real ARMeshAnchor geometry during the session.
// No synthetic surfaces, no camera photo storage, no GPS.
final class LidarController: UIViewController {
    var finished: ((Data?) -> Void)?
    private let ar = ARView(frame: .zero, cameraMode: .ar, automaticallyConfigureSession: false)
    private let status = UILabel()
    private let save = UIButton(type: .system)
    private var timer: Timer?
    private var done = false
    override func viewDidLoad() {
        super.viewDidLoad()
        ar.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(ar)
        status.textColor = .white
        status.backgroundColor = UIColor.black.withAlphaComponent(0.7)
        status.numberOfLines = 0
        status.textAlignment = .center
        status.text = "Déplacez-vous lentement autour du décor."
        save.setTitle("Importer le maillage", for: .normal)
        save.isEnabled = false
        save.addTarget(self, action: #selector(exportMeasuredMesh), for: .touchUpInside)
        let cancel = UIButton(type: .system)
        cancel.setTitle("Annuler", for: .normal)
        cancel.addTarget(self, action: #selector(closeScan), for: .touchUpInside)
        let controls = UIStackView(arrangedSubviews: [status, save, cancel])
        controls.axis = .vertical
        controls.spacing = 12
        controls.backgroundColor = .systemBackground
        controls.layoutMargins = UIEdgeInsets(top: 12, left: 12, bottom: 12, right: 12)
        controls.isLayoutMarginsRelativeArrangement = true
        controls.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(controls)
        NSLayoutConstraint.activate([
            ar.topAnchor.constraint(equalTo: view.topAnchor), ar.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            ar.leadingAnchor.constraint(equalTo: view.leadingAnchor), ar.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            controls.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor),
            controls.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor),
            controls.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor)
        ])
        let config = ARWorldTrackingConfiguration()
        config.sceneReconstruction = .mesh
        config.worldAlignment = .gravity
        ar.debugOptions.insert(.showSceneUnderstanding)
        ar.session.run(config, options: [.resetTracking, .removeExistingAnchors])
        timer = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { [weak self] _ in self?.refresh() }
    }
    private func refresh() {
        guard let frame = ar.session.currentFrame else { return }
        let anchors = frame.anchors.compactMap { $0 as? ARMeshAnchor }
        let n = anchors.reduce(0) { $0 + $1.geometry.vertices.count }
        let f = anchors.reduce(0) { $0 + $1.geometry.faces.count }
        if case .normal = frame.camera.trackingState {
            status.text = "\(n) sommets mesurés · \(f) triangles · suivi normal"
            save.isEnabled = n >= 3 && f > 0
        } else {
            status.text = "Suivi limité. Ralentissez et éclairez la scène."
            save.isEnabled = false
        }
    }
    @objc private func closeScan() { complete(nil) }
    @objc private func exportMeasuredMesh() {
        guard let frame = ar.session.currentFrame, case .normal = frame.camera.trackingState else { return }
        do {
            let data = try MeshPLY.encode(frame.anchors.compactMap { $0 as? ARMeshAnchor })
            complete(data)
        } catch {
            status.text = error.localizedDescription
        }
    }
    private func complete(_ data: Data?) {
        guard !done else { return }
        done = true
        timer?.invalidate()
        ar.session.pause()
        finished?(data)
    }
    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        timer?.invalidate()
        ar.session.pause()
    }
}

enum MeshPLY {
    enum Failure: LocalizedError {
        case empty, tooLarge, invalid
        var errorDescription: String? {
            switch self {
            case .empty: return "Aucune surface triangulée mesurée."
            case .tooLarge: return "Relevé trop volumineux : recommencez avec une zone plus petite (60 000 sommets / 120 000 triangles)."
            case .invalid: return "Le maillage contient une géométrie invalide."
            }
        }
    }
    static func encode(_ anchors: [ARMeshAnchor]) throws -> Data {
        // ARKit coordinate space is Y-up, in meters. Preserve anchor transforms.
        let count = anchors.reduce(0) { $0 + $1.geometry.vertices.count }
        let faces = anchors.reduce(0) { $0 + $1.geometry.faces.count }
        guard count >= 3, faces > 0 else { throw Failure.empty }
        guard count <= 60_000, faces <= 120_000 else { throw Failure.tooLarge }
        let header = "ply\nformat binary_little_endian 1.0\nelement vertex \(count)\nproperty float x\nproperty float y\nproperty float z\nelement face \(faces)\nproperty list uchar int vertex_indices\nend_header\n"
        var data = Data(header.utf8)
        data.reserveCapacity(data.count + count * 12 + faces * 13)
        func append(_ v: UInt32) {
            var n = v.littleEndian
            withUnsafeBytes(of: &n) { data.append(contentsOf: $0) }
        }
        for a in anchors {
            let source = a.geometry.vertices
            guard source.format == .float3, source.stride >= 12 else { throw Failure.invalid }
            for i in 0..<source.count {
                let ptr = source.buffer.contents().advanced(by: source.offset + i * source.stride)
                let xyz = SIMD4<Float>(ptr.load(as: Float.self), ptr.load(fromByteOffset: 4, as: Float.self), ptr.load(fromByteOffset: 8, as: Float.self), 1)
                let p = a.transform * xyz
                guard p.x.isFinite, p.y.isFinite, p.z.isFinite else { throw Failure.invalid }
                append(p.x.bitPattern); append(p.y.bitPattern); append(p.z.bitPattern)
            }
        }
        var base = 0
        for a in anchors {
            let g = a.geometry.faces
            guard g.indexCountPerPrimitive == 3, [2,4].contains(g.bytesPerIndex) else { throw Failure.invalid }
            for f in 0..<g.count {
                var ids: [Int] = []
                for j in 0..<3 {
                    let ptr = g.buffer.contents().advanced(by: (f * 3 + j) * g.bytesPerIndex)
                    let i = g.bytesPerIndex == 2 ? Int(ptr.load(as: UInt16.self)) : Int(ptr.load(as: UInt32.self))
                    guard i < a.geometry.vertices.count else { throw Failure.invalid }
                    ids.append(i)
                }
                guard Set(ids).count == 3 else { throw Failure.invalid }
                data.append(3)
                for i in ids { append(UInt32(base + i)) }
            }
            base += a.geometry.vertices.count
        }
        return data
    }
}
