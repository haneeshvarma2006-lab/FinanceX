import ExpoModulesCore
import ImageIO
import PDFKit
import Vision

private let maxPages = 60

private final class LockedException: Exception, @unchecked Sendable {
  override var code: String { "LOCKED" }
  override var reason: String { "This PDF needs a password" }
}

private final class UnreadableException: Exception, @unchecked Sendable {
  override var code: String { "UNREADABLE" }
  override var reason: String { "That file could not be opened" }
}

/// Reads statements and bills on the phone. No file is sent anywhere.
public class ReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("Reader")

    AsyncFunction("readPdf") { (url: URL, password: String?) -> [[[String: Any]]] in
      guard let document = PDFDocument(url: url) else { throw UnreadableException() }
      if document.isLocked && !document.unlock(withPassword: password ?? "") {
        throw LockedException()
      }
      return (0..<min(document.pageCount, maxPages)).map { index in
        document.page(at: index).map(wordsOn) ?? []
      }
    }

    AsyncFunction("readPhoto") { (url: URL) -> [[String: Any]] in
      guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
        let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
      else { throw UnreadableException() }
      let details = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any]
      let turned = (details?[kCGImagePropertyOrientation] as? UInt32)
        .flatMap(CGImagePropertyOrientation.init) ?? .up
      let sideways = turned.rawValue > 4
      let width = Double(sideways ? image.height : image.width)
      let height = Double(sideways ? image.width : image.height)

      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      // It is prices and names, which "corrected" spelling would change.
      request.usesLanguageCorrection = false
      try VNImageRequestHandler(cgImage: image, orientation: turned).perform([request])
      return (request.results ?? []).compactMap { line in
        guard let text = line.topCandidates(1).first?.string else { return nil }
        let corners = [line.topLeft, line.topRight, line.bottomRight, line.bottomLeft]
        return [
          "text": text,
          "corners": corners.flatMap { [Double($0.x) * width, (1 - Double($0.y)) * height] },
        ]
      }
    }

    AsyncFunction("readText") { (url: URL) -> String in
      String(decoding: try Data(contentsOf: url), as: UTF8.self)
    }

    // The pickers leave a copy in the app's own cache.
    AsyncFunction("forget") { (url: URL) in
      try FileManager.default.removeItem(at: url)
    }
  }
}

/// The page's words and where each is printed. `y` grows upwards.
private func wordsOn(_ page: PDFPage) -> [[String: Any]] {
  let text = (page.string ?? "") as NSString
  let word = try? NSRegularExpression(pattern: "\\S+")
  let found = word?.matches(in: text as String, range: NSRange(location: 0, length: text.length))
  return (found ?? []).compactMap { match in
    guard let bounds = page.selection(for: match.range)?.bounds(for: page) else { return nil }
    return [
      "text": text.substring(with: match.range),
      "x": Double(bounds.minX),
      "y": Double(bounds.minY),
      "width": Double(bounds.width),
      "height": Double(bounds.height),
    ]
  }
}
