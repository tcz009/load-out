// pose IMAGE.. -> joints of a drawn game figure: body and hands, pixels from top left
import Foundation; import Vision; import ImageIO; import CoreGraphics
for p in CommandLine.arguments.dropFirst() {
  let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil)!, im = CGImageSourceCreateImageAtIndex(s, 0, nil)!, w = Double(im.width), h = Double(im.height)
  let b = VNDetectHumanBodyPoseRequest(), n = VNDetectHumanHandPoseRequest(); n.maximumHandCount = 2; b.usesCPUOnly = true; n.usesCPUOnly = true; try! VNImageRequestHandler(cgImage: im).perform([b, n])
  func flat<K>(_ d: [K: VNRecognizedPoint], _ f: (K) -> String) -> [String: [Double]] { var o: [String: [Double]] = [:]; for (k, v) in d where v.confidence > 0.1 { o[f(k)] = [(Double(v.location.x)*w).rounded(), ((1-Double(v.location.y))*h).rounded(), (Double(v.confidence)*100).rounded()/100] }; return o }
  var o: [String: Any] = ["file": p, "size": [w, h]]
  if let r = b.results?.first, let d = try? r.recognizedPoints(.all) { o["body"] = flat(d) { $0.rawValue.rawValue } }
  o["hands"] = (n.results ?? []).map { r in flat((try? r.recognizedPoints(.all)) ?? [:]) { $0.rawValue.rawValue } }
  print(String(data: try! JSONSerialization.data(withJSONObject: o, options: [.sortedKeys]), encoding: .utf8)!)
}
