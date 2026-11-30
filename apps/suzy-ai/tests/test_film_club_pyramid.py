"""Film Club must keep the authentic Pyramid loop engine and override view text only."""
from pathlib import Path
import re
import unittest

from suzy_ai.music.film_club_pyramid import (
    FILM_PROMPTS, PROMPT_IDS, ORIGINAL_PROMPTS, render_film_club_page
)
from suzy_ai.music.magenta_stage import PLAY_PAGE


class FilmClubPyramidTests(unittest.TestCase):
    def setUp(self):
        self.source = PLAY_PAGE.read_text(encoding="utf8")
        self.film = render_film_club_page(self.source, "test-stage-token")

    def test_original_source_and_existing_performance_controls_preserved(self):
        ids = set(re.findall(r'id="([^"]+)"', self.source))
        film_ids = set(re.findall(r'id="([^"]+)"', self.film))
        self.assertTrue(ids <= film_ids, sorted(ids - film_ids))
        for control in (
            "rhythm", "pedalClock", "nativeMemoryLoop", "silenceAllLoops",
            "nativeRecord-pyramid-chords", "nativeRecord-pyramid-lead",
            "nativeRecord-pyramid-textureLow", "nativeRecord-pyramid-textureHigh",
            "nativeRecord-drums-drums", "loopToggle-pyramid",
            "record-pyramid", "overdubAudio-pyramid", "vocalRecordPyramid",
            "savePyramidLoop", "setRecordStart", "setRecordStop", "aiEnable"
        ):
            self.assertIn(f'id="{control}"', self.film)
        for source in (
            "/toaster/arrangement.js",
            "/toaster/performance-timeline.js",
            "/toaster/track-view.js"
        ):
            self.assertIn(f'<script src="{source}">', self.film)
        self.assertIn("function startNativeInstrumentTake", self.film)
        self.assertIn("function toggleNativeSavedLoop", self.film)
        self.assertIn("function startAudioPrint", self.film)
        self.assertIn("function voiceLoop", self.film)
        self.assertIn("function emergencySilenceAllLoops", self.film)
        self.assertIn('id="filmControlBar"', self.film)
        self.assertEqual(
            PLAY_PAGE.read_text(encoding="utf8"), self.source,
            "Original Futureproof page must never be modified by rendering"
        )

    def test_oversized_screenshot_sections_are_gone_but_audio_stays_available(self):
        # No giant composition, audition, cue-card or expanded recording
        # surface. The original recorder is still accessible on demand.
        self.assertIn('id="filmControlBar"', self.film)
        self.assertNotIn('id="filmInstrumentTools"', self.film)
        self.assertIn('id="filmCueTools"', self.film)
        self.assertIn('id="filmRecordStudio"', self.film)
        self.assertNotIn('id="filmRecordStudio" open', self.film)
        self.assertNotIn('id="filmClubCues"', self.film)
        self.assertNotIn('id="filmAuditionPanel"', self.film)
        self.assertNotIn('class="film-cue-grid"', self.film)
        self.assertNotIn('class="film-recorder-spotlight"', self.film)
        self.assertNotIn('FILM CLUB · PYRAMID AFTERIMAGE · COMPOSITION MODE', self.film)
        self.assertNotIn('🔴 FILM CLUB RECORDING', self.film)
        for id_ in ('setRecordStart', 'setRecordStop', 'setRecordMic',
                    'setRecordStatus'):
            self.assertEqual(self.film.count(f'id="{id_}"'), 1)
            self.assertEqual(self.source.count(f'id="{id_}"'), 1)
        self.assertLess(self.film.index('</header>'),
                        self.film.index('id="filmControlBar"'))
        self.assertLess(self.film.index('id="filmLooper"'),
                        self.film.index('id="filmMixer"'))
        self.assertLess(self.film.index('id="rhythm"'),
                        self.film.index('id="filmRecordStudio"'))
        self.assertIn('async function startSetRecording()', self.film)
        self.assertIn('function stopSetRecording()', self.film)
        self.assertIn('<details class="advanced-session"><summary>',
                      self.source)
        self.assertNotIn('id="filmRecordStudio"', self.source)

    def test_five_different_prompts_are_only_in_film_view(self):
        self.assertEqual(len(PROMPT_IDS), 5)
        self.assertEqual(len(FILM_PROMPTS), 5)
        self.assertEqual(len(ORIGINAL_PROMPTS), 5)
        for id_, film_prompt, original_prompt in zip(
            PROMPT_IDS, FILM_PROMPTS, ORIGINAL_PROMPTS
        ):
            self.assertNotEqual(film_prompt, original_prompt)
            self.assertLessEqual(len(film_prompt), 500)
            self.assertIn(f'id="{id_}" maxlength="500">{film_prompt}</textarea>', self.film)
            self.assertNotIn(film_prompt + "</textarea>", self.source)
        self.assertIn('data-chord="3"><kbd>V</kbd><b>E</b>', self.film)
        self.assertIn("FILM CLUB: Z X C V", self.film)
        self.assertIn("Em → E7 → Am → E", self.film)
        self.assertNotIn("PYRAMID / ACCELERANDO · THE LIVING LOOP", self.film)
        self.assertIn('data-chord="1"><kbd>X</kbd><b>E7</b>', self.film)
        self.assertIn('pyramid:["Z","X","C","V"]', self.film)
        self.assertIn('KeyV:"v"', self.film)
        self.assertIn('harmony==="pyramid"?"accelerando":harmony', self.film)
        self.assertIn('harmony:which==="pyramid"?"accelerando":"fishes"', self.film)
        self.assertIn('names:["Em","E7","Am","E"]', self.film)
        self.assertIn('notes:[[52,55,59,64],[52,56,59,62],[57,60,64,69],[52,56,59,64]]', self.film)
        self.assertIn('names:["F♯","Gmaj7","A6","F♯"]', self.source)
        self.assertNotIn('KeyV:"v"', self.source)
        self.assertIn("ACCELERANDO", self.film)
        self.assertIn("LOOPER", self.film)
        self.assertIn("refuses to erase active native loops", self.film)
        self.assertIn("restart", self.film.lower())

    def test_livelier_film_prompts_and_groove_control_preserve_pyramid_harmony(self):
        self.assertIn('id="filmGrooveEnergy"', self.film)
        self.assertIn('id="filmGrooveReadout"', self.film)
        for option in (
            'value="drive">Propulsive electronica / breaks',
            'value="frame">Frame-drum electro / syncopated',
        ):
            self.assertIn(option, self.film)
        piano, bass, lead, glass, drums = FILM_PROMPTS
        # Electronic role and melodic-phrasing contract: FIVE prompts
        # for the original Google MRT2 model, not local browser presets.
        self.assertIn("FM synth piano", piano)
        self.assertIn("arpeggio cascades", piano)
        self.assertIn("offbeat chord stabs", piano)
        self.assertIn("analog monosynth bass", bass)
        self.assertIn("sidechain", bass.lower())
        self.assertIn("SYNTH LEAD", lead)
        self.assertIn("detuned supersaw", lead)
        self.assertIn("two-bar rising melody", lead)
        self.assertIn("portamento", lead)
        self.assertIn("COUNTERMELODY", glass)
        self.assertIn("granular shards", glass)
        self.assertIn("Answer the main supersaw lead", glass)
        self.assertIn("electronic club BEAT", drums)
        self.assertIn("half-time break", drums)
        for prompt in FILM_PROMPTS:
            self.assertIn("100 BPM", prompt)
            self.assertLessEqual(len(prompt), 500)
        self.assertIn("Em E7 Am E", lead)
        self.assertIn("Em E7 Am E", piano)
        self.assertIn('value="58" aria-label="Main electro pulse density"', self.film)
        self.assertIn('for="filmGrooveEnergy">58%</output>', self.film)
        self.assertIn('value="62" aria-label="Layered syncopated counter-rhythm volume"', self.film)
        self.assertIn('for="filmCounterRhythm">62%</output>', self.film)
        self.assertNotIn("NEON GROOVE:", self.film)
        self.assertIn("Em E7 Am E", piano)
        self.assertIn("100 BPM", piano)
        self.assertIn("3+3+2", bass)
        self.assertIn("3+3+2", drums)
        self.assertIn("100 BPM", drums)
        self.assertIn("half-time", drums)
        self.assertIn("stereo echo cloud", glass)
        self.assertNotIn('id="filmSynthKeys"', self.film)
        self.assertNotIn("neon-synth.js", self.film)
        self.assertNotIn("AI makes the atmosphere", self.film)
        self.assertIn('id="filmCounterRhythm"', self.film)
        self.assertIn('id="filmCounterReadout"', self.film)
        self.assertIn('id="filmGrooveEnergy"', self.film)
        self.assertNotIn('id="filmNoteHold"', self.film)
        self.assertNotIn('id="filmAuditionStatus"', self.film)
        self.assertNotIn('id="filmAuditionBlend"', self.film)
        self.assertIn('data-film-select="pyramid:textureLow"', self.film)
        self.assertNotIn('id="filmNoteHoldValue"', self.film)
        self.assertNotIn('id="filmNoteHold"', self.source)
        self.assertNotIn('id="filmCounterRhythm"', self.source)
        self.assertIn('value="house">Electro house · four-on-the-floor',
                      self.film)
        self.assertEqual(len(set(FILM_PROMPTS)), 5)
        # Don't ship song audio or change the original five prompt defaults.
        self.assertNotIn("<audio", self.film)
        for original in ORIGINAL_PROMPTS:
            self.assertNotIn(f">{original}</textarea>", self.film)
        self.assertIn('data-chord="3"><kbd>V</kbd><b>E</b>', self.film)
        self.assertIn('data-chord="1"><kbd>X</kbd><b>E7</b>', self.film)
        self.assertIn('pyramid:["Z","X","C","V"]', self.film)
        self.assertIn('KeyV:"v"', self.film)
        self.assertIn('harmony==="pyramid"?"accelerando":harmony', self.film)
        self.assertIn('harmony:which==="pyramid"?"accelerando":"fishes"', self.film)
        self.assertIn('names:["Em","E7","Am","E"]', self.film)
        self.assertIn('notes:[[52,55,59,64],[52,56,59,62],[57,60,64,69],[52,56,59,64]]', self.film)
        self.assertIn('names:["F♯","Gmaj7","A6","F♯"]', self.source)
        self.assertNotIn('KeyV:"v"', self.source)

    def test_native_google_prompt_bank_not_claimed_loaded_without_apply(self):
        # An HTML textarea is NOT the Google AU prompt bank. Show an
        # explicit control and honest verification status on the Film page.
        self.assertIn('id="filmSyncNativePrompts"', self.film)
        self.assertIn('id="filmNativePromptStatus"', self.film)
        self.assertIn('LOAD FIVE NEON SOUNDS INTO GOOGLE MRT2', self.film)
        self.assertIn('id="filmOpenGooglePrompts"', self.film)
        self.assertIn('id="filmGoogleEditorStatus"', self.film)
        self.assertIn('granted by Google', self.film)
        self.assertNotIn('↻ APPLY FILM CLUB SOUNDS TO MRT2', self.film)
        self.assertIn('CHECKING NATIVE HOST', self.film)
        self.assertIn('refuses to erase active native loops', self.film)
        self.assertIn('id="filmManualBridge"', self.film)
        self.assertIn('id="filmCopyStatus"', self.film)
        self.assertEqual(self.film.count('data-prompt-copy='), 5)
        self.assertIn("GOOGLE MRT2", self.film)
        self.assertNotIn('id="filmManualBridge"', self.source)
        self.assertNotIn('id="filmSyncNativePrompts"', self.source)

    def test_tokens_and_csp_sensitive_local_scripts(self):
        self.assertNotIn("__MAGENTA_TOKEN__", self.film)
        self.assertIn('const token="test-stage-token"', self.film)
        self.assertEqual(
            self.film.count('<script src="/film-club/soft-reset/film-club.js" defer>'), 1
        )
        self.assertNotIn('<script src="https:', self.film)
        self.assertNotIn('<script src="/film-club/soft-reset/audition.js" defer>', self.film)
        self.assertIn('id="filmExportCues"', self.film)

    def test_missing_anchor_fails_closed_instead_of_weak_partial_view(self):
        with self.assertRaisesRegex(ValueError, "prompt"):
            render_film_club_page(
                self.source.replace('id="promptPyramid"', 'id="renamed"'),
                "token"
            )
        with self.assertRaisesRegex(ValueError, "anchor"):
            render_film_club_page(self.source.replace("</header>", ""), "token")


    def test_fresh_sketch_bank_is_separate(self):
        from suzy_ai.music.film_club_pyramid import SKETCH_PROMPTS
        sketch = render_film_club_page(self.source, "token", sketch=True)
        self.assertIn('F♯m7 → Dmaj7 → Amaj7 → Esus4', sketch)
        self.assertIn('harmony==="pyramid"?"sketch":harmony', sketch)
        self.assertIn('harmony:which==="pyramid"?"sketch":"fishes"', sketch)
        self.assertIn('data-bank="sketch"', sketch)
        self.assertIn('id="compositionSave"', sketch)
        self.assertIn('/toaster/composition.js', sketch)
        self.assertIn(SKETCH_PROMPTS[0], sketch)
        self.assertNotIn(SKETCH_PROMPTS[0], self.film)
        self.assertNotIn('id="toastComposition"', self.source)

    def test_night_sketch_palette_voicings_match_native_and_scale(self):
        import html
        import json
        from suzy_ai.music.voice_harmony import VOICE_PALETTES
        sketch = render_film_club_page(self.source, "token", sketch=True)
        encoded = re.search(r'data-palettes="([^"]+)"', sketch).group(1)
        self.assertEqual(json.loads(html.unescape(encoded)), VOICE_PALETTES)
        self.assertEqual(len(VOICE_PALETTES), 5)
        swift = (Path(__file__).resolve().parents[1] /
                 "apps/toaster-magenta/ToasterMagentaHost.swift").read_text()
        allowed = {1, 2, 4, 6, 8, 9, 11}
        for bank in VOICE_PALETTES:
            self.assertEqual(len(bank["names"]), 4)
            self.assertEqual(len(bank["notes"]), 4)
            self.assertIn('"' + bank["id"] + '": ' + str(bank["notes"]), swift)
            for chord in bank["notes"]:
                self.assertEqual(len(chord), 4)
                self.assertTrue(all(n % 12 in allowed for n in chord))
        self.assertIn("const livePalette=window.SuzyVoiceInstrument?.nativePalette(harmony)", sketch)
        self.assertIn('const soundBank=livePalette?.id||(harmony==="pyramid"?"sketch":harmony)', sketch)
        self.assertIn('const notes=(liveBank||SCENES[which]).notes[index]', sketch)
        self.assertIn('h.aiChordToken=aiNote(which,index,{liveBank})', sketch)
        self.assertIn('liveBank?{index,legato,harmony:liveBank.id}', sketch)
        self.assertIn('id="voiceActiveChord"', sketch)
        self.assertIn('<option value="split" selected>', sketch)
        self.assertIn('id="filmSplitAIPads"', sketch)
        self.assertIn('id="traceExport"', sketch)
        self.assertIn('id="linkedHarmonyStatus"', sketch)
        self.assertIn('function filmLinkedChordDown', sketch)
        self.assertNotIn('function filmLinkedChordDown', self.film)
        self.assertIn('/toaster/performance-trace.js', sketch)
        self.assertNotIn('id="traceExport"', self.film)
        self.assertIn('function filmSplitNativeDown', sketch)
        self.assertNotIn('function filmSplitNativeDown', self.film)
        self.assertNotIn('liveBank?{index,legato,harmony:liveBank.id}', self.film)
        self.assertNotIn('id="voicePalette"', self.film)
        self.assertNotIn('id="voicePalette"', self.source)

    def test_voice_instrument_is_first_and_captures_effect_pcm(self):
        self.assertLess(self.film.index('id="filmVoice"'), self.film.index('id="filmMagentaPlayer"'))
        for id_ in ("vocalRecordPyramid", "micInput", "monitorVoice", "vocoderMode",
                    "vocoderMix", "vocoderKeys", "vocoderChords"):
            self.assertEqual(self.film.count(f'id="{id_}"'), 1)
            self.assertLess(self.film.index(f'id="{id_}"'), self.film.index('id="rhythm"'))
        self.assertIn('window.SuzyVoiceInstrument.createSource(ctx,stream)', self.film)
        self.assertIn('source.connect(processor)', self.film)
        self.assertIn('voiceEffect:take.voiceEffect', self.film)
        self.assertIn('/toaster/voice-instrument.js', self.film)
        self.assertNotIn('id="vocoderMode"', self.source)
        self.assertNotIn('SuzyVoiceInstrument', self.source)

    def test_mixer_first_film_workspace(self):
        self.assertIn('class="film-performance"', self.film)
        self.assertIn('id="filmMixer"', self.film)
        self.assertIn('href="/mosaic/"', self.film)
        self.assertIn('<details class="film-native-sync">', self.film)
        self.assertIn('id="toaster"', self.film)
        self.assertEqual(self.film.count('data-film-select="'), 5)
        self.assertLess(self.film.index('id="filmRecordLoop"'), self.film.index('id="nativeRecord-pyramid-chords"'))
        for id_ in ('tempo', 'drumStyle', 'filmBeatSpeed', 'filmGrooveEnergy', 'rhythmLevel'):
            self.assertEqual(self.film.count(f'id="{id_}"'), 1)
            self.assertLess(self.film.index(f'id="{id_}"'), self.film.index('id="nativeRecord-pyramid-chords"'))
        self.assertIn('function filmLivePulse', self.film)
        self.assertNotIn('function filmLivePulse', self.source)
        self.assertIn('Warehouse techno', self.film)
        self.assertIn('data-film-apply', self.film)
        for lane, prompt, role in (
            ("instrument-pyramid-chords", "promptPyramid", "pyramid-chords"),
            ("instrument-pyramid-textureLow", "promptFishes", "pyramid-textureLow"),
            ("instrument-pyramid-lead", "promptViolin", "pyramid-lead"),
            ("instrument-pyramid-textureHigh", "promptGuitar", "pyramid-textureHigh"),
            ("nativeDrumLane", "promptJazzDrums", "drums-drums"),
        ):
            self.assertLess(self.film.index(f'id="{lane}"'), self.film.index(f'id="{prompt}"'))
            self.assertLess(self.film.index(f'id="{prompt}"'), self.film.index(f'id="nativeRecord-{role}"'))
            self.assertEqual(self.film.count(f'id="{prompt}"'), 1)
        self.assertIn('id="filmLaneSelection"', self.film)
        self.assertIn('id="nativeDrumPads"', self.film)
        self.assertNotIn("PLAY THIS TRACK</button>", self.film.split('id="legacyTrackTwo"')[0])
        self.assertNotIn("AI makes the atmosphere", self.film)
        self.assertNotIn('id="filmInstrumentTools"', self.film)
        for id_ in ("nativeRecord-pyramid-chords", "nativeRecord-pyramid-lead",
                    "nativeRecord-pyramid-textureLow", "nativeRecord-pyramid-textureHigh",
                    "nativeRecord-drums-drums", "vocalRecordPyramid", "record-pyramid",
                    "overdubAudio-pyramid", "nativeClips-pyramid-chords"):
            self.assertEqual(self.film.count(f'id="{id_}"'), 1)
            self.assertLess(self.film.index('id="filmLooper"'), self.film.index(f'id="{id_}"'))
            self.assertLess(self.film.index(f'id="{id_}"'), self.film.index('id="filmMixer"'))
        for id_ in ("aiGoogleModel", "aiVolume", "aiMute", "aiTransport", "aiEnable",
                    "aiModelHelp", "filmOpenGooglePrompts", "filmGoogleEditorStatus", "filmMixerStatus"):
            self.assertEqual(self.film.count(f'id="{id_}"'), 1)
            self.assertLess(self.film.index('id="filmMagentaPlayer"'), self.film.index(f'id="{id_}"'))
            self.assertLess(self.film.index(f'id="{id_}"'), self.film.index('id="rhythm"'))
        self.assertNotIn('id="filmMagentaPlayer"', self.source)
        self.assertNotIn('id="filmLooper"', self.source)


if __name__ == "__main__":
    unittest.main()
