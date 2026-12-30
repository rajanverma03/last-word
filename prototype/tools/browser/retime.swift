// Puts the filmed pictures back on the sound's clock. Chrome's MP4 writer makes each
// picture about 0.16 ms too long, so the picture falls 1% behind the sound. That
// amount is taken off again, so that the two white marker pictures land where they were taken.
// Nothing is encoded again. Usage: swift retime.swift raw.mp4 first last out.mp4 (seconds)
import AVFoundation
let a = CommandLine.arguments, src = AVURLAsset(url: URL(fileURLWithPath: a[1])), first = Double(a[2])!, end = Double(a[3])!, out = URL(fileURLWithPath: a[4])
try? FileManager.default.removeItem(at: out)
let v = try await src.loadTracks(withMediaType: .video).first!, s = try await src.loadTracks(withMediaType: .audio).first!
var was: [Double] = []; do { let r = try AVAssetReader(asset: src), o = AVAssetReaderTrackOutput(track: v, outputSettings: nil); r.add(o); r.startReading(); while let b = o.copyNextSampleBuffer() { if CMSampleBufferGetNumSamples(b) > 0 { was.append(CMSampleBufferGetPresentationTimeStamp(b).seconds) } } }
func marker(_ from: Double, _ to: Double) throws -> Int { let r = try AVAssetReader(asset: src); r.timeRange = CMTimeRange(start: CMTime(seconds: max(0, from), preferredTimescale: 6000), end: CMTime(seconds: to, preferredTimescale: 6000)); let o = AVAssetReaderTrackOutput(track: v, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange]); r.add(o); r.startReading()
  var best = (0, -1.0); while let b = o.copyNextSampleBuffer() { guard let p = CMSampleBufferGetImageBuffer(b) else { continue }; CVPixelBufferLockBaseAddress(p, .readOnly); let q = CVPixelBufferGetBaseAddressOfPlane(p, 0)!.assumingMemoryBound(to: UInt8.self), n = CVPixelBufferGetBytesPerRowOfPlane(p, 0) * CVPixelBufferGetHeight(p); var sum = 0, k = 0; for i in stride(from: 0, to: n, by: 997) { sum += Int(q[i]); k += 1 }; CVPixelBufferUnlockBaseAddress(p, .readOnly); if sum / k > best.0 { best = (sum / k, CMSampleBufferGetPresentationTimeStamp(b).seconds) } }
  guard best.0 > 180 else { print("no marker picture between \(from) and \(to), brightest \(best.0)"); exit(3) }; return was.enumerated().min { abs($0.1 - best.1) < abs($1.1 - best.1) }!.0 }
let m0 = try marker(0, 3), m1 = try marker(was.last! - 4, was.last! + 1)
let extra = ((was[m1] - was[m0]) - (end - first)) / Double(m1 - m0), times = was.enumerated().map { first + $1 - was[m0] - Double($0 - m0) * extra }
let r = try AVAssetReader(asset: src), vo = AVAssetReaderTrackOutput(track: v, outputSettings: nil), ao = AVAssetReaderTrackOutput(track: s, outputSettings: nil); r.add(vo); r.add(ao); r.startReading()
let w = try AVAssetWriter(outputURL: out, fileType: .mp4), vi = AVAssetWriterInput(mediaType: .video, outputSettings: nil, sourceFormatHint: try await v.load(.formatDescriptions).first), ai = AVAssetWriterInput(mediaType: .audio, outputSettings: nil, sourceFormatHint: try await s.load(.formatDescriptions).first)
vi.mediaTimeScale = 60_000; w.add(vi); w.add(ai); w.startWriting(); w.startSession(atSourceTime: .zero)
let g = DispatchGroup(); var n = 0, last = -1.0, vd = false, ad = false
g.enter(); vi.requestMediaDataWhenReady(on: DispatchQueue(label: "v")) { while vi.isReadyForMoreMediaData && !vd { guard let b = vo.copyNextSampleBuffer() else { vi.markAsFinished(); vd = true; g.leave(); return }
  if CMSampleBufferGetNumSamples(b) == 0 { continue }; guard n < times.count else { n += 1; continue }
  let t = max(times[n], last + 0.002); n += 1; last = t; var i = CMSampleTimingInfo(duration: CMTime(value: 1000, timescale: 60_000), presentationTimeStamp: CMTime(seconds: max(0, t), preferredTimescale: 60_000), decodeTimeStamp: .invalid), c: CMSampleBuffer?
  CMSampleBufferCreateCopyWithNewTiming(allocator: nil, sampleBuffer: b, sampleTimingEntryCount: 1, sampleTimingArray: &i, sampleBufferOut: &c); vi.append(c!) } }
g.enter(); ai.requestMediaDataWhenReady(on: DispatchQueue(label: "a")) { while ai.isReadyForMoreMediaData && !ad { if let b = ao.copyNextSampleBuffer() { ai.append(b) } else { ai.markAsFinished(); ad = true; g.leave() } } }
await withCheckedContinuation { c in g.notify(queue: .global()) { c.resume() } }
await w.finishWriting(); if w.status != .completed { print(w.error as Any); exit(1) }
print(String(format: "%d pictures, %.3f ms taken off each", n, extra * 1000)); if abs(extra) > 0.0005 { exit(2) }
