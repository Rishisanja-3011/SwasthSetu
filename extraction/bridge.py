"""JSON bridge used by the canonical Node laboratory workflow.

The lab server stores the original PDF and invokes this bridge with its
absolute path.  Keeping the process boundary here lets the Python extraction
pipeline retain its existing dependencies while the Node API remains the
system of record for reports, observations, review, and publication.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path


REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
EXTRACTION_ROOT = REPOSITORY_ROOT / "extraction"
for entry in (REPOSITORY_ROOT, EXTRACTION_ROOT):
    if str(entry) not in sys.path:
        sys.path.insert(0, str(entry))


def _json_safe(value):
    if isinstance(value, dict):
        return {str(key): _json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_safe(item) for item in value]
    if hasattr(value, "item"):
        return value.item()
    return value


def ordered_results(result, order_type):
    from extraction.swasthsetu_pipeline.coverage import SUPPORTED_CBC_MARKERS
    from extraction.swasthsetu_pipeline.test_registry import get_expected_units
    from extraction.swasthsetu_pipeline.validator import validate_report

    profiles = {
        "CBC": SUPPORTED_CBC_MARKERS,
        "HEMOGLOBIN": {"hemoglobin"},
        "PLATELET_COUNT": {"platelets"},
    }
    required = profiles.get(order_type)
    if not required:
        return [], result.validation, {"status": "UNSUPPORTED_ORDER", "missing_markers": []}
    tests = [
        {**test, "accepted_units": sorted(get_expected_units(test["canonical_name"]))}
        for test in result.tests if test.get("canonical_name") in required
    ]
    missing = sorted(required - {test["canonical_name"] for test in tests})
    duplicates = sorted(required.intersection(result.coverage.get("duplicate_markers", [])))
    return tests, validate_report(result.patient, tests), {
        "status": "UNREADABLE" if not result.raw_text.strip() else "INCOMPLETE" if missing else "COMPLETE",
        "missing_markers": missing,
        "duplicate_markers": duplicates,
    }


def main() -> int:
    if len(sys.argv) not in (2, 3):
        print("Usage: python extraction/bridge.py <pdf-path> [ordered-test]", file=sys.stderr)
        return 2

    from extraction.pipeline import process

    result = process(Path(sys.argv[1]))
    order_type = sys.argv[2] if len(sys.argv) == 3 else None
    tests, validation, order_check = ordered_results(result, order_type) if order_type else (
        result.tests, result.validation, None
    )
    payload = {
        "source": result.source.as_dict(),
        "raw_text": result.raw_text,
        "cleaned_text": result.cleaned_text,
        "patient": result.patient,
        "tests": tests,
        "coverage": result.coverage,
        "validation": validation,
        "order_check": order_check,
        "plausibility": result.plausibility,
        "review_required": result.review_required,
        "publish_blocking_reasons": result.publish_blocking_reasons,
        "template_explanation": result.template_explanation,
    }
    # Keep stdout ASCII-safe across Windows code pages; the Node bridge treats
    # stdout as UTF-8 while the Python console may otherwise emit CP-1252.
    print(json.dumps(_json_safe(payload), ensure_ascii=True, allow_nan=False))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        print(f"{type(error).__name__}: {error}", file=sys.stderr)
        raise
