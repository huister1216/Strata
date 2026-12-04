"""The --kv words per engine path (issue #3303, owner 2026-12-03): a Qwen word (int8, q4_0) reaches the engine of every family that has that cache,
and each family's own words go through as they are. The words a person types are mapped to the word the engine parses - strata-q36 takes
fp16|fp8|fp4|q4_0 (engine/src/qwen35/q36_main.cpp), strata-hy4 takes fp16|q8 (its INT8 MLA cache, mla_cache_bytes), strata-inkling takes
fp16|fp8|k8v8|k8v4 (engine/src/inkling2/ink_main.cpp). A word the family's engine does not take maps to None: setup says so and keeps the engine's default."""
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace

TERMINAL = Path(__file__).resolve().parents[2]
for p in (str(TERMINAL), str(TERMINAL.parent)):
    if p not in sys.path:
        sys.path.insert(0, p)

import setup as S  # noqa: E402
from strata_control import inkling_family  # noqa: E402


class TypedWordsReachTheEngine(unittest.TestCase):
    def test_qwen36_takes_the_qwen_words_and_its_own(self):
        for word, want in (("int8", "int8"), ("q4_0", "q4_0"), ("fp4", "fp4"), ("fp8", "fp8"),
                           ("fp16", "fp16"), ("fp32", "fp32"), ("K8V8", "int8")):
            self.assertEqual(S.Q36_KV_FORMATS.get(word.lower()), want)
        self.assertIsNone(S.Q36_KV_FORMATS.get("q8"))          # hy4's word, not q36's

    def test_hy4_takes_int8_as_its_q8_and_has_no_4_bit_cache(self):
        for word, want in (("int8", "q8"), ("q8", "q8"), ("fp16", "fp16")):
            self.assertEqual(S.HY4_KV_FORMATS.get(word), want)
        for word in ("q4_0", "fp4", "k8v4"):                    # strata-hy4 parses fp16 or q8 only
            self.assertIsNone(S.HY4_KV_FORMATS.get(word))

    def test_inkling_takes_the_qwen_words_as_its_int_caches(self):
        for word, want in (("int8", "k8v8"), ("q4_0", "k8v4"), ("k8v8", "k8v8"), ("k8v4", "k8v4"), ("fp8", "fp8"), ("fp16", "fp16")):
            self.assertEqual(S.INKLING_KV_FORMATS.get(word), want)


class InklingPlanSeesTheMappedWords(unittest.TestCase):
    """#7022: the HIP plan must size the K/V as the smaller cache even when it was typed in Qwen words."""
    def test_hip_plan_counts_int8_and_q4_0_as_the_8_bit_kv(self):
        for word in ("int8", "q4_0", "k8v8", "k8v4", "fp8"):
            self.assertEqual(S.inkling_plan_kv(SimpleNamespace(kv=word), "hip"), {"fp8_kv": True}, word)
        self.assertEqual(S.inkling_plan_kv(SimpleNamespace(kv="fp16"), "hip"), {"fp8_kv": False})
        self.assertEqual(S.inkling_plan_kv(SimpleNamespace(kv=None), "hip"), {})
        self.assertEqual(S.inkling_plan_kv(SimpleNamespace(kv="int8"), "cuda"), {})  # the plan's rule is the HIP one


class SavedChoicesRoundTrip(unittest.TestCase):
    """launch reads the saved --kv back out of a special family's config, so a relaunch and the preset diff see it."""
    def test_a_saved_kv_word_comes_back_from_the_config(self):
        with tempfile.TemporaryDirectory() as d:
            base = Path(d)
            ink = base / f"strata-{inkling_family.TAG}ud-q4_k_xl.json"
            ink.write_text(json.dumps({"args": ["--native", "m.gguf", "--max-context", "32768", "--kv", "k8v4"]}), encoding="utf-8")
            got = S.choices_from_config(ink)
            self.assertEqual(got["kv"], "k8v4")
            self.assertEqual(got["family"], inkling_family.FAMILY)

            plain = base / f"strata-{inkling_family.TAG}ud-q4_k_xl.json"
            plain.write_text(json.dumps({"args": ["--native", "m.gguf", "--max-context", "32768"]}), encoding="utf-8")
            self.assertIsNone(S.choices_from_config(plain)["kv"])


if __name__ == "__main__":
    unittest.main()
