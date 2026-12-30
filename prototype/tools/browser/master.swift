// Turns a raw recording into an even 60 frames a second, 1920 x 1080, H.264 and
// AAC, ready to play while it downloads. Changes no picture and no sound level.
// Usage: swift master.swift raw.mp4 out.mp4 [from] [to] (seconds)
import AVFoundation
let a = CommandLine.arguments, src = AVURLAsset(url: URL(fileURLWithPath: a[1])), out = URL(fileURLWithPath: a[2]), skip = a.count > 3 ? Double(a[3])! : 0, until = a.count > 4 ? Double(a[4])! : 1e9
try? FileManager.default.removeItem(at: out)
let v = try await src.loadTracks(withMediaType: .video).first!, s = try await src.loadTracks(withMediaType: .audio).first!, dur = min(try await src.load(.duration), CMTime(seconds: until, preferredTimescale: 48000))
let r = try AVAssetReader(asset: src); r.timeRange = CMTimeRange(start: CMTime(seconds: skip, preferredTimescale: 48000), end: dur)
let vo = AVAssetReaderTrackOutput(track: v, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange])
let ao = AVAssetReaderTrackOutput(track: s, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM, AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsNonInterleaved: false, AVLinearPCMIsBigEndianKey: false, AVSampleRateKey: 48000, AVNumberOfChannelsKey: 2])
r.add(vo); r.add(ao); r.startReading()
let w = try AVAssetWriter(outputURL: out, fileType: .mp4); w.shouldOptimizeForNetworkUse = true
let color = [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2, AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2]
let vi = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: 1920, AVVideoHeightKey: 1080, AVVideoColorPropertiesKey: color, AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 14_000_000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoExpectedSourceFrameRateKey: 60, AVVideoMaxKeyFrameIntervalKey: 120]])
let ai = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 48000, AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: 256_000])
let ad = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: vi, sourcePixelBufferAttributes: nil)
w.add(vi); w.add(ai); w.startWriting(); let zero = CMTime(seconds: skip, preferredTimescale: 48000); w.startSession(atSourceTime: zero)
let g = DispatchGroup(), end = dur.seconds
g.enter(); var next = vo.copyNextSampleBuffer(), held: CVPixelBuffer? = nil, n = 0, done = false
vi.requestMediaDataWhenReady(on: DispatchQueue(label: "v")) { while vi.isReadyForMoreMediaData && !done {
  let t = skip + Double(n) / 60; if t >= end - 0.02 { vi.markAsFinished(); done = true; g.leave(); return }
  // the newest frame that had been drawn by this moment, half a frame of slack
  while let s = next, CMSampleBufferGetPresentationTimeStamp(s).seconds <= t + 0.0083 { held = CMSampleBufferGetImageBuffer(s) ?? held; next = vo.copyNextSampleBuffer() }
  if held == nil { held = next.flatMap(CMSampleBufferGetImageBuffer) }
  if let held { ad.append(held, withPresentationTime: CMTime(value: CMTimeValue((skip * 60).rounded()) + CMTimeValue(n), timescale: 60)) }; n += 1 } }
g.enter(); var fin = false
ai.requestMediaDataWhenReady(on: DispatchQueue(label: "a")) { while ai.isReadyForMoreMediaData && !fin { if let s = ao.copyNextSampleBuffer() { ai.append(s) } else { ai.markAsFinished(); fin = true; g.leave() } } }
await withCheckedContinuation { c in g.notify(queue: .global()) { c.resume() } }
await w.finishWriting(); if w.status != .completed { print(w.error as Any); exit(1) }; print("\(n) frames")
