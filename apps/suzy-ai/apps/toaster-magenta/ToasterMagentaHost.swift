// SUZY//TOAST · native MRT2 prompt host (macOS only).
// One real AVAudioUnit instance; line-delimited JSON protocol on stdin/stdout.
// No UI web automation and no fake neural audio. The AU may take time to load
// its local MLX model; "audio engine started" is not proof of generated sound.
import Foundation
import AVFoundation
import AudioToolbox
import CoreAudioKit // AUv3's custom-view controller API is exposed by CoreAudioKit.
import Synchronization // Lock-free state read on the real-time render callback.
import AppKit
import Darwin // mach_absolute_time keeps the native loop anchored to AU render host time.

final class MRT2Host {
    private var engine: AVAudioEngine?
    private var generator: AVAudioUnit?
    private var reverbUnit: AVAudioUnitReverb?
    private var auUIWindow: NSWindow?
    private var auUIRequestPending = false
    private var auUIError = ""
    private var auUIRequestCount = 0
    // Starts with the launch preference, but the performer can request Google's
    // own model picker from TOASTER without restarting the HTTP server.
    // Switching modes rebuilds the SAME AU instance; never create two models.
    private var selectModelInGoogleUI = ProcessInfo.processInfo.environment["SUZY_MRT2_MODEL_VIA_UI"] == "1"
    private var showGoogleUIAfterRestart = false
    // Open the official editor once per host process in Google-picker mode.
    // Subsequent prompt reloads do not steal focus or create another AU.
    private var openedStartupEditor = false
    // After the performer selects mrt2_small in Google's own AU editor,
    // its fullState contains an extension-created security-scoped bookmark.
    // Reuse THAT bookmark on a fresh AU to load the requested text bank.
    // A Swift-created bookmark crosses signing identities and can fail 259.
    // Keep it in memory only, never log, expose or persist its bytes.
    private var googleGrantedModelBookmark: Data?
    private var googleGrantedModelName: String?
    private var promptReloadPhase = "idle"
    private var held: [UInt8] = []
    private var melodyHeld = Set<UInt8>()
    // A browser pointer tap can last less than the MRT2 neural control latency.
    // Native chord notes should outlive a click; a new chord still wins instantly.
    private var chordStartedAt: TimeInterval = 0
    private var pendingChordRelease: DispatchWorkItem?
    private var minimumChordHoldSeconds: TimeInterval = {
        let value = Double(ProcessInfo.processInfo.environment["SUZY_MRT2_CHORD_HOLD_MS"] ?? "") ?? 480
        return max(200, min(1200, value)) / 1000.0
    }()
    // Google plays when its own UI says PLAY OR the AU host says transport MOVING.
    // Atomic avoids a lock/data race on the audio-render thread. Default stays
    // auto-playing for existing live sessions. Set AUTOPLAY=0 to start paused.
    private let transportPlaying = Atomic<Bool>(
        ProcessInfo.processInfo.environment["SUZY_MRT2_TRANSPORT_AUTOPLAY"] != "0")
    private var tempoBpm: Double = 105.0
    private var tempoStart = ProcessInfo.processInfo.systemUptime
    private var active = false
    private var loading = false
    private var modelRequested = false
    private var errorMessage = ""
    private var modelPath = ""
    private var scene = "pyramid"
    private var blend: Float = 0
    private var leadMix: [String: Float] = ["pyramid":0, "fishes":0]
    private var level: Float = 0.28
    private var reverbAmount: Float = 0.18
    private var muted = false
    private var drumBlend: Float = 0 // fifth real text-prompt weight, no second model
    private var drumLevel: Float = 1 // fifth prompt level independent of saved PCM drums
    // Google's AU Filter Drums toggles whether its generated AUDIO may have percussion.
    // This is not a hit-level drum MIDI output or a sequencer.
    private var aiDrumsAllowed = false
    private var outputSignalDetected = false
    // Capture the real AU mixer output, not a browser imitation. Audio writes
    // are serialized off the real-time tap; only small PCM copies occur there.
    private let nativeCaptureQueue = DispatchQueue(label: "suzy.toaster.native-pcm", qos: .userInitiated)
    private let nativeCaptureArmed = Atomic<Bool>(false)
    private var nativeCaptureFile: AVAudioFile?
    private var nativeCaptureID = ""
    private var nativeCaptureFrames: AVAudioFramePosition = 0
    private var nativeCaptureLimit: AVAudioFramePosition = 0
    private var nativeCapturePeak: Float = 0
    private var nativeCaptureRate: Double = 0
    // The audio-tap thread makes a bounded PCM copy, never I/O or playback.
    // Unlike the old WAV handoff, these buffers can be scheduled directly
    // to the SAME AVAudioEngine for low-latency gapless .loops playback.
    private var nativeCaptureBuffers: [AVAudioPCMBuffer] = []
    private var nativeCaptureStartHostTime: UInt64 = 0
    private var nativeLoopPlayers: [String: AVAudioPlayerNode] = [:]
    private var nativeLoopFrames: [String: Int] = [:]
    private let nativeCaptureDirectory = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
        .appendingPathComponent(".build/toaster-native-captures", isDirectory: true)
    // Diagnostic override. Default unchanged; set SUZY_MRT2_MIDI_GATE=0
    // BEFORE starting the stage server to test prompt-only native audio.
    private let midiGateEnabled = ProcessInfo.processInfo.environment["SUZY_MRT2_MIDI_GATE"] != "0"
    private var auComponentName = ""
    private var assetPath = ""
    private var bookmarkScopeVerified = false
    private var bookmarkSelfResolutionVerified = false
    // Apple recommends ordinary implicit-scope bookmarks for IPC. Google AU's
    // current upstream resolver uses WithSecurityScope, so whether it accepts
    // this cross-process form MUST be tested on the installed extension.
    private let bookmarkFormat = ProcessInfo.processInfo.environment["SUZY_MRT2_BOOKMARK_MODE"] == "implicit"
        ? "implicit_cross_process" : "explicit_app_scoped"
    private var modelFileBytes: Int64 = 0
    private var outputRate: Double = 0
    private var hostTransportSupplied = false
    private var prompts = [
        "Intimate warm piano chords, fragile orchestral strings, sparse melancholic experimental art rock, slow floating asymmetric pulse, soft bass, subtle ambient textures, restrained percussion, no vocals",
        "Low expressive bowed cello, soft harmonium drone and warm sustained strings, intimate chamber music, suspended art-rock atmosphere, sparse slow-moving notes, stable F sharp tonal centre with G major seventh and A sixth harmonic colour, gentle imperfect bow texture, no drums, no bright guitar, no vocals",
        "Expressive solo bowed violin, rich warm acoustic strings, intimate chamber texture, lyrical sustained legato phrases, delicate vibrato, subtle bow noise, suspended melancholy, no piano, no guitar, no vocals",
        "Sparse glassy celesta and delicate harp harmonics, soft struck-bell overtones, high intimate plucked notes, drifting spacious tape echoes, suspended F sharp centre with Gmaj7 and A6 colour tones, gentle unresolved experimental chamber ambience, no fixed new chord progression, no rhythm section, no vocals",
        "Fast-feeling, nimble jazz-rock acoustic drum kit, skittering hi-hat sixteenths, busy ride cymbal, syncopated kick and crisp snare ghost notes, quick tumbling tom fills, angular offbeat accents, loose human swing locked to a steady pulse, restless and dynamic but controlled, no piano, no bass, no guitar, no vocals",
    ]
    private let chords: [String: [[UInt8]]] = [
        "pyramid": [[54, 58, 61, 66], [55, 59, 62, 66], [57, 61, 64, 66], [54, 58, 61, 66]],
        // Film Club-only chord override, from the supplied Accelerando
        // transcription: Em → E7 → Am → E. Keep original Pyramid untouched.
        // The second chord carries G-sharp and D-natural (the E7 tension).
        "accelerando": [[52, 55, 59, 64], [52, 56, 59, 62], [57, 60, 64, 69], [52, 56, 59, 64]],
        "sketch": [[54, 57, 61, 64], [50, 54, 57, 61], [57, 61, 64, 68], [52, 57, 59, 64]],
        "sketch-glass": [[54, 57, 64, 68], [54, 57, 59, 62], [50, 54, 57, 61], [57, 59, 61, 64]],
        "sketch-lift": [[50, 54, 57, 61], [52, 56, 59, 66], [54, 57, 61, 64], [57, 61, 64, 68]],
        "sketch-eclipse": [[54, 57, 59, 62], [54, 57, 61, 64], [52, 56, 59, 61], [50, 54, 57, 61]],
        "sketch-afterglow": [[57, 61, 64, 68], [56, 59, 64, 68], [50, 54, 57, 61], [52, 57, 59, 64]],
        "fishes": [[52, 55, 59, 62], [54, 57, 61, 64], [57, 61, 64, 69], [55, 59, 62, 66]],
    ]

    func report() -> [String: Any] {
        // Critically, Swift's requested prompt bank is not Google's AU
        // actual serialized bank. Google may show an older state in its
        // own WKWebView, especially after selecting a model in its UI.
        // Read this from the actual instantiated Audio Unit, never from
        // our local `prompts` variable. It is still NOT proof that the
        // MusicCoCa embeddings or audible audio have been updated.
        let auState = generator?.auAudioUnit.fullState
        let auItems = auState?["MGRT_Prompts"] as? [[String: Any]]
        let actualAUPrompts = auItems?.prefix(5).compactMap { $0["text"] as? String }
        let available = actualAUPrompts?.count == 5
        let sameBank = available && actualAUPrompts == prompts
        let pluginBookmark = auState?["MGRT_ModelBookmark"] as? Data
        let hasPluginBookmark = pluginBookmark != nil && (pluginBookmark?.count ?? 0) > 64
        return [
            "phase": active ? "host-running" : loading ? "initializing" : "inactive",
            "native_au": generator != nil,
            "audio_engine_running": engine?.isRunning ?? false,
            "model_load_requested": modelRequested,
            "model_loading_source": googleGrantedModelBookmark != nil
                ? "google_au_granted_bookmark" :
                selectModelInGoogleUI ? "native_google_au_ui" : "bookmarked_state_request",
            "native_au_ui_requested": auUIRequestPending,
            "native_au_ui_error": auUIError,
            "native_au_ui_request_count": auUIRequestCount,
            "native_au_ui_visible": auUIWindow?.isVisible ?? false,
            "native_model_selection_required": selectModelInGoogleUI,
            // Google's AU doesn't expose a public loaded/model-audible getter.
            // This only confirms a nonzero PCM signal at the native host mixer,
            // never the physical headphones or correct Magenta semantics.
            "model_audio_confirmed": outputSignalDetected,
            "output_signal_detected": outputSignalDetected,
            "midi_gate_enabled": midiGateEnabled,
            "midi_gate_parameter_readback": Double(generator?.auAudioUnit.parameterTree?.parameter(withAddress: 45)?.value ?? -1),
            "model_path": modelPath,
            "error": errorMessage,
            "scene": scene,
            "blend": Double(blend),
            "volume": Double(level),
            "reverb": Double(reverbAmount),
            "muted": muted,
            "ai_drums_allowed": aiDrumsAllowed,
            "drum_prompt_blend": Double(drumBlend),
            "drum_prompt_level": Double(drumLevel),
            "drum_filter_parameter_readback": Double(generator?.auAudioUnit.parameterTree?.parameter(withAddress: 39)?.value ?? -1),
            "held_notes": (held + Array(melodyHeld)).map(Int.init),
            "chord_min_hold_ms": Int(minimumChordHoldSeconds * 1000),
            "chord_release_pending": pendingChordRelease != nil,
            "tempo_bpm": tempoBpm,
            "tempo_context_supplied": generator != nil,
            "transport_context_supplied": hostTransportSupplied,
            "transport_moving": hostTransportSupplied && (engine?.isRunning ?? false)
                && transportPlaying.load(ordering: .relaxed),
            "transport_playing": transportPlaying.load(ordering: .relaxed),
            "native_loop_capture_supported": generator != nil && engine?.isRunning == true,
            "native_loop_capture_source": "google_reverb_output_tap_pcm_without_browser_or_loop_feedback",
            "native_memory_loop_supported": generator != nil && engine?.isRunning == true,
            "native_memory_loop_count": nativeLoopPlayers.count,
            "text_prompts": prompts, // requested in SUZY host, not guaranteed in Google AU
            "au_prompt_texts": actualAUPrompts ?? [],
            "au_prompt_readback_available": available,
            "au_prompt_bank_matches_host": sameBank,
            // Google model-picker's load path does not confirm that
            // saved prompt text has been embedded for generation.
            "au_prompt_embeddings_verified": false,
            // Flag only: never transmit security-scoped bookmark contents.
            "google_model_bookmark_available": hasPluginBookmark,
            "google_model_bookmark_reusable": hasPluginBookmark && nativeLoopPlayers.isEmpty && !loading,
            "prompt_reload_phase": promptReloadPhase,
            "prompt_slot_count": prompts.count,
            "prompt_weights": (10...14).map { Double(generator?.auAudioUnit.parameterTree?.parameter(withAddress: AUParameterAddress($0))?.value ?? 0) },
            "lead_mix": ["pyramid": Double(leadMix["pyramid"] ?? 0),
                         "fishes": Double(leadMix["fishes"] ?? 0)],
            "au_component": auComponentName,
            "musiccoca_assets_path": assetPath,
            "bookmark_scope_verified": bookmarkScopeVerified,
            "bookmark_self_resolution_verified": bookmarkSelfResolutionVerified,
            "bookmark_format": bookmarkFormat,
            "bookmark_recipient_verified": false, // Native Google AU exposes no status response.
            "host_model_loaded": false,
            "host_model_load_state": selectModelInGoogleUI
                ? "select_in_google_AU_ui_model_loaded_not_confirmed"
                : modelRequested ? "requested_asynchronously_by_google_AU_not_confirmed" : "not_requested",
            "native_output_sample_rate": outputRate,
            "model_file_exists": FileManager.default.fileExists(atPath: modelPath),
            "model_file_bytes": ((try? FileManager.default.attributesOfItem(atPath: modelPath)[.size]) as? NSNumber)?.int64Value ?? 0,
            "midi_input": "TOASTER direct AU, not CoreMIDI",
            "output": "macOS system default, separate from browser audio",
        ]
    }
    // The installed tap copies a short buffer on its callback and queues WAV
    // writes. It never writes a file or takes a blocking lock on the render path.
    private func collectNativeCapture(_ buffer: AVAudioPCMBuffer, at when: AVAudioTime) {
        guard nativeCaptureArmed.load(ordering: .relaxed),
              let input = buffer.floatChannelData,
              buffer.frameLength > 0,
              let copy = AVAudioPCMBuffer(pcmFormat: buffer.format, frameCapacity: buffer.frameLength),
              let output = copy.floatChannelData else { return }
        copy.frameLength = buffer.frameLength
        let count = Int(buffer.frameLength)
        for ch in 0..<Int(buffer.format.channelCount) {
            output[ch].update(from: input[ch], count: count)
        }
        let hostTime = when.isHostTimeValid ? when.hostTime : mach_absolute_time()
        nativeCaptureQueue.async { [weak self] in
            guard let self = self, let file = self.nativeCaptureFile else { return }
            if self.nativeCaptureStartHostTime == 0 { self.nativeCaptureStartHostTime = hostTime }
            let remaining = self.nativeCaptureLimit - self.nativeCaptureFrames
            guard remaining > 0 else { return }
            if AVAudioFramePosition(copy.frameLength) > remaining {
                copy.frameLength = AVAudioFrameCount(remaining)
            }
            if let channels = copy.floatChannelData {
                for ch in 0..<Int(copy.format.channelCount) {
                    for i in stride(from: 0, to: Int(copy.frameLength), by: 32) {
                        self.nativeCapturePeak = max(self.nativeCapturePeak, abs(channels[ch][i]))
                    }
                }
            }
            do {
                try file.write(from: copy)
                // Max 120s x 48k stereo float ≈ 46 MB; releases on STOP.
                self.nativeCaptureBuffers.append(copy)
                self.nativeCaptureFrames += AVAudioFramePosition(copy.frameLength)
                if self.nativeCaptureFrames >= self.nativeCaptureLimit {
                    self.nativeCaptureFile = nil
                    self.nativeCaptureArmed.store(false, ordering: .relaxed)
                }
            } catch {
                self.nativeCaptureFile = nil
                self.nativeCaptureArmed.store(false, ordering: .relaxed)
            }
        }
    }
    private func startNativeCapture(_ seconds: Double) -> [String: Any] {
        guard active, let audio = engine, audio.isRunning, seconds.isFinite,
              seconds >= 0.25, seconds <= 120 else {
            return ["error": "Native AU must be playing; capture duration must be 0.25…120 seconds"]
        }
        let format = audio.mainMixerNode.outputFormat(forBus: 0)
        guard format.commonFormat == .pcmFormatFloat32, format.channelCount > 0 else {
            return ["error": "Native mixer is not providing float PCM"]
        }
        return nativeCaptureQueue.sync {
            guard nativeCaptureFile == nil else { return ["error": "A native capture is already running"] }
            let id = UUID().uuidString.lowercased()
            do {
                try FileManager.default.createDirectory(at: nativeCaptureDirectory,
                    withIntermediateDirectories: true)
                let path = nativeCaptureDirectory.appendingPathComponent(id + ".wav")
                let file = try AVAudioFile(forWriting: path, settings: format.settings,
                    commonFormat: .pcmFormatFloat32, interleaved: false)
                nativeCaptureID = id
                nativeCaptureBuffers.removeAll(keepingCapacity: false)
                nativeCaptureStartHostTime = 0
                nativeCaptureFrames = 0
                nativeCapturePeak = 0
                nativeCaptureRate = format.sampleRate
                nativeCaptureLimit = AVAudioFramePosition((seconds * format.sampleRate).rounded())
                nativeCaptureFile = file
                nativeCaptureArmed.store(true, ordering: .relaxed)
                return ["capture_id": id, "rate": format.sampleRate,
                        "channels": Int(format.channelCount), "max_frames": nativeCaptureLimit]
            } catch {
                return ["error": "Could not open native AU PCM file: \(error.localizedDescription)"]
            }
        }
    }
    // The loop is PLAYED IN THE NATIVE AUDIO ENGINE. The browser can still
    // fetch the companion WAV for a waveform/export without blocking replay.
    // This route deliberately taps the AU reverb node, never the main mixer:
    // loop playback cannot feed itself into the next recorded take.
    private func nativeCaptureState(_ id: String, stop: Bool = false,
                                    liveLoop: Bool = false, preRoll: Double = 0,
                                    period: Double = 0) -> [String: Any] {
        let snapshot = nativeCaptureQueue.sync { () -> (status: [String: Any], pcm: [AVAudioPCMBuffer], hostTime: UInt64) in
            guard id == nativeCaptureID, !id.isEmpty else {
                return (["error": "Unknown native capture"], [], 0)
            }
            if stop {
                nativeCaptureArmed.store(false, ordering: .relaxed)
                nativeCaptureFile = nil
            }
            let ready = nativeCaptureFile == nil
            let result: [String: Any] = [
                "capture_id": id, "ready": ready, "frames": nativeCaptureFrames,
                "rate": nativeCaptureRate, "peak": nativeCapturePeak,
                "audio_url": ready && nativeCaptureFrames > 0 ? "/api/ai/capture/" + id : ""
            ]
            let copies = ready && stop && liveLoop ? nativeCaptureBuffers : []
            if ready && stop { nativeCaptureBuffers.removeAll() }
            return (result, copies, nativeCaptureStartHostTime)
        }
        var result = snapshot.status
        if stop && liveLoop && result["error"] == nil {
            let outcome = startNativeMemoryLoop(id: id, copies: snapshot.pcm,
                                                firstHostTime: snapshot.hostTime,
                                                preRoll: preRoll, period: period)
            for (key, value) in outcome { result[key] = value }
        }
        return result
    }
    private func startNativeMemoryLoop(id: String, copies: [AVAudioPCMBuffer],
                                       firstHostTime: UInt64, preRoll: Double,
                                       period: Double) -> [String: Any] {
        guard let audio = engine, audio.isRunning, !copies.isEmpty,
              firstHostTime != 0, preRoll.isFinite, preRoll >= 0,
              period.isFinite, period >= 0.25, period <= 120 else {
            return ["native_loop_playing": false,
                    "native_loop_error": "No valid native PCM / loop timing; browser WAV fallback remains."]
        }
        let format = copies[0].format
        guard format.commonFormat == .pcmFormatFloat32,
              !format.isInterleaved, format.channelCount > 0 else {
            return ["native_loop_playing": false, "native_loop_error": "Unsupported native PCM format"]
        }
        // Trim the audio captured before GREEN 1, not the leading musical rest.
        let skip = max(0, Int((preRoll * format.sampleRate).rounded()))
        let frames = Int((period * format.sampleRate).rounded())
        guard frames > 0, frames <= Int(format.sampleRate * 120),
              let output = AVAudioPCMBuffer(pcmFormat: format,
                                            frameCapacity: AVAudioFrameCount(frames)),
              let dst = output.floatChannelData else {
            return ["native_loop_playing": false, "native_loop_error": "Could not allocate loop buffer"]
        }
        output.frameLength = AVAudioFrameCount(frames)
        for channel in 0..<Int(format.channelCount) {
            dst[channel].initialize(repeating: 0, count: frames)
        }
        var readPosition = 0
        for fragment in copies {
            guard let src = fragment.floatChannelData else { continue }
            let fragmentFrames = Int(fragment.frameLength)
            let sourceStart = max(0, skip - readPosition)
            let targetStart = max(0, readPosition - skip)
            let count = max(0, min(fragmentFrames - sourceStart, frames - targetStart))
            if count > 0 {
                for channel in 0..<Int(format.channelCount) {
                    dst[channel].advanced(by: targetStart)
                        .update(from: src[channel].advanced(by: sourceStart), count: count)
                }
            }
            readPosition += fragmentFrames
            if targetStart >= frames { break }
        }
        // One-sample discontinuities can click on a fast loop. Equalize only
        // a short crossfade at the seam; leave the downbeat attack intact.
        let fade = min(Int(format.sampleRate * 0.003), frames / 32)
        if fade > 1 {
            for channel in 0..<Int(format.channelCount) {
                let samples = dst[channel]
                let center = (samples[0] + samples[frames - 1]) * 0.5
                for i in 0..<fade {
                    let blend = Float(fade - i) / Float(fade) * 0.5
                    samples[i] = samples[i] * (1 - blend) + center * blend
                    let j = frames - 1 - i
                    samples[j] = samples[j] * (1 - blend) + center * blend
                }
            }
        }
        // A live loop pedal must not sit silent for ANOTHER full phrase after
        // DONE just because HTTP/PCM cleanup missed the next original beat one.
        // Keep that original audio-clock origin, but begin the captured loop
        // near-immediately at the phase that would be playing right now.
        // Rotating the samples changes only the replay start, not the groove,
        // tempo, audio contents, or duration. It remains phase-locked across
        // subsequent cycles and the AU cannot record its own replay.
        let first = firstHostTime &+ AVAudioTime.hostTime(forSeconds: preRoll)
        let cycle = max(UInt64(1), AVAudioTime.hostTime(forSeconds: period))
        let scheduled = mach_absolute_time() &+ AVAudioTime.hostTime(forSeconds: 0.075)
        let phaseTicks = scheduled > first ? (scheduled - first) % cycle : 0
        let phaseFrames = Int((Double(phaseTicks) / Double(cycle) *
                               Double(frames)).rounded(.down)) % frames
        if phaseFrames > 0 {
            // Three in-place reversals perform a left rotation. This avoids
            // allocating a second potentially 120-second stereo PCM buffer.
            func reverseRange(_ samples: UnsafeMutablePointer<Float>,
                              _ begin: Int, _ end: Int) {
                var left = begin
                var right = end - 1
                while left < right {
                    let value = samples[left]
                    samples[left] = samples[right]
                    samples[right] = value
                    left += 1
                    right -= 1
                }
            }
            for channel in 0..<Int(format.channelCount) {
                reverseRange(dst[channel], 0, phaseFrames)
                reverseRange(dst[channel], phaseFrames, frames)
                reverseRange(dst[channel], 0, frames)
            }
        }
        let player = AVAudioPlayerNode()
        // The player is mixed OUTSIDE the captured AU node and never fed back.
        audio.attach(player)
        audio.connect(player, to: audio.mainMixerNode, format: format)
        player.volume = 0.8
        player.scheduleBuffer(output, at: nil, options: [.loops], completionHandler: nil)
        player.play(at: AVAudioTime(hostTime: scheduled))
        nativeLoopPlayers[id] = player
        nativeLoopFrames[id] = frames
        let delayMs = Int(Double(scheduled > mach_absolute_time() ?
                                scheduled - mach_absolute_time() : 0) /
                          Double(AVAudioTime.hostTime(forSeconds: 1)) * 1000)
        return ["native_loop_playing": true, "native_loop_id": id,
                "native_loop_frames": frames, "native_loop_rate": format.sampleRate,
                "native_loop_phase_frames": phaseFrames,
                "native_loop_start_mode": "immediate_phase_locked",
                "native_loop_scheduled_ms": max(0, delayMs)]
    }
    private func setNativeLoopVolume(id: String, level: Double) -> [String: Any] {
        guard let node = nativeLoopPlayers[id], level.isFinite,
              level >= 0, level <= 1 else {
            return ["error": "Unknown native memory loop or invalid volume"]
        }
        node.volume = Float(level)
        return ["native_loop_id": id, "native_loop_volume": level,
                "native_loop_muted": level == 0]
    }
    private func setNativeLoopMuted(id: String, muted: Bool) -> [String: Any] {
        setNativeLoopVolume(id: id, level: muted ? 0 : 0.8)
    }
    private func removeNativeLoop(id: String) -> [String: Any] {
        guard let node = nativeLoopPlayers.removeValue(forKey: id) else {
            return ["error": "Unknown native memory loop"]
        }
        node.stop()
        engine?.detach(node)
        nativeLoopFrames.removeValue(forKey: id)
        return ["native_loop_removed": id]
    }
    private func parameter(_ address: AUParameterAddress, _ value: Float) {
        guard let au = generator?.auAudioUnit,
              let p = au.parameterTree?.parameter(withAddress: address) else { return }
        p.value = AUValue(value)
    }
    private func configure() {
        // Five real text prompts in one Small model. Slots 0..3 keep their
        // original song/lead relative balance; fifth jazz drum prompt is
        // crossfaded in without changing the old mix at drumBlend == 0.
        let p = max(0, min(1, leadMix["pyramid"] ?? 0))
        let f = max(0, min(1, leadMix["fishes"] ?? 0))
        let music = 1.0 - drumBlend
        parameter(10, music * (1.0 - blend) * (1.0 - p))
        parameter(11, music * blend * (1.0 - f))
        parameter(12, music * (1.0 - blend) * p)
        parameter(13, music * blend * f)
        parameter(14, max(0, min(1.25, drumBlend * drumLevel))) // live drum prompt fader, not a post-AU stem
        parameter(15, 0)
        parameter(39, aiDrumsAllowed ? 0.0 : 1.0) // Google "Filter Drums": 0 allows AI percussion audio, 1 suppresses
        parameter(4, 5.0)  // Note Adherence; human notes have priority.
        parameter(3, 2.5)  // Prompt Adherence
        parameter(45, midiGateEnabled ? 1.0 : 0.0) // Diagnostic: gate off permits prompt-only audition.
        // AU volume is measured in dB (-60…+12). Convert the user's
        // 0–100% linear fader into a logarithmic dB level, with no boost > 0dB.
        // 28% is about -11dB instead of the barely audible old -26dB.
        let db = level <= 0.0001 ? -60 : max(-60, min(0, 20 * log10(level)))
        parameter(5, db)
        reverbUnit?.wetDryMix = max(0, min(60, reverbAmount * 60))
        parameter(6, muted || level <= 0 ? 1 : 0)
    }
    private func rawMIDI(_ bytes: [UInt8]) {
        guard active, let cb = generator?.auAudioUnit.scheduleMIDIEventBlock else { return }
        bytes.withUnsafeBufferPointer { pointer in
            guard let base = pointer.baseAddress else { return }
            cb(AUEventSampleTimeImmediate, 0, bytes.count, base)
        }
    }
    private func cancelPendingChordRelease() {
        pendingChordRelease?.cancel()
        pendingChordRelease = nil
    }
    private func noteOff() {
        cancelPendingChordRelease()
        for note in held where !melodyHeld.contains(note) { rawMIDI([0x80, note, 0]) }
        held.removeAll()
        chordStartedAt = 0
    }
    private func releaseChordAfterMinimumHold() {
        cancelPendingChordRelease()
        guard !held.isEmpty else { return }
        let elapsed = ProcessInfo.processInfo.systemUptime - chordStartedAt
        let remaining = max(0, minimumChordHoldSeconds - elapsed)
        if remaining <= 0 {
            noteOff()
            return
        }
        let work = DispatchWorkItem { [weak self] in
            guard let self = self else { return }
            self.pendingChordRelease = nil
            self.noteOff()
        }
        pendingChordRelease = work
        // The AU MIDI keyboard remains responsive; only a brief note-off
        // is deferred. A newer chord cancels this pending release immediately.
        DispatchQueue.main.asyncAfter(deadline: .now() + remaining, execute: work)
    }
    private func allNotesOff() {
        for note in melodyHeld { rawMIDI([0x80, note, 0]) }
        melodyHeld.removeAll()
        noteOff()
    }
    private func findModel() -> String? {
        let fm = FileManager.default
        let home = fm.homeDirectoryForCurrentUser
        if let explicit = ProcessInfo.processInfo.environment["SUZY_MRT2_MODEL"], !explicit.isEmpty {
            let path = (explicit as NSString).expandingTildeInPath
            if fm.fileExists(atPath: path) {
                var dir: ObjCBool = false
                fm.fileExists(atPath: path, isDirectory: &dir)
                if !dir.boolValue && path.hasSuffix(".mlxfn") { return path }
                if dir.boolValue {
                    let contents = (try? fm.contentsOfDirectory(atPath: path)) ?? []
                    if let name = contents.first(where: { $0.hasSuffix(".mlxfn") && !$0.lowercased().contains("spectrostream") }) {
                        return (path as NSString).appendingPathComponent(name)
                    }
                }
            }
            errorMessage = "SUZY_MRT2_MODEL points to no usable .mlxfn file: \(path)"
            return nil
        }
        let roots = [
            home.appendingPathComponent("Library/Application Support/MagentaRT/models"),
            home.appendingPathComponent("Library/Application Support/MagentaRT"),
            home.appendingPathComponent("Documents/Magenta"),
            home.appendingPathComponent("Downloads"),
        ]
        var found: [String] = []
        for root in roots {
            guard fm.fileExists(atPath: root.path),
                let enumeration = fm.enumerator(at: root, includingPropertiesForKeys: [.isDirectoryKey],
                                                options: [.skipsHiddenFiles, .skipsPackageDescendants]) else { continue }
            var visited = 0
            for case let candidate as URL in enumeration {
                visited += 1
                if visited > 10000 { break }
                if candidate.pathExtension.lowercased() == "mlxfn" &&
                   !candidate.lastPathComponent.lowercased().contains("spectrostream") {
                    found.append(candidate.path)
                    if found.count >= 40 { break }
                }
            }
        }
        return found.sorted { a,b in
            let av = a.lowercased().contains("small") ? 0 : 1
            let bv = b.lowercased().contains("small") ? 0 : 1
            return av == bv ? a < b : av < bv
        }.first
    }
    private func findResources() -> String? {
        let home = FileManager.default.homeDirectoryForCurrentUser
        let roots = [
            "Documents/Magenta/magenta-rt-v2/resources",
            "Documents/Magenta/resources",
            "Library/Application Support/MagentaRT/resources",
        ]
        for root in roots {
            let path = home.appendingPathComponent(root)
            let encoder = path.appendingPathComponent("musiccoca/text_encoder.tflite")
            let quantizer = path.appendingPathComponent("musiccoca/pretrained_vector_quantizer.tflite")
            if FileManager.default.fileExists(atPath: encoder.path)
                && FileManager.default.fileExists(atPath: quantizer.path) {
                return path.path
            }
        }
        return nil
    }
    func start() {
        if active || loading { return }
        errorMessage = ""
        guard let path = findModel() else {
            if errorMessage.isEmpty {
                errorMessage = "MRT2 Small model not found. Set SUZY_MRT2_MODEL to the installed .mlxfn file; no model will be downloaded."
            }
            return
        }
        modelPath = path
        let attributes = try? FileManager.default.attributesOfItem(atPath: path)
        modelFileBytes = (attributes?[.size] as? NSNumber)?.int64Value ?? 0
        if modelFileBytes < 10_000_000 {
            errorMessage = "Found an unusually small MRT2 model file: \(modelFileBytes) bytes. Check model installation."
            return
        }
        // Google loads its text encoder *before* restoring our saved prompt
        // state. The default SDK path does not necessarily point to the v2
        // resources that `mrt models init` actually installed.
        if let resources = findResources() {
            assetPath = resources
            UserDefaults.standard.set(resources, forKey: "MagentaRT_CustomResourcesPath")
        } else {
            assetPath = ""
            // Plugin may have bundled resources, so do not reject blindly.
            errorMessage = "MusicCoCa assets not found in default MRT2 folders; plugin bundle may provide them."
        }
        loading = true
        // Google's current AUv3 Info.plist advertises aumu/MGR2/Goog
        // (0x4D475232). Earlier AU source also mentioned MGRT
        // (0x4D475254). Query registered components, not a single stale ID.
        let googleMusicDevice = AudioComponentDescription(
            componentType: kAudioUnitType_MusicDevice,
            componentSubType: 0, componentManufacturer: 0x476F6F67,
            componentFlags: 0, componentFlagsMask: 0)
        let available = AVAudioUnitComponentManager.shared()
            .components(matching: googleMusicDevice)
        let currentMRT2: OSType = 0x4D475232 // 'MGR2'
        let legacyMRT2: OSType = 0x4D475254 // 'MGRT'
        let item = available.first(where: { $0.audioComponentDescription.componentSubType == currentMRT2 })
            ?? available.first(where: { $0.audioComponentDescription.componentSubType == legacyMRT2 })
            ?? available.first(where: { $0.name.lowercased().contains("mrt2") })
        guard let item else {
            loading = false
            errorMessage = "MRT2 (AU).app may be registered with pluginkit, but AVAudioUnitComponentManager still does not expose Google MRT2 (aumu/MGR2/Goog). Open MRT2 (AU).app once, quit and restart TOASTER. If it persists, reboot macOS to refresh Audio Unit discovery."
            return
        }
        auComponentName = item.name
        AVAudioUnit.instantiate(with: item.audioComponentDescription, options: []) { [weak self] unit,error in
            DispatchQueue.main.async {
                guard let self = self else { return }
                self.loading = false
                guard let unit = unit else {
                    self.errorMessage = error?.localizedDescription ?? "MRT2 AU instantiation failed"
                    if self.showGoogleUIAfterRestart {
                        self.showGoogleUIAfterRestart = false
                        self.auUIError = self.errorMessage
                    }
                    return
                }
                self.generator = unit
                do {
                    let audio = AVAudioEngine()
                    audio.attach(unit)
                    // IMPORTANT: Google's MagentaRT_AudioUnit internalRenderBlock
                    // writes ONLY SILENCE while both UI playback and host
                    // transport are stopped. Since TOASTER has no plugin UI,
                    // supplying BPM alone never moved the native transport.
                    // Give the performer control over the HOST transport.
                    // UI pause alone cannot stop MRT2 while host transport moves.
                    // This is the native clock, distinct from browser loop clock.
                    let transportOrigin = ProcessInfo.processInfo.systemUptime
                    unit.auAudioUnit.transportStateBlock = { [weak self] flags, samplePosition, cycleStart, cycleEnd in
                        guard let self = self else { return false }
                        flags?.pointee = self.transportPlaying.load(ordering: .relaxed) ? .moving : []
                        let seconds = max(0, ProcessInfo.processInfo.systemUptime - transportOrigin)
                        samplePosition?.pointee = seconds * 48000.0
                        cycleStart?.pointee = 0
                        cycleEnd?.pointee = 0
                        return true
                    }
                    self.hostTransportSupplied = true
                    // This supplies real AU host musical context (tempo/beat).
                    // Google MRT2 reads beat position but does not provide a
                    // public hard tempo-lock guarantee. MIDI note timing remains
                    // the stronger conditioning signal.
                    unit.auAudioUnit.musicalContextBlock = { [weak self] tempo, numerator, denominator, beat, nextBeat, downbeat in
                        guard let self = self else { return false }
                        let bpm = self.tempoBpm
                        tempo?.pointee = bpm
                        numerator?.pointee = 4
                        denominator?.pointee = 4
                        let elapsed = max(0, ProcessInfo.processInfo.systemUptime - self.tempoStart)
                        let pos = 0.001 + elapsed * bpm / 60
                        beat?.pointee = pos
                        nextBeat?.pointee = 0
                        downbeat?.pointee = floor(pos / 4) * 4
                        return true
                    }
                    let reverb = AVAudioUnitReverb()
                    reverb.loadFactoryPreset(.largeHall)
                    reverb.wetDryMix = self.reverbAmount * 60
                    audio.attach(reverb)
                    // Genuine native audio processing, not a UI-only reverb label.
                    audio.connect(unit, to: reverb, format: nil)
                    audio.connect(reverb, to: audio.mainMixerNode, format: nil)
                    self.reverbUnit = reverb
                    // Tap native AU-only audio BEFORE the memory-looper mixer.
                    // A mainMixer tap would record old loops again on overdub,
                    // creating uncontrolled accumulation and feedback.
                    reverb.installTap(onBus: 0, bufferSize: 2048, format: nil) { [weak self] buffer, when in
                        self?.collectNativeCapture(buffer, at: when)
                        guard let samples = buffer.floatChannelData else { return }
                        let strideLength = max(1, Int(buffer.frameLength) / 128)
                        let count = min(Int(buffer.format.channelCount), 2)
                        for channel in 0..<count {
                            for frame in stride(from: 0, to: Int(buffer.frameLength), by: strideLength) {
                                if abs(samples[channel][frame]) > 0.001 {
                                    DispatchQueue.main.async { self?.outputSignalDetected = true }
                                    return
                                }
                            }
                        }
                    }
                    // Google AU rejects our cross-identity bookmark with
                    // NSCocoaErrorDomain 259. When using Google's own UI,
                    // deliberately OMIT it, and let the installed AU select
                    // the model from its own sandbox and code-signing identity.
                    let modelURL = URL(fileURLWithPath: path)
                    var state = unit.auAudioUnit.fullState ?? [:]
                    let weighted = self.prompts.enumerated().map { (i,text) in
                        ["text": text, "weight": i == 0 ? 1.0 : 0.0] as [String: Any]
                    }
                    state["MGRT_Prompts"] = weighted + (0..<1).map { _ in
                        ["text":"","weight":0.0] as [String:Any]
                    }
                    if let googleBookmark = self.googleGrantedModelBookmark {
                        // Google's extension created this bookmark after the
                        // performer actually selected the model in its own UI.
                        // The extension, not Swift, can resolve it on reload.
                        state["MGRT_ModelBookmark"] = googleBookmark
                        state["MGRT_ModelName"] = self.googleGrantedModelName ?? "mrt2_small"
                        self.modelRequested = true
                        self.bookmarkScopeVerified = false
                        self.bookmarkSelfResolutionVerified = false
                    } else if self.selectModelInGoogleUI {
                        state.removeValue(forKey: "MGRT_ModelBookmark")
                        state.removeValue(forKey: "MGRT_ModelName")
                        self.modelRequested = false
                        self.bookmarkScopeVerified = false
                        self.bookmarkSelfResolutionVerified = false
                    } else {
                        let implicit = self.bookmarkFormat == "implicit_cross_process"
                        let bookmark = try modelURL.bookmarkData(
                            options: implicit ? [] : [.withSecurityScope],
                            includingResourceValuesForKeys: nil, relativeTo: nil)
                        var stale = false
                        let checkedURL = try URL(
                            resolvingBookmarkData: bookmark,
                            options: implicit ? [.withoutUI] : [.withSecurityScope, .withoutUI],
                            relativeTo: nil, bookmarkDataIsStale: &stale)
                        self.bookmarkSelfResolutionVerified = !stale &&
                            checkedURL.standardizedFileURL == modelURL.standardizedFileURL
                        guard self.bookmarkSelfResolutionVerified else {
                            throw NSError(domain: "SUZY.TOAST.MRT2", code: 11,
                                userInfo: [NSLocalizedDescriptionKey:
                                    "Model bookmark does not resolve locally to the expected file."])
                        }
                        if !implicit {
                            let scoped = checkedURL.startAccessingSecurityScopedResource()
                            self.bookmarkScopeVerified = scoped
                            if scoped { checkedURL.stopAccessingSecurityScopedResource() }
                            guard scoped else {
                                throw NSError(domain: "SUZY.TOAST.MRT2", code: 11,
                                    userInfo: [NSLocalizedDescriptionKey:
                                        "App-scoped model bookmark access failed in Swift host."])
                            }
                        } else {
                            self.bookmarkScopeVerified = false
                        }
                        state["MGRT_ModelBookmark"] = bookmark
                        state["MGRT_ModelName"] = "mrt2_small"
                        self.modelRequested = true
                    }
                    unit.auAudioUnit.fullState = state
                    try audio.start()
                    self.outputRate = audio.outputNode.outputFormat(forBus: 0).sampleRate
                    self.engine = audio
                    self.active = true
                    self.configure()
                    if self.promptReloadPhase == "reinitializing" {
                        // Running AVAudioEngine does not prove Google loaded
                        // a model or produced audio. The AU text readback
                        // and live audio signal remain separate checks.
                        self.promptReloadPhase = "model-requested-awaiting-audio"
                    }
                    if self.showGoogleUIAfterRestart || (self.selectModelInGoogleUI && !self.openedStartupEditor) {
                        self.openedStartupEditor = true
                        self.showGoogleUIAfterRestart = false
                        // The AU is now running without the external bookmark.
                        // Open its real custom view so Google can authorize the
                        // existing mrt2_small model under its own sandbox identity.
                        self.showGoogleAUInterface()
                    }
                } catch {
                    self.active = false
                    self.errorMessage = "Native AU startup: \(error.localizedDescription)"
                    if self.showGoogleUIAfterRestart {
                        self.showGoogleUIAfterRestart = false
                        self.auUIError = self.errorMessage
                    }
                    self.generator = nil
                    self.reverbUnit = nil
                    self.engine = nil
                }
            }
        }
    }
    private func showGoogleAUInterface() {
        // An explicit UI button click may switch from the default bookmark
        // loader to Google's own model picker. Stop the current native AU
        // before creating its replacement, preserving prompts, MIDI settings,
        // transport preference, and all *browser* audio loops.
        if !selectModelInGoogleUI && googleGrantedModelBookmark == nil {
            guard active && !loading else {
                auUIError = "Native Magenta is still starting. Wait for the AU to run, then open the model selector."
                return
            }
            guard nativeLoopPlayers.isEmpty && !nativeCaptureArmed.load(ordering: .relaxed) else {
                auUIError = "Finish and export native recordings before switching model mode. Nothing stopped."
                return
            }
            stop()
            selectModelInGoogleUI = true
            showGoogleUIAfterRestart = true
            start()
            if !loading {
                showGoogleUIAfterRestart = false
                auUIError = errorMessage.isEmpty ? "Unable to restart native AU in Google model-selection mode." : errorMessage
            }
            return
        }
        guard active, let unit = generator else {
            auUIError = "Google model selector is waiting for the native AU to finish starting."
            return
        }
        auUIError = ""
        if let window = auUIWindow {
            window.makeKeyAndOrderFront(nil)
            NSApplication.shared.activate(ignoringOtherApps: true)
            return
        }
        if auUIRequestPending { return }
        auUIRequestPending = true
        auUIRequestCount += 1
        // Request the official UI for the SAME running AU, never a second AU.
        unit.auAudioUnit.requestViewController { [weak self] controller in
            DispatchQueue.main.async {
                guard let self = self else { return }
                guard self.active, self.generator === unit else { return }
                self.auUIRequestPending = false
                guard let controller = controller else {
                    self.auUIError = "Google MRT2 AU did not return a model-selection view. The AU may not expose its UI to this host."
                    return
                }
                let preferred = controller.preferredContentSize
                let width = preferred.width > 0 ? max(520, min(1060, preferred.width)) : 900
                let height = preferred.height > 0 ? max(400, min(800, preferred.height)) : 640
                let window = NSWindow(
                    contentRect: NSRect(x: 0, y: 0, width: width, height: height),
                    styleMask: [.titled, .closable, .resizable],
                    backing: .buffered, defer: false)
                window.title = "Google MRT2 · Select Local Model"
                window.isReleasedWhenClosed = false
                window.contentViewController = controller
                window.center()
                self.auUIWindow = window
                window.makeKeyAndOrderFront(nil)
                NSApplication.shared.activate(ignoringOtherApps: true)
            }
        }
    }
    func stop() {
        nativeCaptureArmed.store(false, ordering: .relaxed)
        nativeCaptureQueue.sync {
            nativeCaptureFile = nil
            nativeCaptureBuffers.removeAll()
        }
        for id in Array(nativeLoopPlayers.keys) { _ = removeNativeLoop(id: id) }
        allNotesOff()
        auUIWindow?.close()
        auUIWindow = nil
        auUIRequestPending = false
        showGoogleUIAfterRestart = false
        auUIError = ""
        parameter(6, 1)
        engine?.stop()
        engine = nil
        generator = nil
        reverbUnit = nil
        active = false
        loading = false
        modelRequested = false
        outputSignalDetected = false
        bookmarkScopeVerified = false
        bookmarkSelfResolutionVerified = false
        hostTransportSupplied = false
    }
    func command(_ request: [String: Any]) -> [String: Any] {
        let type = request["op"] as? String ?? ""
        switch type {
        case "status": break
        case "capture-start":
            guard let seconds = request["seconds"] as? Double else { return ["error":"seconds required"] }
            return startNativeCapture(seconds)
        case "capture-status":
            guard let id = request["id"] as? String else { return ["error":"capture ID required"] }
            return nativeCaptureState(id)
        case "capture-stop":
            guard let id = request["id"] as? String else { return ["error":"capture ID required"] }
            return nativeCaptureState(id, stop: true,
                liveLoop: request["live_loop"] as? Bool ?? false,
                preRoll: request["preroll_seconds"] as? Double ?? 0,
                period: request["period_seconds"] as? Double ?? 0)
        case "loop-mute":
            guard let id = request["id"] as? String,
                  let muted = request["value"] as? Bool else { return ["error": "loop id/value required"] }
            return setNativeLoopMuted(id: id, muted: muted)
        case "loop-volume":
            guard let id = request["id"] as? String,
                  let value = request["value"] as? Double else { return ["error": "loop id/value required"] }
            return setNativeLoopVolume(id: id, level: value)
        case "loop-remove":
            guard let id = request["id"] as? String else { return ["error": "loop id required"] }
            return removeNativeLoop(id: id)
        case "loop-stop-all":
            // Does not discard captured buffers, so the user can unmute
            // known saved loops later. Still works after a browser refresh.
            for node in nativeLoopPlayers.values { node.volume = 0 }
            return ["native_loops_silenced": nativeLoopPlayers.count]
        case "start": start()
        case "stop":
            guard nativeLoopPlayers.isEmpty && !nativeCaptureArmed.load(ordering: .relaxed) else {
                return ["error": "Finish and export native recordings before stopping Magenta. Nothing stopped."]
            }
            stop()
        case "show-au-ui": showGoogleAUInterface()
        case "show-au-ui-safe":
            // Can also reopen the AU restored with Google's own bookmark.
            // Never switch model modes or restart merely to show the window.
            guard (selectModelInGoogleUI || googleGrantedModelBookmark != nil), active, !loading else {
                return ["error": "Current Google prompt window cannot be opened without restarting the native AU. Keep playback running and use the existing window if available."]
            }
            showGoogleAUInterface()
        case "transport-play":
            guard active else { return ["error":"AI host not ready"] }
            transportPlaying.store(true, ordering: .relaxed)
        case "transport-pause":
            guard active else { return ["error":"AI host not ready"] }
            transportPlaying.store(false, ordering: .relaxed)
        case "reload-prompts":
            // MODEL-PRESERVING RELOAD, NOT A BROWSER SYNTH FALLBACK.
            // Google's live UI calls set_text_prompts inside its own AU.
            // Swift's fullState setter alone does NOT re-embed prompts
            // while the model is loaded. Google's documented AU source
            // re-embeds saved strings after loading from a trusted bookmark
            // in a NEW instance. Capture that plugin-owned bookmark first.
            guard let list = request["prompts"] as? [String],
                  list.count == 5,
                  list.allSatisfy({ !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && $0.count <= 500 }) else {
                return ["error": "Five nonempty prompts required (maximum 500 characters each)"]
            }
            guard active, !loading, let au = generator?.auAudioUnit else {
                return ["error": "MRT2 must be running before updating its sound bank"]
            }
            guard nativeLoopPlayers.isEmpty &&
                  !nativeCaptureArmed.load(ordering: .relaxed) else {
                return ["error": "Finish and export native recordings before replacing the sound bank; AI was not stopped"]
            }
            let currentState = au.fullState ?? [:]
            if list == prompts,
               let items = currentState["MGRT_Prompts"] as? [[String: Any]],
               items.prefix(5).compactMap({ $0["text"] as? String }) == list {
                return report() // Already selected; never rebuild the AU for the same bank.
            }
            guard let granted = currentState["MGRT_ModelBookmark"] as? Data,
                  granted.count > 64 && granted.count < 1_048_576 else {
                // Crucial: do NOT stop a playing model just to discover
                // it cannot reload. Open Google's selector and select the
                // existing local model once to grant its bookmark.
                return ["error": "Google MRT2 has no reusable model bookmark yet. Select mrt2_small in the Google model window once, then retry. Current audio was not stopped."]
            }
            googleGrantedModelBookmark = granted
            googleGrantedModelName = (currentState["MGRT_ModelName"] as? String) ?? "mrt2_small"
            prompts = list
            selectModelInGoogleUI = false
            promptReloadPhase = "reinitializing"
            // One intentional AU replacement only AFTER the bookmark has
            // passed preflight. The new AU receives the new text alongside
            // Google's trusted model bookmark BEFORE it loads the model.
            stop()
            start()
        case "configure-prompts":
            // Google's AU reads the text strings while loading the model.
            // Changing fullState AFTER it is loaded doesn't update embeddings;
            // require a new ENABLE instead of pretending to hot-swap sound.
            guard !active && !loading,
                  let list = request["prompts"] as? [String],
                  list.count == 5,
                  list.allSatisfy({ !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && $0.count <= 500 }) else {
                return ["error":"Stop Magenta before saving five prompts (maximum 500 characters each)"]
            }
            prompts = list
        case "scene":
            guard let x = request["scene"] as? String, chords[x] != nil else {
                return ["error":"scene must be pyramid or fishes"]
            }
            // Re-selecting the same scene must not turn off notes currently
            // held by a browser click or the Google AU's built-in keyboard.
            if x != scene {
                allNotesOff()
                scene = x
                // MIDI scene selection changes the available chord voicing,
                // NOT the performer's manually chosen crossfade. Preserve blend.
                configure()
            }
        case "mix":
            guard let x = request["value"] as? Double, x.isFinite, x >= 0, x <= 1 else {
                return ["error":"blend must be 0..1"]
            }
            blend = Float(x);configure()
        case "drum-mix":
            guard let x = request["value"] as? Double, x.isFinite, x >= 0, x <= 1 else {
                return ["error":"drum-mix must be 0..1"]
            }
            drumBlend = Float(x);configure()
        case "drum-level":
            guard let x = request["value"] as? Double, x.isFinite, x >= 0, x <= 1.25 else {
                return ["error":"drum-level must be 0..1.25"]
            }
            drumLevel = Float(x);configure()
        case "lead-mix":
            guard let which = request["scene"] as? String, chords[which] != nil,
                  let x = request["value"] as? Double, x.isFinite, x >= 0, x <= 1 else {
                return ["error":"lead-mix requires pyramid/fishes scene and a 0..1 mix"]
            }
            leadMix[which] = Float(x);configure()
        case "volume":
            guard let x = request["value"] as? Double, x.isFinite, x >= 0, x <= 1 else {
                return ["error":"volume must be 0..1"]
            }
            level = Float(x);configure()
        case "reverb":
            guard let x = request["value"] as? Double, x.isFinite, x >= 0, x <= 1 else {
                return ["error":"reverb must be 0..1"]
            }
            reverbAmount = Float(x);configure()
        case "mute":
            guard let x = request["value"] as? Bool else {
                return ["error":"mute requires boolean"]
            }
            muted = x;configure()
        case "drums":
            guard let allowed = request["value"] as? Bool else {
                return ["error":"drums requires boolean"]
            }
            aiDrumsAllowed = allowed;configure()
        case "tempo":
            guard let x = request["bpm"] as? Double, x.isFinite, x >= 60, x <= 190 else {
                return ["error":"tempo must be 60..190 BPM"]
            }
            tempoBpm = x
            // Re-anchor to avoid a 0-beat reset event after tempo edits.
            tempoStart = ProcessInfo.processInfo.systemUptime - 60 / x
        case "note":
            guard active, let n = request["note"] as? Int, (0...127).contains(n) else {
                return ["error":"AI host not ready or invalid MIDI note"]
            }
            let midiNote = UInt8(n)
            if !melodyHeld.contains(midiNote) {
                melodyHeld.insert(midiNote)
                rawMIDI([0x90, midiNote, 82])
            }
        case "note-off":
            guard let n = request["note"] as? Int, (0...127).contains(n) else {
                return ["error":"invalid MIDI note"]
            }
            let midiNote = UInt8(n)
            if melodyHeld.contains(midiNote) {
                melodyHeld.remove(midiNote)
                if !held.contains(midiNote) { rawMIDI([0x80, midiNote, 0]) }
            }
        case "chord-hold":
            // Explicit performer-controlled minimum MIDI chord sustain.
            // Preserve the existing 480ms Futureproof default until a
            // Film Club user deliberately chooses a longer held-note sound.
            guard let seconds = request["seconds"] as? Double,
                  seconds.isFinite, seconds >= 0.2, seconds <= 4.8 else {
                return ["error":"chord-hold requires finite seconds between 0.2 and 4.8"]
            }
            minimumChordHoldSeconds = seconds
        case "chord":
            guard active, let i = request["index"] as? Int,
                  chords[scene] != nil, (0..<4).contains(i) else {
                return ["error":"AI host not ready or invalid chord index"]
            }
            let harmony = request["harmony"] as? String ?? scene
            guard let nextNotes = chords[harmony] else {
                return ["error": "harmony must be an existing or Night Sketch palette"]
            }
            // Optional Film Club low-cello voicing. The *same* suspended
            // chord is played an octave below piano, giving the cello and
            // harmonium prompt a genuine bass-register MIDI foundation.
            // Normal Futureproof piano, violin and drum chords stay put.
            let octave = request["octave"] as? Int ?? 0
            guard (octave == 0 || octave == -12),
                  !request.keys.contains("octave") || request["octave"] is Int else {
                return ["error":"chord octave must be 0 or -12 semitones"]
            }
            let next = nextNotes[i].map { UInt8(Int($0) + octave) }
            if request["legato"] as? Bool == true {
                // Loop playback: retain common tones instead of sending
                // note-off/on pairs at every chord transition. A chord held
                // across the loop seam can therefore remain truly sustained.
                cancelPendingChordRelease()
                let previousNotes = Set(held), nextNotes = Set(next)
                for note in held where !nextNotes.contains(note) && !melodyHeld.contains(note) {
                    rawMIDI([0x80, note, 0])
                }
                held = next
                chordStartedAt = ProcessInfo.processInfo.systemUptime
                for note in held where !previousNotes.contains(note) && !melodyHeld.contains(note) {
                    rawMIDI([0x90, note, 77])
                }
            } else {
                // Manual taps remain articulated, preserving playability.
                noteOff()
                held = next
                chordStartedAt = ProcessInfo.processInfo.systemUptime
                for note in held where !melodyHeld.contains(note) { rawMIDI([0x90, note, 77]) }
            }
        case "release":
            releaseChordAfterMinimumHold()
        default: return ["error":"unknown operation"]
        }
        return report()
    }
}

let host = MRT2Host()
// The reader must not block AVAudioUnit.instantiate callbacks on the main queue.
// Keep all AU graph/state operations on main; stdin IO happens off-thread.
DispatchQueue.global(qos: .userInitiated).async {
    while let line = readLine(strippingNewline: true) {
        guard let data = line.data(using: .utf8),
              let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else {
            FileHandle.standardOutput.write(Data("{\"error\":\"invalid JSON\"}\n".utf8))
            continue
        }
        DispatchQueue.main.async {
            let value = host.command(json)
            let output = (try? JSONSerialization.data(withJSONObject: value, options: [.sortedKeys]))
                ?? Data("{\"error\":\"serialization failed\"}".utf8)
            FileHandle.standardOutput.write(output + Data([10]))
        }
    }
    DispatchQueue.main.async { host.stop();exit(0) }
}
// AppKit's event loop is needed for interactive controls in the official
// remote AUv3 view controller. The stdin IPC reader still runs separately.
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
app.run()
