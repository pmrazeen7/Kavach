from scanner.service import scan_text
from utils.snippets import build_snippets, collect_findings

TEXT = "Hi team,\nmy PAN is ABCDE1234F and Aadhaar 2345 6789 0123.\nAPI_KEY=AKIAIOSFODNN7EXAMPLE\nthanks"


def _snips():
    return build_snippets(TEXT, collect_findings(TEXT, scan_text(TEXT, deep=False).findings))


def test_snippets_never_contain_raw_values():
    blob = str(_snips())
    for raw in ("ABCDE1234F", "2345 6789 0123", "AKIAIOSFODNN7EXAMPLE"):
        assert raw not in blob


def test_snippets_locate_each_finding_with_line_and_context():
    snips = _snips()
    labels = {s["label"] for s in snips}
    assert {"PAN card number", "Aadhaar number"} <= labels
    pan = next(s for s in snips if s["label"] == "PAN card number")
    assert pan["line"] == 2
    assert any(seg["t"] == "hit" and seg.get("main") for seg in pan["segments"])
    assert any("my PAN is" in seg["v"] for seg in pan["segments"] if seg["t"] == "text")


def test_clean_text_gives_no_snippets():
    t = "Can you explain how machine learning works?"
    assert build_snippets(t, collect_findings(t, scan_text(t, deep=False).findings)) == []
