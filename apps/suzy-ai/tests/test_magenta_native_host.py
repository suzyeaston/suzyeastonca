"""Native MRT2 guard tests: launching the stage opts in once, not each page refresh."""
from pathlib import Path
import os
import tempfile
import unittest
from unittest.mock import patch, MagicMock
from suzy_ai.music.magenta_native_host import NativeMagentaHost, PROMPTS, ACTIONS, native_capture_wav


class NativeMRT2Tests(unittest.TestCase):
    def setUp(self):
        self.host = NativeMagentaHost(binary=Path("/nonexistent/MRT2"))

    def tearDown(self):
        self.host.close()

    def test_native_does_not_start_while_browser_is_open(self):
        self.assertEqual(self.host.status()["phase"], "not-running")
        self.assertFalse(self.host.status()["model_audio_confirmed"])
        self.assertFalse(self.host.status()["build_available"])
        self.assertIsNone(self.host.process)
        self.assertIn("pyramid", PROMPTS)
        self.assertIn("fishes", PROMPTS)
        self.assertNotEqual(PROMPTS["pyramid"], PROMPTS["fishes"])

    def test_reject_invalid_controls_without_forking_model(self):
        invalid = [
            ("chord", {"index": True}), ("chord", {"index": 4}),
            ("chord", {"index":0, "octave":-24}),
            ("chord", {"index":0, "octave":12}),
            ("chord", {"index":0, "octave":False}),
            ("chord", {"index":0, "octave":"-12"}),
            ("chord-hold", {"seconds":0.1}),
            ("chord-hold", {"seconds":9}),
            ("chord-hold", {"seconds":float("nan")}),
            ("chord-hold", {"seconds":True}),
            ("chord-hold", {"seconds":"2.4"}),
            ("scene", {"scene":"bad"}), ("mix", {"value":2}),
            ("mix", {"value":"0.3"}), ("volume", {"value":-1}),
            ("mute", {"value":1}), ("drums", {"value":1}), ("drums", {"value":"yes"}), ("start", {"model":"remote"}),
            ("release", {"index":1}), ("other",{}),
            ("tempo", {"bpm": 240}), ("tempo", {"bpm": True}),
            ("note", {"note": -1}), ("note", {"note": 128}),
            ("note-off", {"note": "60"}),
            ("drum-mix", {"value": -0.1}),
            ("drum-mix", {"value": 1.1}),
            ("drum-mix", {"value": "0.3"}),
            ("drum-level", {"value": -0.1}),
            ("drum-level", {"value": 1.26}),
            ("drum-level", {"value": "0.4"}),
            ("drum-level", {"value": True}),
        ]
        for cmd,data in invalid:
            with self.subTest(action=cmd, data=data), self.assertRaises(ValueError):
                self.host.command(cmd, data)
        self.assertIsNone(self.host.process)

    def test_start_is_only_user_initiated_and_requires_binary(self):
        with patch("suzy_ai.music.magenta_native_host.platform.system", return_value="Darwin"):
            with self.assertRaisesRegex(RuntimeError, "not built"):
                self.host.command("start", {})
        self.assertIsNone(self.host.process)

    def test_distinct_real_native_actions_have_explicit_schemas(self):
        for op in ("start", "stop", "status", "scene", "mix", "volume", "mute", "chord", "release", "tempo", "note", "note-off"):
            self.assertIn(op, ACTIONS)
        self.assertEqual(ACTIONS["chord"], {"index"})
        self.assertEqual(ACTIONS["chord-hold"], {"seconds"})
        self.assertEqual(ACTIONS["scene"], {"scene"})
        self.assertEqual(ACTIONS["show-au-ui"], set())
        self.assertEqual(ACTIONS["show-au-ui-safe"], set())
        self.assertEqual(ACTIONS["mute"], {"value"})
        self.assertEqual(ACTIONS["drums"], {"value"})
        self.assertEqual(ACTIONS["tempo"], {"bpm"})
        self.assertEqual(ACTIONS["note"], {"note"})

        self.assertEqual(ACTIONS["configure-prompts"], {"prompts"})
        self.assertEqual(ACTIONS["reload-prompts"], {"prompts"})

    def test_app_launch_starts_one_worker_and_reports_progress(self):
        with patch("suzy_ai.music.magenta_native_host.Thread") as thread:
            self.host.launch_async()
            self.host.launch_async()
            thread.assert_called_once()
            self.assertEqual(self.host.status()["phase"], "starting")
            self.assertFalse(self.host.status()["model_audio_confirmed"])
            self.assertIsNone(self.host.process)

    def test_failed_native_host_reports_error_without_faking_audio(self):
        self.host.launch_error = "MRT2 Small model missing"
        self.assertEqual(self.host.status()["phase"], "failed")
        self.assertIn("missing", self.host.status()["error"])
        self.assertFalse(self.host.status()["model_audio_confirmed"])

    def test_registered_mrt2_au_component_codes_match_official_manifest(self):
        # Google's current MRT2_AU.appex Info.plist registers MGR2, not
        # the older MGRT constant used in the implementation source.
        # Do not regress to looking only for an unregistered subtype.
        root = Path(__file__).resolve().parents[1]
        swift = (root / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn("0x4D475232", swift)  # MGR2, current AUv3
        self.assertIn("0x4D475254", swift)  # MGRT, legacy fallback
        self.assertIn("components(matching: googleMusicDevice)", swift)
        self.assertIn("currentMRT2", swift)
        self.assertIn("legacyMRT2", swift)

    def test_google_prompt_status_is_derived_from_actual_au_fullstate(self):
        source = (Path(__file__).resolve().parents[1]
                  / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn('let auState = generator?.auAudioUnit.fullState', source)
        self.assertIn('auState?["MGRT_Prompts"]', source)
        self.assertIn('"au_prompt_texts": actualAUPrompts ?? []', source)
        self.assertIn('"au_prompt_readback_available": available', source)
        self.assertIn('"au_prompt_bank_matches_host": sameBank', source)
        self.assertIn('"au_prompt_embeddings_verified": false', source)
        self.assertIn('"text_prompts": prompts', source)
        self.assertLess(source.index('let auState = generator?.auAudioUnit.fullState'),
                        source.index('return [', source.index('func report() ->')),
                        "AU state should be read before emitting report")
        
    def test_native_transport_is_moving_or_google_au_writes_silence(self):
        # Google's MRT2 render block requires UI play OR moving DAW transport.
        # A running AVAudioEngine alone is insufficient to hear the generator.
        source = (Path(__file__).resolve().parents[1]
                  / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn("unit.auAudioUnit.transportStateBlock =", source)
        self.assertIn("flags?.pointee = self.transportPlaying.load(ordering: .relaxed) ? .moving : []", source)
        self.assertIn("samplePosition?.pointee = seconds * 48000.0", source)
        self.assertIn('"transport_context_supplied": hostTransportSupplied', source)
        self.assertIn('"transport_moving":', source)
        self.assertLess(
            source.index("unit.auAudioUnit.transportStateBlock ="),
            source.index("try audio.start()"),
            "The AU must receive transport before render resources are started",
        )

    def test_native_transport_play_pause_is_lock_free_and_real(self):
        source = (Path(__file__).resolve().parents[1]
                  / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn("import Synchronization", source)
        self.assertIn("Atomic<Bool>", source)
        self.assertIn('SUZY_MRT2_TRANSPORT_AUTOPLAY', source)
        self.assertIn('case "transport-play":', source)
        self.assertIn('case "transport-pause":', source)
        self.assertIn('transportPlaying.store(false, ordering: .relaxed)', source)
        self.assertIn('"transport_playing"', source)
        self.assertIn('"native_loop_capture_supported": generator != nil && engine?.isRunning == true', source)
        from suzy_ai.music.magenta_native_host import ACTIONS
        self.assertEqual(ACTIONS["transport-play"], frozenset())
        self.assertEqual(ACTIONS["transport-pause"], frozenset())

    def test_gate_off_diagnostic_defaults_to_existing_behavior(self):
        source = (Path(__file__).resolve().parents[1]
                  / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn('ProcessInfo.processInfo.environment["SUZY_MRT2_MIDI_GATE"] != "0"', source)
        self.assertIn('parameter(45, midiGateEnabled ? 1.0 : 0.0)', source)
        self.assertIn('"midi_gate_parameter_readback"', source)
        self.assertIn('"midi_gate_enabled"', source)

    def test_native_browser_chords_are_held_long_enough_for_neural_control(self):
        # A rapid mouse tap used to send an immediate note-off after a note-on,
        # unlike playing Google's on-screen AU keyboard. The AU responds to
        # frame-level pitch activity, so give short clicks time to be audible.
        source = (Path(__file__).resolve().parents[1]
                  / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn('SUZY_MRT2_CHORD_HOLD_MS', source)
        self.assertIn('Double(ProcessInfo.processInfo.environment', source)
        self.assertIn('?? 480', source)
        self.assertIn('private var pendingChordRelease: DispatchWorkItem?', source)
        self.assertIn('chordStartedAt = ProcessInfo.processInfo.systemUptime', source)
        self.assertIn('let remaining = max(0, minimumChordHoldSeconds - elapsed)', source)
        self.assertIn('DispatchQueue.main.asyncAfter(deadline: .now() + remaining, execute: work)', source)
        self.assertIn('case "release":\n            releaseChordAfterMinimumHold()', source)
        self.assertIn('private func cancelPendingChordRelease()', source)
        self.assertIn('pendingChordRelease?.cancel()', source)
        self.assertIn('case "chord":', source)
        self.assertIn('            } else {\n                // Manual taps remain articulated', source)
        self.assertIn('                noteOff()\n                held = next', source)
        self.assertIn('                chordStartedAt = ProcessInfo.processInfo.systemUptime', source)
        self.assertIn('"chord_min_hold_ms": Int(minimumChordHoldSeconds * 1000)', source)
        self.assertIn('"chord_release_pending": pendingChordRelease != nil', source)

    def test_accelerando_four_chord_bank_is_isolated_from_original_pyramid(self):
        source = (Path(__file__).resolve().parents[1]
                  / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn('"accelerando": [[52, 55, 59, 64], [52, 56, 59, 62], [57, 60, 64, 69], [52, 56, 59, 64]]', source)
        self.assertIn('"pyramid": [[54, 58, 61, 66]', source)
        self.assertIn('data["harmony"] not in ("pyramid", "fishes", "accelerando", *VOICE_HARMONIES)',
                      (Path(__file__).resolve().parents[1]
                       / "suzy_ai/music/magenta_native_host.py").read_text())
        self.assertIn('harmony must be an existing or Night Sketch palette', source)
        self.assertEqual(ACTIONS["chord"], {"index"})

    def test_film_low_cello_chord_option_requires_exact_octave(self):
        source = (Path(__file__).resolve().parents[1]
                  / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn('request["octave"] as? Int ?? 0', source)
        self.assertIn('octave == 0 || octave == -12', source)
        self.assertIn('nextNotes[i].map { UInt8(Int($0) + octave) }', source)
        self.assertIn('guard (octave == 0 || octave == -12)', source)
        self.assertIn("chord", ACTIONS)
        self.assertEqual(ACTIONS["chord"], {"index"})

    def test_film_club_native_sustain_does_not_change_futureproof_default(self):
        source = (Path(__file__).resolve().parents[1]
                  / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn("private var minimumChordHoldSeconds", source)
        self.assertIn('?? 480', source)
        self.assertIn('case "chord-hold":', source)
        self.assertIn('seconds >= 0.2, seconds <= 4.8', source)
        self.assertIn("minimumChordHoldSeconds = seconds", source)
        self.assertIn('"chord_min_hold_ms": Int(minimumChordHoldSeconds * 1000)', source)
        self.assertIn("cancelPendingChordRelease()", source)
        self.assertIn("releaseChordAfterMinimumHold()", source)

    def test_reselecting_same_native_scene_does_not_cancel_current_notes(self):
        source = (Path(__file__).resolve().parents[1]
                  / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        start = source.index('        case "scene":')
        end = source.index('        case "mix":', start)
        scene = source[start:end]
        self.assertIn('if x != scene {', scene)
        self.assertIn('allNotesOff()', scene)
        self.assertLess(scene.index('if x != scene {'), scene.index('allNotesOff()'))
        self.assertNotIn('allNotesOff();scene = x;', scene)

    def test_implicit_cross_process_bookmark_is_explicitly_opt_in(self):
        source = (Path(__file__).resolve().parents[1]
                  / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn('SUZY_MRT2_BOOKMARK_MODE', source)
        self.assertIn('"implicit_cross_process"', source)
        self.assertIn('"explicit_app_scoped"', source)
        self.assertIn('options: implicit ? [] : [.withSecurityScope]', source)
        self.assertIn('"bookmark_self_resolution_verified"', source)
        self.assertIn('"bookmark_recipient_verified": false', source)
        # The diagnostic must not present a host-side self-check as
        # successful MLX initialization inside Google's AUv3 extension.
        self.assertIn('self.bookmarkScopeVerified = false', source)

    def test_google_custom_view_api_imports_and_links_coreaudiokit(self):
        root = Path(__file__).resolve().parents[1]
        swift = (root / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        build = (root / "scripts/build-toaster-magenta.sh").read_text()
        self.assertIn("import CoreAudioKit", swift)
        self.assertIn("-framework CoreAudioKit", build)
        self.assertIn("unit.auAudioUnit.requestViewController", swift)

    def test_google_native_picker_avoids_cross_identity_bookmark(self):
        source = (Path(__file__).resolve().parents[1]
                  / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn('SUZY_MRT2_MODEL_VIA_UI', source)
        self.assertIn('state.removeValue(forKey: "MGRT_ModelBookmark")', source)
        self.assertIn('state.removeValue(forKey: "MGRT_ModelName")', source)
        self.assertIn('unit.auAudioUnit.requestViewController', source)
        self.assertIn('case "show-au-ui": showGoogleAUInterface()', source)
        self.assertIn('case "show-au-ui-safe":', source)
        safe_start = source.index('case "show-au-ui-safe":')
        safe_end = source.index('case "transport-play":', safe_start)
        safe_action = source[safe_start:safe_end]
        self.assertIn('guard (selectModelInGoogleUI || googleGrantedModelBookmark != nil), active, !loading else', safe_action)
        self.assertIn('showGoogleAUInterface()', safe_action)
        self.assertNotIn('stop()', safe_action)
        self.assertNotIn('start()', safe_action)
        self.assertIn('app.run()', source)
        self.assertIn('"native_model_selection_required"', source)
        self.assertIn('"native_au_ui_visible"', source)

    def test_google_bookmark_reload_preflights_before_stopping_active_au(self):
        # Google-created bookmarks belong to the extension identity;
        # rebuilding a selected model with Swift's bookmark loses audio.
        swift = (Path(__file__).resolve().parents[1]
                 / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn('case "reload-prompts":', swift)
        self.assertIn('googleGrantedModelBookmark', swift)
        self.assertIn('"google_model_bookmark_available": hasPluginBookmark', swift)
        self.assertIn('state["MGRT_ModelBookmark"] = googleBookmark', swift)
        self.assertIn('state["MGRT_Prompts"] = weighted', swift)
        block = swift[swift.index('case "reload-prompts":'):
                      swift.index('case "configure-prompts":')]
        self.assertIn('currentState["MGRT_ModelBookmark"] as? Data', block)
        self.assertIn('nativeLoopPlayers.isEmpty', block)
        self.assertIn('nativeCaptureArmed.load(ordering: .relaxed)', block)
        self.assertIn('guard let granted', block)
        self.assertLess(block.index('guard let granted'), block.index('stop()'))
        self.assertLess(block.index('googleGrantedModelBookmark = granted'), block.index('stop()'))
        self.assertLess(block.index('prompts = list'), block.index('stop()'))
        self.assertIn('start()', block)
        self.assertEqual(block.count('stop()'), 1)
        self.assertEqual(block.count('start()'), 1)
        self.assertIn('showGoogleAUInterface()', swift)
        self.assertNotIn('filmSynthKeys', swift)
        self.assertIn('self.promptReloadPhase = "model-requested-awaiting-audio"', swift)

    def test_google_bookmark_reload_rejects_invalid_prompts_without_process(self):
        valid = ['glassy FM synth', 'analog sub bass', 'supersaw',
                 'granular sparkle', 'glitch club']
        invalid = [[], ['only one'], [''] * 5, ['x'*501] * 5,
                   [True] * 5, valid + ['extra']]
        for value in invalid:
            with self.subTest(prompts=value), self.assertRaises(ValueError):
                self.host.command('reload-prompts', {'prompts': value})
        self.assertIsNone(self.host.process)

    def test_google_picker_action_requires_existing_native_process(self):
        with self.assertRaisesRegex(RuntimeError, "not running"):
            self.host.command("show-au-ui", {})
        # The action cannot start or fork a second native model.
        self.assertIsNone(self.host.process)

    def test_google_model_picker_switches_same_au_out_of_bookmark_mode(self):
        swift = (Path(__file__).resolve().parents[1]
                 / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn('"native_au_ui_error"', swift)
        self.assertIn('"native_au_ui_request_count"', swift)
        self.assertIn('auUIRequestCount += 1', swift)
        self.assertIn('self.auUIError = "Google MRT2 AU did not return', swift)
        self.assertIn('private var selectModelInGoogleUI =', swift)
        self.assertIn('private var showGoogleUIAfterRestart = false', swift)
        self.assertIn('if !selectModelInGoogleUI && googleGrantedModelBookmark == nil {', swift)
        self.assertIn('selectModelInGoogleUI = true', swift)
        self.assertIn('showGoogleUIAfterRestart = true', swift)
        self.assertIn('self.showGoogleAUInterface()', swift)
        self.assertIn('state.removeValue(forKey: "MGRT_ModelBookmark")', swift)
        self.assertIn('state.removeValue(forKey: "MGRT_ModelName")', swift)
        self.assertNotIn('guard selectModelInGoogleUI else', swift)
        self.assertIn('let app = NSApplication.shared', swift)
        # One generator instance in the same host, no second Popen.
        self.assertEqual(swift.count('AVAudioUnit.instantiate(with:'), 1)

    def test_native_loop_chord_legato_is_optional_and_validated(self):
        from suzy_ai.music.magenta_native_host import ACTIONS
        self.assertEqual(ACTIONS["chord"], {"index"})
        swift = (Path(__file__).resolve().parents[1]
                 / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn('if request["legato"] as? Bool == true {', swift)
        self.assertIn('let previousNotes = Set(held), nextNotes = Set(next)', swift)
        self.assertIn('!previousNotes.contains(note)', swift)
        self.assertIn('!nextNotes.contains(note)', swift)
        self.assertIn('cancelPendingChordRelease()', swift)
        # Missing native process is expected; a valid payload must pass schema
        # validation and reach that check instead of raising ValueError.
        for action in ({"index": 0}, {"index": 1, "legato": True},
                       {"index": 1, "legato": False}):
            with self.subTest(action=action), self.assertRaises(RuntimeError):
                self.host.command("chord", action)
        for invalid in ({"index": 0, "legato": "yes"},
                        {"index": 0, "legato": 1},
                        {"index": 0, "legato": None},
                        {"index": 0, "legato": True, "extra": 5}):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                self.host.command("chord", invalid)

    def test_five_native_au_prompt_slots_and_live_weights(self):
        from suzy_ai.music.magenta_native_host import PROMPTS, ACTIONS
        self.assertEqual(list(PROMPTS), [
            "pyramid", "fishes", "pyramid_violin", "fishes_guitar", "jazz_drums",
        ])
        self.assertEqual(ACTIONS["lead-mix"], {"scene", "value"})
        self.assertIn("violin", PROMPTS["pyramid_violin"])
        self.assertIn("celesta", PROMPTS["fishes_guitar"])
        self.assertIn("jazz-rock", PROMPTS["jazz_drums"])
        self.assertIn("snare ghost notes", PROMPTS["jazz_drums"])
        self.assertIn("steady pulse", PROMPTS["jazz_drums"])
        self.assertLessEqual(len(PROMPTS["jazz_drums"]), 500)
        self.assertEqual(ACTIONS["drum-mix"], {"value"})
        swift = (Path(__file__).resolve().parents[1]
                 / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn('list.count == 5', swift)
        self.assertIn('state["MGRT_Prompts"] = weighted + (0..<1)', swift)
        for address in range(10, 16):
            self.assertIn(f'parameter({address},', swift)
        self.assertIn('case "lead-mix":', swift)
        self.assertIn('leadMix[which] = Float(x);configure()', swift)
        self.assertIn('"prompt_slot_count": prompts.count', swift)
        self.assertIn('"prompt_weights": (10...14).map', swift)
        self.assertIn('parameter(14, max(0, min(1.25, drumBlend * drumLevel)))', swift)
        self.assertIn('let music = 1.0 - drumBlend', swift)
        self.assertIn('case "drum-mix":', swift)
        self.assertIn('drumBlend = Float(x);configure()', swift)
        # All five native defaults must mirror the Python prompt presets.
        self.assertIn(PROMPTS["pyramid"], swift)
        self.assertIn(PROMPTS["fishes"], swift)

    def test_lead_mix_requires_valid_scene_and_normalized_amount(self):
        for bad in (
            {"scene":"pyramid","value":-1},
            {"scene":"fishes","value":1.1},
            {"scene":"bad","value":0.3},
            {"scene":"pyramid","value":"0.5"},
            {"scene":"pyramid","value":True},
        ):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                self.host.command("lead-mix", bad)
        self.assertIsNone(self.host.process)

    def test_native_prompt_validation(self):
        bad = [
            {"prompts": ["", "nice"]},
            {"prompts": ["a" * 501, "nice"]},
            {"prompts": ["nice", 12]},
            {"prompts": ["a", "b", "c", "d"]},
            {"prompts": "nice"},
        ]
        for data in bad:
            with self.subTest(data=data), self.assertRaises(ValueError):
                self.host.command("configure-prompts", data)


    def test_updates_native_binary_when_swift_source_changes(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            binary = root / ".build" / "toaster-magenta-host"
            binary.parent.mkdir(parents=True)
            binary.write_text("old")
            source = root / "apps" / "toaster-magenta" / "ToasterMagentaHost.swift"
            source.parent.mkdir(parents=True)
            source.write_text("new")
            os.utime(binary, (1000, 1000))
            os.utime(source, (2000, 2000))
            host = NativeMagentaHost(binary=binary)
            completed = MagicMock()
            completed.returncode = 0
            completed.stdout = ""
            completed.stderr = ""
            with patch("suzy_ai.music.magenta_native_host.ROOT", root), \
                 patch("suzy_ai.music.magenta_native_host.EXECUTABLE", binary), \
                 patch("suzy_ai.music.magenta_native_host.platform.system", return_value="Darwin"), \
                 patch("suzy_ai.music.magenta_native_host.subprocess.run", return_value=completed) as build, \
                 patch.object(host, "_register_installed_au", return_value=None), \
                 patch.object(host, "_start"), \
                 patch.object(host, "_request", return_value={"phase": "host-running"}):
                host._launch_worker()
                build.assert_called_once()
                self.assertFalse(host.launching)
                self.assertEqual(host.launch_error, "")

    def test_registers_existing_official_au_extension_only(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            app = folder / "MRT2 (AU).app"
            extension = app / "Contents" / "PlugIns" / "MRT2_AU.appex"
            extension.mkdir(parents=True)
            result = MagicMock(returncode=0, stderr="", stdout="")
            with patch("suzy_ai.music.magenta_native_host.subprocess.run", return_value=result) as cmd:
                registered = self.host._register_installed_au(app_paths=[app])
            self.assertEqual(registered, str(app))
            cmd.assert_called_once()
            self.assertEqual(cmd.call_args.args[0], ["pluginkit", "-a", str(extension)])

    def test_does_not_mistake_jam_or_collider_for_audio_unit(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            for name in ["MRT2 - Jam.app", "MRT2 - Collider.app"]:
                (root / name).mkdir()
            with patch("suzy_ai.music.magenta_native_host.subprocess.run") as run:
                found = self.host._register_installed_au(
                    app_paths=[root / "MRT2 - Jam.app", root / "MRT2 - Collider.app"]
                )
            self.assertIsNone(found)
            run.assert_not_called()

    def test_registration_failure_gives_repair_path_without_bypassing_it(self):
        with tempfile.TemporaryDirectory() as temp:
            app = Path(temp) / "MRT2 (AU).app"
            (app / "Contents/PlugIns/MRT2_AU.appex").mkdir(parents=True)
            result = MagicMock(returncode=1, stderr="denied", stdout="")
            with patch("suzy_ai.music.magenta_native_host.subprocess.run", return_value=result):
                with self.assertRaisesRegex(RuntimeError, "Open MRT2"):
                    self.host._register_installed_au(app_paths=[app])


    def test_native_percussion_filter_is_audio_generation_control_not_drum_midi(self):
        swift = (Path(__file__).resolve().parents[1]
                 / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn('case "drums":', swift)
        self.assertIn('private var aiDrumsAllowed = false', swift)
        self.assertIn('parameter(39, aiDrumsAllowed ? 0.0 : 1.0)', swift)
        self.assertIn('"ai_drums_allowed": aiDrumsAllowed', swift)
        self.assertIn('"drum_filter_parameter_readback"', swift)
        self.assertIn('aiDrumsAllowed = allowed;configure()', swift)
        self.assertNotIn('rawMIDI([0x99', swift)


if __name__ == "__main__":
    unittest.main()

class NativeCaptureSecurityTests(unittest.TestCase):
    def test_native_wav_is_only_served_by_uuid_inside_fixed_capture_folder(self):
        capture_id = "12345678-1234-1234-abcd-1234567890ab"
        with tempfile.TemporaryDirectory() as folder:
            with patch("suzy_ai.music.magenta_native_host.CAPTURE_DIR", Path(folder)):
                expected = b"RIFF" + bytes(44)
                (Path(folder) / (capture_id + ".wav")).write_bytes(expected)
                self.assertEqual(native_capture_wav(capture_id), expected)
                self.assertEqual(native_capture_wav(capture_id, consume=True), expected)
                self.assertFalse((Path(folder) / (capture_id + ".wav")).exists(), "temporary AU WAV released after transfer")
                for bad in ("../../etc/passwd", "a.wav", capture_id + "/../../secret", "not-a-uuid"):
                    with self.subTest(bad=bad), self.assertRaises(ValueError):
                        native_capture_wav(bad)
                with self.assertRaises(FileNotFoundError):
                    native_capture_wav("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")

    def test_native_capture_command_fields_are_validated_before_host_launch(self):
        host = NativeMagentaHost(binary=Path("/nonexistent/host"))
        for operation, args in [
            ("capture-start", {"seconds": False}),
            ("capture-start", {"seconds": 500}),
            ("capture-start", {"seconds": 0}),
            ("capture-start", {"seconds": "8"}),
            ("capture-status", {"id": "../outside"}),
            ("capture-stop", {"id": "not-uuid"}),
            ("capture-start", {"seconds": 8, "path": "/tmp/out"}),
        ]:
            with self.subTest(operation=operation, args=args), self.assertRaises(ValueError):
                host.command(operation, args)
        self.assertIsNone(host.process)

    def test_native_memory_first_replay_is_immediate_and_phase_locked(self):
        """The first live-loop should never await a complete extra measure."""
        swift = (Path(__file__).resolve().parents[1]
                 / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        start = swift.index("private func startNativeMemoryLoop")
        stop = swift.index("private func setNativeLoopVolume", start)
        playback = swift[start:stop]
        self.assertIn("let phaseTicks = scheduled > first ?", playback)
        self.assertIn("let phaseFrames = Int(", playback)
        self.assertIn("reverseRange(dst[channel], 0, phaseFrames)", playback)
        self.assertIn("reverseRange(dst[channel], phaseFrames, frames)", playback)
        self.assertIn("player.play(at: AVAudioTime(hostTime: scheduled))", playback)
        self.assertIn('"native_loop_start_mode": "immediate_phase_locked"', playback)
        self.assertNotIn("let repeats =", playback)
        self.assertNotIn("NEXT complete boundary", playback)
        self.assertIn("AVAudioTime.hostTime(forSeconds: 0.075)", playback)
        # No new second path into the AU capture bus and no duplicate engine.
        self.assertIn("audio.connect(player, to: audio.mainMixerNode, format: format)", playback)
        self.assertNotIn("audio.connect(player, to: reverbUnit", playback)

    def test_direct_native_memory_loop_commands_validate_real_time_audio_payloads(self):
        host = NativeMagentaHost(binary=Path("/nonexistent/MRT2"))
        self.assertEqual(ACTIONS["loop-volume"], {"id", "value"})
        self.assertEqual(ACTIONS["loop-remove"], {"id"})
        self.assertEqual(ACTIONS["drum-level"], {"value"})
        uuid = "00000000-0000-4000-8000-000000000001"
        valid = [
            ("capture-stop", {"id": uuid, "live_loop": True,
                              "preroll_seconds": 0.35, "period_seconds": 2.8}),
            ("chord", {"index": 1, "harmony": "fishes", "legato": True}),
            ("chord", {"index": 2, "harmony": "pyramid"}),
            ("drum-level", {"value": 0}),
            ("drum-level", {"value": 0.65}),
            ("drum-level", {"value": 1.25}),
            ("loop-volume", {"id": uuid, "value": 0.8}),
            ("loop-remove", {"id": uuid}),
        ]
        for op, args in valid:
            with self.subTest(valid=(op, args)), self.assertRaises(RuntimeError):
                host.command(op, args)
        invalid = [
            ("capture-stop", {"id": uuid, "live_loop": "yes", "preroll_seconds": 0,
                              "period_seconds": 2}),
            ("capture-stop", {"id": uuid, "live_loop": True, "preroll_seconds": -1,
                              "period_seconds": 2}),
            ("capture-stop", {"id": uuid, "live_loop": True, "preroll_seconds": 0,
                              "period_seconds": 0}),
            ("chord", {"index": 2, "harmony": "incorrect"}),
            ("loop-volume", {"id": uuid, "value": 1.3}),
            ("loop-remove", {"id": "not-uuid"}),
        ]
        for op, args in invalid:
            with self.subTest(invalid=(op, args)), self.assertRaises(ValueError):
                host.command(op, args)

    def test_drum_prompt_fader_changes_fifth_native_weight_not_saved_pcm(self):
        root = Path(__file__).resolve().parents[1]
        swift = (root / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        self.assertIn('case "drum-level":', swift)
        self.assertIn('drumBlend * drumLevel', swift)
        self.assertIn('"drum_prompt_level": Double(drumLevel)', swift)
        self.assertIn('parameter(14, max(0, min(1.25, drumBlend * drumLevel)))', swift)

    def test_native_audio_tap_not_just_boolean_diagnostics(self):
        root = Path(__file__).resolve().parents[1]
        swift = (root / "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        for marker in ('func collectNativeCapture(', 'private func startNativeCapture(',
                       'reverb.installTap(', 'self?.collectNativeCapture(buffer, at: when)',
                       'case "capture-start":', 'case "capture-stop":',
                       '"native_loop_capture_supported": generator != nil'):
            self.assertIn(marker, swift)

    def test_accelerando_startup_configures_before_start(self):
        from unittest.mock import patch
        from suzy_ai.music.film_club_pyramid import FILM_PROMPTS
        host = NativeMagentaHost(startup_prompts=FILM_PROMPTS, google_picker=True)
        with patch("platform.system", return_value="Darwin"), \
             patch.object(Path, "is_file", return_value=True), \
             patch.object(Path, "stat", return_value=type("Stat", (), {"st_mtime_ns": 1})()), \
             patch.object(host, "_register_installed_au"), \
             patch.object(host, "_start"), \
             patch.object(host, "_request", return_value={"phase":"initializing"}) as request:
            host._launch_worker()
        self.assertEqual([c.args[0]["op"] for c in request.call_args_list], ["configure-prompts", "start"])
        self.assertEqual(request.call_args_list[0].args[0]["prompts"], list(FILM_PROMPTS))
