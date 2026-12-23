"""Masked evidence snippets: where in a message the sensitive data was.

Each snippet is a short window of the message with every finding inside it replaced by a masked
preview, so the dashboard can show *where* the data was without ever storing the data itself.
Raw values never leave this module.
"""

from __future__ import annotations

import re
import logging
from dataclasses import dataclass
from typing import Iterable

from scanner.redact import mask_preview

logger = logging.getLogger(__name__)

CONTEXT = 56      # characters kept either side of a finding
MAX_SNIPPETS = 12


def _clean(s: str) -> str:
    return re.sub(r"\s+", " ", s)


@dataclass
class Span:
    """A located match from the older regex/PII detectors, shaped like a scanner Finding."""
    start: int
    end: int
    label: str
    category: str
    confidence: float = 0.8
    action: str = "WARN"


_PII_LABELS = {
    "IN_PAN": "PAN card number", "PAN": "PAN card number", "IN_AADHAAR": "Aadhaar number", "AADHAAR": "Aadhaar number",
    "CREDIT_CARD": "Credit card number", "EMAIL_ADDRESS": "Email address", "PHONE_NUMBER": "Phone number",
    "IN_UPI_ID": "UPI ID", "UPI_ID": "UPI ID", "IFSC_CODE": "IFSC code", "US_SSN": "Social security number",
    "IP_ADDRESS": "IP address",
}


def collect_findings(text: str, scan_findings: Iterable = ()) -> list:
    """Scanner findings plus every located match from the PII and secret detectors, so a snippet
    never shows a nearby value that one detector found and another missed."""
    found = list(scan_findings)
    try:
        from pii.presidio_analyzer import PresidioAnalyzerWrapper

        for d in PresidioAnalyzerWrapper().analyze(text):
            t = str(d.get("type", ""))
            if t.startswith("SENSITIVE_") or d.get("end", 0) <= d.get("start", 0):
                continue  # keyword hits carry no real position
            found.append(Span(d["start"], d["end"], _PII_LABELS.get(t, t.replace("_", " ").title()), "pii", float(d.get("score", 0.8))))
    except Exception:
        logger.debug("PII spans unavailable", exc_info=True)
    try:
        from agents.code_detector import CodeDetector

        for d in CodeDetector().detect_secrets(text):
            found.append(Span(d["start"], d["end"], str(d.get("pattern_name", "secret")).replace("_", " ").title(), "secret", 0.9))
    except Exception:
        logger.debug("Secret spans unavailable", exc_info=True)
    return found


def build_snippets(text: str, findings: Iterable, context: int = CONTEXT, limit: int = MAX_SNIPPETS) -> list[dict]:
    """Return [{label, category, confidence, line, segments:[{t:'text'|'hit', v, label?}]}] (value-free)."""
    if not text:
        return []
    hits = sorted(
        (f for f in findings if getattr(f, "action", "WARN") != "ALLOW" and 0 <= f.start < f.end <= len(text)),
        key=lambda f: (f.start, -(f.end - f.start)),
    )
    # drop findings fully contained in an earlier one (keep the widest)
    kept: list = []
    for f in hits:
        if kept and f.start < kept[-1].end:
            continue
        kept.append(f)

    out: list[dict] = []
    for f in kept[:limit]:
        a, b = max(0, f.start - context), min(len(text), f.end + context)
        segments: list[dict] = []
        pos = a
        for g in kept:
            if g.end <= a or g.start >= b:
                continue
            if g.start > pos:
                segments.append({"t": "text", "v": _clean(text[pos : g.start])})
            segments.append({
                "t": "hit",
                "v": mask_preview(text[g.start : g.end], g.category),
                "label": g.label,
                "main": g is f,
            })
            pos = max(pos, g.end)
        if pos < b:
            segments.append({"t": "text", "v": _clean(text[pos:b])})
        out.append({
            "label": f.label,
            "category": f.category,
            "confidence": round(float(f.confidence), 2),
            "line": text.count("\n", 0, f.start) + 1,
            "before_cut": a > 0,
            "after_cut": b < len(text),
            "segments": segments,
        })
    return out
