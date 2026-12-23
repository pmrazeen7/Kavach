"""Quick benchmark for the dashboard: scores the current scanner on a smaller slice of the
labelled corpus and prints one JSON line. Run as a separate process so it never touches the
server's settings, fingerprints or HMAC key (it uses in-memory stores).

    python -m scanner.eval.quick
"""

from __future__ import annotations

import json
import time

from scanner.eval import corpus
from scanner.eval.run import evaluate, make_scanner


def main() -> None:
    started = time.perf_counter()
    scanner, fp_samples = make_scanner()
    samples = corpus.build(per_rule=1, n_neg=250, n_bare=120) + fp_samples + corpus.real_code_samples()
    rows = evaluate(samples, scanner)["rows"]
    pos = [r for r in rows if r["kind"] == "pos"]
    neg = [r for r in rows if r["kind"] == "neg"]
    tp = sum(r["ok"] for r in pos)
    out = {
        "TP": tp,
        "FN": len(pos) - tp,
        "FP": sum(not r["ok"] for r in neg),
        "TN": sum(r["ok"] for r in neg),
        "seed": corpus.SEED,
        "seconds": round(time.perf_counter() - started, 1),
    }
    print("RESULT " + json.dumps(out))


if __name__ == "__main__":
    main()
