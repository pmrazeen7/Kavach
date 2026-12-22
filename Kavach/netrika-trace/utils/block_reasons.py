"""Plain-language explanation of why a request was blocked, warned or allowed.

Built only from metadata (entity types, counts, rule names, scores). It never
contains the sensitive value itself, so it is safe to store, log and show.
"""

from __future__ import annotations

import json
import os
from typing import Any

# Entity type -> (human label, why the policy treats it as sensitive)
ENTITY_INFO: dict[str, tuple[str, str]] = {
    "AADHAAR": ("Aadhaar number", "A 12-digit number in the format of an Indian Aadhaar national ID. Real Aadhaar numbers identify a person and are protected under the DPDP Act."),
    "PAN": ("PAN card number", "An Indian tax ID (5 letters, 4 digits, 1 letter). It is a financial identifier tied to one person."),
    "UPI_ID": ("UPI ID", "A payment address (name@bank). It can be used to request money from the owner."),
    "IFSC": ("IFSC bank code", "A bank branch code that appears together with account details."),
    "EMAIL_ADDRESS": ("E-mail address", "Personal contact data. Policy does not allow contact details to leave the organisation."),
    "PHONE_NUMBER": ("Phone number", "Personal contact data. Policy does not allow contact details to leave the organisation."),
    "CREDIT_CARD": ("Card number", "A payment card number that passes the Luhn check, so it is a real card number."),
    "IBAN": ("IBAN", "An international bank account number with a valid check digit."),
    "US_SSN": ("US social security number", "A government identifier for a person."),
    "GSTIN": ("GST number", "A business tax registration number with a valid checksum."),
    "SENSITIVE_AWS_KEY": ("AWS access key", "A cloud access key. Anyone holding it can use your AWS account."),
    "SENSITIVE_PRIVATE_KEY": ("Private key", "A cryptographic private key. It must never be shared."),
    "SENSITIVE_DATABASE_CRED": ("Database credential", "A connection string or login with a password for a database."),
    "SENSITIVE_SECRET_KEY": ("API key or secret", "A credential or token that gives access to a service."),
    "SUSPICIOUS_TOKEN": ("Secret-looking token", "A random-looking string that is very unlikely to be a normal word, name or identifier."),
    "KNOWN_SECRET": ("Registered secret", "It matches a secret from your own environment files. This is the strongest signal."),
    "CANARY_TOKEN": ("Canary token", "A planted tripwire value. Seeing it anywhere is treated as an incident."),
}

_FLAG_DECISIONS = {"BLOCK": "Blocked", "WARN": "Warned", "ALLOW": "Allowed"}


def _label(entity_type: str) -> str:
    key = str(entity_type or "UNKNOWN").upper().replace(" ", "_")
    info = ENTITY_INFO.get(key)
    return info[0] if info else key.replace("_", " ").title()


def _thresholds() -> tuple[int, int]:
    try:
        path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "config.json")
        with open(path, "r") as f:
            cfg = json.load(f)
        return int(cfg.get("block_threshold", 70)), int(cfg.get("warn_threshold", 30))
    except Exception:
        return 70, 30


def _finding_points(f: dict) -> list[str]:
    """Why a scanner finding fired, from its reason codes (no values)."""
    reasons = list(f.get("reasons") or [])
    has = reasons.__contains__
    pts: list[str] = []
    if has("exact-fingerprint-match"):
        pts.append("It exactly matches a secret registered from your own environment files.")
    if has("known-format"):
        pts.append(f"It has the exact structure of a {str(f.get('label') or f.get('type')).lower()}.")
    if has("checksum-valid"):
        pts.append("Its check digits are valid, so it is a real number and not just digits that look similar.")
    if has("no-keyword-needed") or has("random-looking"):
        pts.append("The characters look randomly generated rather than like a word or a name.")
    if has("implausible-as-a-word"):
        pts.append("Its letter combinations are very unlikely in any language the scanner knows.")
    if has("high-entropy"):
        pts.append("It is highly unpredictable (high entropy), which is typical of keys and passwords.")
    if has("alone-in-message"):
        pts.append("It stands alone in the message, which is how a pasted credential usually looks.")
    kw = next((r for r in reasons if r.startswith("kw:")), None)
    if kw:
        pts.append(f'It is introduced like a secret (label "{kw[3:]}").')
    if has("assigned-value"):
        pts.append("It is assigned to a secret-looking name and is not a placeholder.")
    if has("spans-messages") or has("split-across-messages"):
        pts.append("It was split across several messages and put back together.")
    if has("configured-internal-host") or has("configured-codename") or has("custom-pattern"):
        pts.append("It matches a rule your administrators configured.")
    view = f.get("view") or "plain"
    if view != "plain":
        pts.append(f"It was hidden: found after decoding the text ({str(view).replace('>', ' then ')}).")
    return pts


def build_explanation(state: dict[str, Any]) -> dict[str, Any]:
    """Return a JSON-safe explanation of the decision held in a pipeline state."""
    decision = str(state.get("decision", "ALLOW") or "ALLOW")
    score = int(state.get("risk_score", 0) or 0)
    block_t, warn_t = _thresholds()
    user_ip = str(state.get("user_ip", "") or "")
    is_ext = user_ip.startswith(("browser-extension", "extension")) or user_ip == "chat-upload"

    entities = state.get("entities_found") or []
    scanner = state.get("scanner_summary") or {}
    scan_findings = [f for f in (scanner.get("findings") or []) if f.get("action") != "ALLOW"]
    scanner_action = str(state.get("scanner_action", "ALLOW") or "ALLOW")

    # 1. What was found
    found: list[dict[str, Any]] = []
    for e in entities:
        etype = str(e.get("type", "UNKNOWN")).upper().replace(" ", "_")
        info = ENTITY_INFO.get(etype)
        found.append({
            "type": etype,
            "label": _label(etype),
            "count": int(e.get("count", 1) or 1),
            "why": info[1] if info else "It matched a sensitive-data rule.",
        })
    seen = {x["type"] for x in found}
    # scanner-only items that are not already shown as an entity
    scanner_items: list[dict[str, Any]] = []
    for f in scan_findings:
        scanner_items.append({
            "label": f.get("label") or str(f.get("type", "")).replace("_", " ").title(),
            "category": f.get("category", ""),
            "confidence": f.get("confidence", 0),
            "action": f.get("action", ""),
            "points": _finding_points(f),
        })

    # 2. Which rule decided
    if decision == "ALLOW":
        rule, rule_label = "allowed", "No rule matched"
        rule_detail = "Nothing in the request matched a block or warning rule."
    elif is_ext and entities and decision == "BLOCK":
        rule, rule_label = "extension_policy", "Browser policy: sensitive identifiers are never uploaded"
        rule_detail = "Any Aadhaar, PAN, UPI, bank, card, e-mail, phone, key or credential found in browser text or a file upload is blocked, whatever the risk score."
    elif scanner_action == "BLOCK":
        rule, rule_label = "scanner", "Layered scanner: secret detected"
        rule_detail = "The scanner found a credential or secret that must not leave. Its block is final and ignores the risk score."
    elif score >= block_t:
        rule, rule_label = "risk_threshold", f"Risk score {score} is at or above the block limit ({block_t})"
        rule_detail = "The detectors' combined risk score passed the block threshold set in policy."
    elif score >= warn_t:
        rule, rule_label = "risk_threshold", f"Risk score {score} is at or above the warning limit ({warn_t})"
        rule_detail = "The risk score passed the warning threshold but not the block threshold."
    else:
        rule, rule_label = "scanner_warn", "Layered scanner asked for review"
        rule_detail = "The scanner found something worth a second look, so the request was warned instead of allowed."

    # 3. Risk score contributors
    contributors: list[dict[str, Any]] = []
    if state.get("pii_score"):
        contributors.append({"label": "Personal data detectors", "detail": f"Strength {round(float(state['pii_score']) * 100)}%"})
    if state.get("code_detected"):
        contributors.append({"label": "Source code in the text", "detail": "Adds up to 20 points"})
    if state.get("secrets_detected"):
        contributors.append({"label": "API keys or credentials", "detail": "Adds up to 30 points"})
    if state.get("intent_label") and state["intent_label"] not in ("SAFE", "AMBIGUOUS"):
        contributors.append({"label": "Intent", "detail": str(state["intent_label"]).replace("_", " ").title()})

    # 4. Headline and summary
    parts = [f"{x['count']}× {x['label']}" for x in found[:4]] or [i["label"] for i in scanner_items[:3]]
    what = ", ".join(parts)
    if decision == "BLOCK":
        headline = f"Blocked: {what}" if what else f"Blocked: risk score {score}"
    elif decision == "WARN":
        headline = f"Warning: {what}" if what else f"Warning: risk score {score}"
    else:
        headline = "Allowed: nothing sensitive found"
    summary = f"{_FLAG_DECISIONS.get(decision, decision)}. {rule_label}." + (f" Found {what}." if what and decision != "ALLOW" else "")

    advice = {
        "BLOCK": "Remove or replace the sensitive data (for example mask it, or use a placeholder) and send the request again. If you believe this is a mistake, ask an administrator to review the incident.",
        "WARN": "Check that the data is allowed to leave your organisation before you continue.",
        "ALLOW": "",
    }.get(decision, "")

    return {
        "decision": decision,
        "headline": headline,
        "summary": summary,
        "rule": rule,
        "rule_label": rule_label,
        "rule_detail": rule_detail,
        "risk_score": score,
        "block_threshold": block_t,
        "warn_threshold": warn_t,
        "found": found,
        "scanner": scanner_items,
        "risk_factors": contributors,
        "advice": advice,
    }


def reason_lines(expl: dict[str, Any]) -> list[str]:
    """Short lines for places that show a plain list (browser extension overlay, e-mail)."""
    if not expl or expl.get("decision") == "ALLOW":
        return []
    lines = [f"{expl['rule_label']}. {expl['rule_detail']}"]
    for x in expl.get("found", [])[:6]:
        lines.append(f"{x['count']}\u00d7 {x['label']}: {x['why']}")
    for s in expl.get("scanner", [])[:4]:
        if not any(s["label"] == x["label"] for x in expl.get("found", [])):
            lines.append(f"{s['label']}: " + " ".join(s["points"][:2]) if s["points"] else str(s["label"]))
    if expl.get("risk_score"):
        lines.append(f"Risk score {expl['risk_score']}/100 (warn at {expl['warn_threshold']}, block at {expl['block_threshold']}).")
    return lines


def to_json(state: dict[str, Any]) -> str:
    return json.dumps(build_explanation(state), ensure_ascii=False)


def from_scan_result(result: Any, *, risk_score: int | None = None, source: str = "chat") -> dict[str, Any]:
    """Explanation for a block made by the layered scanner alone (chat gate, no pipeline state)."""
    from scanner import service

    findings = []
    for f in result.findings:
        if f.action == "ALLOW":
            continue
        findings.append({
            "type": f.type, "label": f.label, "category": f.category, "confidence": f.confidence,
            "action": f.action, "view": f.view, "reasons": f.reasons,
        })
    state = {
        "decision": "BLOCK" if result.action == "BLOCK" else result.action,
        "risk_score": risk_score if risk_score is not None else result.score,
        "user_ip": f"{source}-ui",
        "entities_found": service.to_entities(result),
        "scanner_action": result.action,
        "scanner_summary": {"findings": findings},
        "secrets_detected": any(f.category in ("secret", "key_material", "credential_url", "suspicious", "fingerprint", "canary") for f in result.findings if f.action != "ALLOW"),
    }
    return build_explanation(state)
