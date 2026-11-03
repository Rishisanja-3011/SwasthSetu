from extraction.swasthsetu_pipeline.parser import parse_cbc
from extraction.swasthsetu_pipeline.validator import validate_tests


def test_unregistered_analyte_row_is_retained_for_review():
    results = parse_cbc('Serum Amylase\t99.9\tU/L\t30-110')

    assert len(results) == 1
    assert results[0]['raw_name'] == 'Serum Amylase'
    assert results[0]['value'] == 99.9
    assert results[0]['unit'] == 'U/L'
    assert results[0]['reference_raw'] == '30-110'


def test_incomplete_unregistered_row_is_validated_as_a_reviewable_candidate():
    results = parse_cbc('Serum Amylase: 99.9 U/L')
    validation = validate_tests(results)

    assert validation['status'] == 'PARTIAL'
    assert validation['valid_tests'][0]['canonical_name'] == 'Serum Amylase'
    assert validation['valid_tests'][0]['reference_parsed']['parsed'] is False
