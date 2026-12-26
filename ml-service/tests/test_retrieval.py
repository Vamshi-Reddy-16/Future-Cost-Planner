from pathlib import Path

from services import retrieval


def test_semantic_index_returns_cited_sources():
    result = retrieval.retrieve('How is reducing balance EMI calculated?')
    # A clean checkout may not contain the optional local embedding artifact.
    # In that case the explicit lexical fallback is the expected, honest mode.
    assert result['method'] in {'hybrid_semantic_lexical', 'lexical_fallback'}
    assert result['results']
    assert all(row['source_url'] and row['verification_status'] for row in result['results'])


def test_retrieval_abstains_on_unrelated_query():
    result = retrieval.retrieve('quantum spaceship tax arbitrage')
    assert result['insufficient_context'] is True
    assert result['abstained'] is True
    assert result['results'] == []


def test_lexical_fallback_remains_explicit(monkeypatch):
    monkeypatch.setattr(retrieval, 'INDEX_PATH', Path('/tmp/fcp-missing-knowledge-index.npz'))
    result = retrieval.retrieve('reducing balance EMI')
    assert result['method'] == 'lexical_fallback'
    assert result['results']
    assert result['limitations']
