// Numbered pictures and a sound to an iPhone-ready film (H.264 and AAC), with the Mac's own encoder.
// swiftc -O film.swift -o film && ./film FRAMES_DIR FRAMES_PER_SECOND SOUND.wav OUT.mp4
import AVFoundation
import ImageIO

let a = CommandLine.arguments, dir = URL(fileURLWithPath: a[1]), fps = Int32(a[2])!, sound = AVURLAsset(url: URL(fileURLWithPath: a[3])), out = URL(fileURLWithPath: a[4])
let files = try FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil).filter { $0.pathExtension == "jpg" }.sorted { $0.lastPathComponent < $1.lastPathComponent }
func picture(_ u: URL) -> CGImage { CGImageSourceCreateImageAtIndex(CGImageSourceCreateWithURL(u as CFURL, nil)!, 0, nil)! }
let first = picture(files[0]), w = first.width / 2 * 2, h = first.height / 2 * 2
let writer = try AVAssetWriter(outputURL: out, fileType: .mp4); writer.shouldOptimizeForNetworkUse = true
let video = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: w, AVVideoHeightKey: h, AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 6_000_000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel]])
let pixels = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: video, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: w, kCVPixelBufferHeightKey as String: h])
let voice = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 48000, AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 128_000])
writer.add(video); writer.add(voice)
let track = try await sound.loadTracks(withMediaType: .audio)[0], reader = try AVAssetReader(asset: sound), samples = AVAssetReaderTrackOutput(track: track, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: 48000, AVNumberOfChannelsKey: 1, AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false, AVLinearPCMIsNonInterleaved: false])
reader.add(samples); reader.startReading(); writer.startWriting(); writer.startSession(atSourceTime: .zero)
var frame = 0, talking = true
while frame < files.count || talking {
  var idle = true
  if talking && voice.isReadyForMoreMediaData { idle = false; if let s = samples.copyNextSampleBuffer() { voice.append(s) } else { voice.markAsFinished(); talking = false } }
  if frame < files.count && video.isReadyForMoreMediaData {
    idle = false
    try autoreleasepool {
      var b: CVPixelBuffer?; CVPixelBufferPoolCreatePixelBuffer(nil, pixels.pixelBufferPool!, &b); CVPixelBufferLockBaseAddress(b!, [])
      let c = CGContext(data: CVPixelBufferGetBaseAddress(b!), width: w, height: h, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(b!), space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
      c.draw(picture(files[frame]), in: CGRect(x: 0, y: 0, width: w, height: h)); CVPixelBufferUnlockBaseAddress(b!, [])
      if !pixels.append(b!, withPresentationTime: CMTime(value: CMTimeValue(frame), timescale: fps)) { print("failed", writer.error as Any); exit(1) }
    }
    frame += 1; if frame == files.count { video.markAsFinished() }
  }
  if idle { try await Task.sleep(nanoseconds: 2_000_000) }
}
await writer.finishWriting(); if writer.status != .completed { print("failed", writer.error as Any); exit(1) }
print("film", w, h, files.count, "frames")
