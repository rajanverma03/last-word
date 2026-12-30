// Opens a finished video, decodes every frame and every audio sample, and
// reports what is really in it. Usage: probe video.mp4 [audio.f32]
import AVFoundation
let url = URL(fileURLWithPath: CommandLine.arguments[1]), asset = AVURLAsset(url: url)
func wait<T>(_ f: @escaping () async throws -> T) -> T { let s = DispatchSemaphore(value: 0); var r: T!; Task { r = try! await f(); s.signal() }; s.wait(); return r }
let v = wait { try await asset.loadTracks(withMediaType: .video) }.first!, au = wait { try await asset.loadTracks(withMediaType: .audio) }.first
let size = wait { try await v.load(.naturalSize) }, dur = wait { try await asset.load(.duration) }.seconds, rate = wait { try await v.load(.estimatedDataRate) }, playable = wait { try await asset.load(.isPlayable) }
let r = try AVAssetReader(asset: asset), vo = AVAssetReaderTrackOutput(track: v, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange]); vo.alwaysCopiesSampleData = false; r.add(vo); r.startReading()
var times: [Double] = [], black = 0.0, blackRun = 0.0, lastT = 0.0
while let s = vo.copyNextSampleBuffer() { let t = CMSampleBufferGetPresentationTimeStamp(s).seconds; times.append(t)
  if let p = CMSampleBufferGetImageBuffer(s) { CVPixelBufferLockBaseAddress(p, .readOnly); let b = CVPixelBufferGetBaseAddressOfPlane(p, 0)!.assumingMemoryBound(to: UInt8.self), st = CVPixelBufferGetBytesPerRowOfPlane(p, 0), h = CVPixelBufferGetHeight(p), w = CVPixelBufferGetWidth(p); var m: UInt8 = 0; for y in stride(from: 0, to: h, by: 40) { for x in stride(from: 0, to: w, by: 40) { m = max(m, b[y*st+x]) } }; CVPixelBufferUnlockBaseAddress(p, .readOnly); if m < 24 { blackRun += t - lastT; black = max(black, blackRun) } else { blackRun = 0 } }
  lastT = t }
times.sort(); let gaps = zip(times.dropFirst(), times).map { ($0 - $1) * 1000 }.sorted()
var out: [String: Any] = ["playable": playable, "seconds": (dur*100).rounded()/100, "width": size.width, "height": size.height, "frames": times.count, "fps": (Double(times.count)/dur*100).rounded()/100, "frameGapMedianMs": (gaps[gaps.count/2]*10).rounded()/10, "frameGapMaxMs": (gaps.last!*10).rounded()/10, "framesLate25ms": gaps.filter { $0 > 25 }.count, "videoMbps": Double(rate/1e5).rounded()/10, "longestBlackS": (black*10).rounded()/10, "decodeError": r.error.map { "\($0)" } ?? "none"]
if let au { let ar = try AVAssetReader(asset: asset), ao = AVAssetReaderTrackOutput(track: au, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM, AVLinearPCMBitDepthKey: 32, AVLinearPCMIsFloatKey: true, AVLinearPCMIsNonInterleaved: false, AVLinearPCMIsBigEndianKey: false, AVSampleRateKey: 48000, AVNumberOfChannelsKey: 2]); ar.add(ao); ar.startReading()
  var pcm = Data(), start: Double? = nil
  while let s = ao.copyNextSampleBuffer() { start = start ?? CMSampleBufferGetPresentationTimeStamp(s).seconds; if let bb = CMSampleBufferGetDataBuffer(s) { let n = CMBlockBufferGetDataLength(bb); var d = Data(count: n); d.withUnsafeMutableBytes { _ = CMBlockBufferCopyDataBytes(bb, atOffset: 0, dataLength: n, destination: $0.baseAddress!) }; pcm.append(d) } }
  pcm.withUnsafeBytes { raw in let x = raw.bindMemory(to: Float.self); var peak: Float = 0, sum = 0.0, clipped = 0, quiet = 0, longest = 0; for i in stride(from: 0, to: x.count - 1, by: 2) { let m = max(abs(x[i]), abs(x[i+1])); peak = max(peak, m); sum += Double(m*m); if m >= 0.999 { clipped += 1 }; if m < 0.0003 { quiet += 1; longest = max(longest, quiet) } else { quiet = 0 } }
    out["audioSeconds"] = (Double(x.count)/96000*100).rounded()/100; out["audioStart"] = start ?? -1; out["audioPeakDb"] = (200*log10(Double(peak))).rounded()/10; out["audioRmsDb"] = (100*log10(sum/Double(x.count/2))).rounded()/10; out["audioClippedSamples"] = clipped; out["audioLongestSilenceS"] = (Double(longest)/48000*100).rounded()/100 }
  if CommandLine.arguments.count > 2 { try pcm.write(to: URL(fileURLWithPath: CommandLine.arguments[2])) }
} else { out["audio"] = "NO AUDIO TRACK" }
print(String(data: try JSONSerialization.data(withJSONObject: out, options: [.prettyPrinted, .sortedKeys]), encoding: .utf8)!)
