import uuid

from database.crud import count_pending_review, create_incident, get_incident_stats, get_recent_incidents
from database.session import init_database


def _add(url: str, decision: str = "BLOCK") -> str:
    iid = str(uuid.uuid4())
    create_incident(
        incident_id=iid, user_ip="browser-extension", target_host="chatgpt.com", target_url=url,
        http_method="POST", payload_hash="h", payload_preview="", payload_size_bytes=1, risk_score=90,
        decision=decision, intent_label="SECRET_LEAK", entities_json="{}", code_detected=False, org_id="demo-org",
    )
    return iid


def test_background_traffic_is_hidden_by_default_but_can_be_shown():
    init_database()
    real = _add("https://chatgpt.com/backend-api/f/conversation")
    noise = _add("https://chatgpt.com/ces/v1/t")
    ids = {i.id for i in get_recent_incidents(limit=100, org_id="demo-org")}
    assert real in ids and noise not in ids
    ids_all = {i.id for i in get_recent_incidents(limit=100, org_id="demo-org", include_background=True)}
    assert {real, noise} <= ids_all


def test_pending_review_counts_only_real_unreviewed_flags():
    init_database()
    before = count_pending_review("demo-org")
    _add("https://chatgpt.com/backend-api/f/conversation")          # counts
    _add("https://chatgpt.com/backend-api/f/conversation", "ALLOW")  # allowed: no
    _add("https://chatgpt.com/ces/statsc/flush", "WARN")             # background: no
    assert count_pending_review("demo-org") == before + 1
    assert get_incident_stats(org_id="demo-org")["pending_review"] == before + 1
