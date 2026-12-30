// face IMAGE.. -> json lines: outline points of a drawn game face (eyes, brows, nose, lips, contour, pupils), pixels from top left
import Foundation; import Vision; import ImageIO; import CoreGraphics
for p in CommandLine.arguments.dropFirst() {
  guard let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil), let im = CGImageSourceCreateImageAtIndex(s, 0, nil) else { print("{}"); continue }
  let r = VNDetectFaceLandmarksRequest(); r.constellation = .constellation76Points
  try! VNImageRequestHandler(cgImage: im).perform([r]); var o: [String: Any] = ["file": p, "size": [im.width, im.height]]
  if let f = (r.results ?? []).max(by: { $0.boundingBox.width < $1.boundingBox.width }), let l = f.landmarks {
    let sz = CGSize(width: im.width, height: im.height)
    for (k, g) in [("leftEye", l.leftEye), ("rightEye", l.rightEye), ("leftBrow", l.leftEyebrow), ("rightBrow", l.rightEyebrow), ("nose", l.nose), ("crest", l.noseCrest), ("outer", l.outerLips), ("inner", l.innerLips), ("contour", l.faceContour), ("lp", l.leftPupil), ("rp", l.rightPupil)] {
      if let g = g { o[k] = g.pointsInImage(imageSize: sz).map { [Double($0.x).rounded(), (Double(im.height) - Double($0.y)).rounded()] } } }
    o["confidence"] = f.confidence; o["roll"] = f.roll }
  print(String(data: try! JSONSerialization.data(withJSONObject: o, options: [.sortedKeys]), encoding: .utf8)!)
}
