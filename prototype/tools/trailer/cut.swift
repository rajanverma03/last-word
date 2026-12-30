// Draws the trailer from a cutting list: real footage, crops that move, fades
// and titles. Then joins it with the finished sound. Usage: cut list.json sound.wav out.mp4
import AVFoundation
import CoreImage
import CoreText
import AppKit
struct Shot: Decodable { var file: String; var from, at, dur: Double; var crop: [[Double]]; var fadeIn, fadeOut: Double?; var dim: Double? }
struct Words: Decodable { var at, dur: Double; var text, font: String; var size, y: Double; var color: String; var track: Double?; var fadeIn, fadeOut, grow: Double? }
struct List: Decodable { var seconds: Double; var fonts: [String: String]; var shots: [Shot]; var words: [Words] }
let a = CommandLine.arguments, list = try JSONDecoder().decode(List.self, from: Data(contentsOf: URL(fileURLWithPath: a[1]))), W = 1920.0, H = 1080.0
let ci = CIContext(options: [.workingColorSpace: NSNull(), .outputColorSpace: NSNull(), .cacheIntermediates: false])
func smooth(_ x: Double) -> Double { let t = max(0, min(1, x)); return t * t * (3 - 2 * t) }
func level(_ t: Double, _ dur: Double, _ i: Double, _ o: Double) -> Double { min(i > 0 ? smooth(t / i) : 1, o > 0 ? smooth((dur - t) / o) : 1) }
final class Clip { let s: Shot, r: AVAssetReader, o: AVAssetReaderTrackOutput; var next: CMSampleBuffer?, held: CVPixelBuffer?
  init(_ s: Shot, _ asset: AVURLAsset, _ v: AVAssetTrack) throws { self.s = s; r = try AVAssetReader(asset: asset); r.timeRange = CMTimeRange(start: CMTime(seconds: max(0, s.from - 0.05), preferredTimescale: 6000), duration: CMTime(seconds: s.dur + 0.2, preferredTimescale: 6000)); o = AVAssetReaderTrackOutput(track: v, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]); r.add(o); r.startReading(); next = o.copyNextSampleBuffer() }
  func image(_ t: Double) -> CIImage? { let at = s.from + t; while let n = next, held == nil || CMSampleBufferGetPresentationTimeStamp(n).seconds <= at + 0.0083 { held = CMSampleBufferGetImageBuffer(n) ?? held; next = o.copyNextSampleBuffer() }
    guard let held else { return nil }; let im = CIImage(cvPixelBuffer: held, options: [.colorSpace: NSNull()]), k = im.extent.width / W, p = smooth(t / s.dur) * 0.6 + t / s.dur * 0.4, c0 = s.crop[0], c1 = s.crop.last!, x = c0[0] + (c1[0] - c0[0]) * p, y = c0[1] + (c1[1] - c0[1]) * p, w = c0[2] + (c1[2] - c0[2]) * p, h = w * 9 / 16
    let z = W / (w * k); var out = im.clampedToExtent().transformed(by: CGAffineTransform(translationX: -x * k, y: -(H - y - h) * k)).transformed(by: CGAffineTransform(scaleX: z, y: z), highQualityDownsample: true).cropped(to: CGRect(x: 0, y: 0, width: W, height: H))
    let e = level(t, s.dur, s.fadeIn ?? 0, s.fadeOut ?? 0) * (1 - (s.dim ?? 0)); if e < 1 { out = out.applyingFilter("CIColorMatrix", parameters: ["inputRVector": CIVector(x: e, y: 0, z: 0, w: 0), "inputGVector": CIVector(x: 0, y: e, z: 0, w: 0), "inputBVector": CIVector(x: 0, y: 0, z: e, w: 0)]) }; return out } }
func draw(_ w: Words) -> CIImage { let d = CTFontManagerCreateFontDescriptorsFromURL(URL(fileURLWithPath: list.fonts[w.font]!) as CFURL) as! [CTFontDescriptor], f = CTFontCreateWithFontDescriptor(d[0], w.size, nil), n = UInt32(w.color, radix: 16)!, track = w.track ?? 0
  let c = CGColor(srgbRed: Double(n >> 16 & 255) / 255, green: Double(n >> 8 & 255) / 255, blue: Double(n & 255) / 255, alpha: 1), line = CTLineCreateWithAttributedString(NSAttributedString(string: w.text, attributes: [.init(kCTFontAttributeName as String): f, .init(kCTForegroundColorAttributeName as String): c, .init(kCTKernAttributeName as String): track])), b = CTLineGetTypographicBounds(line, nil, nil, nil)
  let g = CGContext(data: nil, width: Int(W), height: Int(H), bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
  g.setShadow(offset: .zero, blur: 26, color: CGColor(gray: 0, alpha: 0.85)); g.textPosition = CGPoint(x: (W - b + track) / 2, y: H - w.y - CTFontGetCapHeight(f) / 2); CTLineDraw(line, g); return CIImage(cgImage: g.makeImage()!, options: [.colorSpace: NSNull()]) }
var assets: [String: (AVURLAsset, AVAssetTrack)] = [:]; for f in Set(list.shots.map(\.file)) { let x = AVURLAsset(url: URL(fileURLWithPath: f)); assets[f] = (x, try await x.loadTracks(withMediaType: .video).first!) }
let words = list.words.map { ($0, draw($0)) }
let out = URL(fileURLWithPath: a[3]); try? FileManager.default.removeItem(at: out)
let writer = try AVAssetWriter(outputURL: out, fileType: .mp4); writer.shouldOptimizeForNetworkUse = true
let color = [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2, AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2]
let vi = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: 1920, AVVideoHeightKey: 1080, AVVideoColorPropertiesKey: color, AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 20_000_000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoExpectedSourceFrameRateKey: 60, AVVideoMaxKeyFrameIntervalKey: 120]])
let ad = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: vi, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: 1920, kCVPixelBufferHeightKey as String: 1080, kCVPixelBufferMetalCompatibilityKey as String: true])
let sound = AVURLAsset(url: URL(fileURLWithPath: a[2])), sr = try AVAssetReader(asset: sound), so = AVAssetReaderTrackOutput(track: try await sound.loadTracks(withMediaType: .audio).first!, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM, AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsNonInterleaved: false, AVLinearPCMIsBigEndianKey: false]); sr.add(so); sr.startReading()
let ai = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 48000, AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: 256_000])
writer.add(vi); writer.add(ai); writer.startWriting(); writer.startSession(atSourceTime: .zero)
let total = Int((list.seconds * 60).rounded()), g = DispatchGroup(), black = CIImage(color: .black).cropped(to: CGRect(x: 0, y: 0, width: W, height: H)); var n = 0, fin = false, clips: [Int: Clip] = [:]
g.enter(); vi.requestMediaDataWhenReady(on: DispatchQueue(label: "v")) { while vi.isReadyForMoreMediaData && !fin { if n >= total { vi.markAsFinished(); fin = true; g.leave(); return }
  autoreleasepool { let t = Double(n) / 60; var im = black
    for (i, s) in list.shots.enumerated() { if t < s.at - 1e-6 || t >= s.at + s.dur - 1e-6 { clips[i] = nil; continue }; if clips[i] == nil { let x = assets[s.file]!; clips[i] = try! Clip(s, x.0, x.1) }
      if let f = clips[i]!.image(t - s.at) { im = clips.count > 1 && (s.fadeIn ?? 0) > 0 && im !== black ? f.applyingFilter("CIAdditionCompositing", parameters: [kCIInputBackgroundImageKey: im]) : f } }
    for (w, p) in words where t >= w.at && t < w.at + w.dur { let u = t - w.at, e = level(u, w.dur, w.fadeIn ?? 0.35, w.fadeOut ?? 0.35), z = 1 + (w.grow ?? 0.02) * u / w.dur
      let q = p.transformed(by: CGAffineTransform(translationX: -W/2, y: -(H - w.y)).concatenating(CGAffineTransform(scaleX: z, y: z)).concatenating(CGAffineTransform(translationX: W/2, y: H - w.y))).applyingFilter("CIColorMatrix", parameters: ["inputRVector": CIVector(x: e, y: 0, z: 0, w: 0), "inputGVector": CIVector(x: 0, y: e, z: 0, w: 0), "inputBVector": CIVector(x: 0, y: 0, z: e, w: 0), "inputAVector": CIVector(x: 0, y: 0, z: 0, w: e)]); im = q.composited(over: im) }
    var pb: CVPixelBuffer?; CVPixelBufferPoolCreatePixelBuffer(nil, ad.pixelBufferPool!, &pb); ci.render(im.cropped(to: black.extent), to: pb!, bounds: black.extent, colorSpace: nil); ad.append(pb!, withPresentationTime: CMTime(value: CMTimeValue(n), timescale: 60)) }; n += 1 } }
var af = false; g.enter(); ai.requestMediaDataWhenReady(on: DispatchQueue(label: "a")) { while ai.isReadyForMoreMediaData && !af { if let s = so.copyNextSampleBuffer() { ai.append(s) } else { ai.markAsFinished(); af = true; g.leave() } } }
await withCheckedContinuation { c in g.notify(queue: .global()) { c.resume() } }
await writer.finishWriting(); if writer.status != .completed { print(writer.error as Any); exit(1) }; print("\(n) frames, \(list.seconds) s")
