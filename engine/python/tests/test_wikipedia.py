import json
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

from kinetik_engine.wikipedia import search


class WikipediaTests(unittest.TestCase):
    @patch("kinetik_engine.wikipedia.urlopen")
    def test_keywords_and_bounded_extract(self, request):
        request.return_value.__enter__.return_value.read.return_value = json.dumps({
            "query": {"pages": [{"title": "Prisme", "pageid": 10, "index": 1,
                                 "extract": "a" * 3000}]}
        }).encode()
        result = search("Explique le prisme optique")
        url = urlparse(request.call_args.args[0].full_url)
        self.assertEqual(url.hostname, "fr.wikipedia.org")
        self.assertEqual(parse_qs(url.query)["gsrsearch"], ["prisme optique"])
        self.assertEqual(len(result["pages"][0]["extract"]), 850)

    @patch("kinetik_engine.wikipedia.urlopen", side_effect=TimeoutError)
    def test_offline_is_distinct_from_empty(self, request):
        self.assertEqual(search("qui est"), {"pages": []})
        request.assert_not_called()
        self.assertTrue(search("prisme")["unavailable"])
