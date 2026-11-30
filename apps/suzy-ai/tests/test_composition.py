import unittest
from unittest.mock import Mock
from suzy_ai.music.composition import suggest, CompositionUnavailable

class CompositionTests(unittest.TestCase):
    def test_model_selects_only_bounded_advice(self):
        context = {"bank":"sketch","bpm":100,"layers":3,"intent":"contrast"}
        model = Mock()
        model.complete.return_value = '{"idea":"space"}'
        self.assertEqual(suggest(context, adapter=model)["source"], "local-model")
        self.assertEqual(suggest(context, adapter=model)["idea"], "space")
        for bad in ('{"idea":"delete"}','{"idea":"space","midi":[1]}','[]','oops'):
            model.complete.return_value = bad
            with self.assertRaises(CompositionUnavailable):
                suggest(context, adapter=model)
        with self.assertRaises(ValueError):
            suggest({**context, "bpm": True}, adapter=model)
