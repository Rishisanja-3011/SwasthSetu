from pathlib import Path
from types import SimpleNamespace

import fitz
import pytest

from extraction.bridge import ordered_results
from extraction.pipeline import process


@pytest.mark.parametrize("filename", ["demo-cbc-normal", "demo-cbc-normal-corrected", "demo-cbc-needs-review"])
def test_demo_report_contains_only_results(filename):
    root = Path(__file__).resolve().parents[3]
    result = process(root / "lab" / "ui" / "public" / "demo-reports" / f"{filename}.pdf")
    tests, validation, order = ordered_results(result, "CBC")
    assert len(result.tests) == len(tests) == 14
    assert validation["status"] == "VALID"
    assert order == {"status": "COMPLETE", "missing_markers": [], "duplicate_markers": []}


def test_platelet_only_pdf_is_complete_for_the_platelet_order(tmp_path):
    path = tmp_path / "platelets.pdf"
    with fitz.open() as document:
        page = document.new_page()
        page.insert_text((72, 72), "\n".join([
            "Patient Name: Synthetic Patient", "Age: 30", "Sex: Female",
            "Test Result Unit Reference", "Platelet Count: 250000 /cmm [150000-400000]",
        ]))
        document.save(path)

    result = process(path)
    tests, validation, order = ordered_results(result, "PLATELET_COUNT")
    assert [test["canonical_name"] for test in tests] == ["platelets"]
    assert validation["status"] == "VALID"
    assert order["status"] == "COMPLETE"
    assert ordered_results(result, "HEMOGLOBIN")[2]["missing_markers"] == ["hemoglobin"]
    assert ordered_results(result, "CBC")[2]["status"] == "INCOMPLETE"
    assert ordered_results(result, "HEMOGLOBIN_HPLC")[2]["status"] == "UNSUPPORTED_ORDER"


def test_repeated_results_are_visible_to_order_check(tmp_path):
    path = tmp_path / "duplicate.pdf"
    with fitz.open() as document:
        page = document.new_page()
        page.insert_text((72, 72), "\n".join([
            "Patient Name: Synthetic Patient", "Age: 30", "Sex: Female",
            "Test Result Unit Reference", "Platelet Count: 250000 /cmm [150000-400000]",
            "Platelet Count: 260000 /cmm [150000-400000]",
        ]))
        document.save(path)
    assert ordered_results(process(path), "PLATELET_COUNT")[2]["duplicate_markers"] == ["platelets"]


def test_empty_ocr_output_has_its_own_order_status():
    result = SimpleNamespace(patient={}, tests=[], coverage={}, raw_text="\n")
    assert ordered_results(result, "CBC")[2]["status"] == "UNREADABLE"


def test_incomplete_demo_names_every_missing_marker():
    root = Path(__file__).resolve().parents[3]
    result = process(root / "lab" / "ui" / "public" / "demo-reports" / "demo-cbc-incomplete.pdf")
    assert ordered_results(result, "CBC")[2]["missing_markers"] == [
        "basophils", "eosinophils", "lymphocytes", "monocytes", "neutrophils", "rdw",
    ]
