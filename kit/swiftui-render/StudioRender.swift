// studio kit: draw real SwiftUI views offscreen to PNG. Compiled together with an app's own sources
// (see build.sh). The window is invisible (alpha 0) and never takes focus; nothing is screen-recorded.
import AppKit
import SwiftUI

/// Draws controls in their active (key window) state without becoming key.
final class StudioKeyWindow: NSWindow {
    override var isKeyWindow: Bool { true }
    override var isMainWindow: Bool { true }
}

enum Studio {
    /// Output directory for PNGs: the first command-line argument.
    static var outDir: String { CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "." }

    /// Pixels per point: STUDIO_SCALE env var, else `--scale N` in the arguments, else 3 (rule 12: punch-ins stay sharp).
    static var scale: CGFloat {
        let args = CommandLine.arguments
        if let i = args.firstIndex(of: "--scale"), i + 1 < args.count, let v = Double(args[i + 1]), v > 0 { return CGFloat(v) }
        if let e = ProcessInfo.processInfo.environment["STUDIO_SCALE"], let v = Double(e), v > 0 { return CGFloat(v) }
        return 3
    }

    /// Renders `view` at `width` pt (height: fixed, or the view's fitting height) in light or dark appearance.
    @MainActor
    static func render<V: View>(_ view: V, width: CGFloat, height: CGFloat? = nil, dark: Bool = false, _ name: String) {
        let host = NSHostingView(rootView: view.environment(\.colorScheme, dark ? .dark : .light))
        host.frame = NSRect(x: 0, y: 0, width: width, height: height ?? 100)
        if height == nil { host.frame.size.height = host.fittingSize.height }
        let win = StudioKeyWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
        win.appearance = NSAppearance(named: dark ? .darkAqua : .aqua)
        win.isOpaque = false
        win.backgroundColor = .clear
        win.alphaValue = 0
        win.ignoresMouseEvents = true
        win.contentView = host
        win.setFrameOrigin(.zero)
        win.orderFrontRegardless()
        RunLoop.main.run(until: Date().addingTimeInterval(0.25))
        host.layoutSubtreeIfNeeded()
        let k = scale
        let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int((host.bounds.width * k).rounded()),
                                   pixelsHigh: Int((host.bounds.height * k).rounded()), bitsPerSample: 8, samplesPerPixel: 4,
                                   hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
        rep.size = host.bounds.size   // points; pixels/points = scale, so the view is drawn at k x
        host.cacheDisplay(in: host.bounds, to: rep)
        try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(outDir)/\(name).png"))
        print(name, rep.pixelsWide, rep.pixelsHigh)
        win.orderOut(nil)
    }

    /// Runs `script` on the main actor inside a running NSApplication, then exits.
    static func run(_ script: @escaping @MainActor () -> Void) -> Never {
        let app = NSApplication.shared
        app.setActivationPolicy(.prohibited)
        DispatchQueue.main.async { MainActor.assumeIsolated { script(); exit(0) } }
        app.run()
        exit(0)
    }
}
