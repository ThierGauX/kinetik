"""Look up French Wikipedia introductions using only the current question."""
import json
import re
from urllib.parse import urlencode
from urllib.request import Request, urlopen

_STOP = set("""qui quoi que quel quelle quels quelles est sont comment pourquoi quand dans
pour avec sur une les des aux par cette ces explique moi peux vous donne définition
définis faire fait résume simplement phrase réponds c'est qu'est français""".split())


def search(question: str, direct: bool = False) -> dict:
    terms = [w for w in re.findall(r"[^\W_]+", question.lower())
             if len(w) >= 3 and w not in _STOP]
    if direct:
        terms = [question.strip()[:200]] if question.strip() else []
    if not terms:
        return {"pages": []}
    params = urlencode(dict(action="query", generator="search", gsrsearch=" ".join(terms[:8]),
                            gsrlimit=8 if direct else 2, prop="extracts", exintro=1, explaintext=1,
                            exlimit=8 if direct else 2, format="json", formatversion=2))
    request = Request("https://fr.wikipedia.org/w/api.php?" + params, headers={
        "User-Agent": "Kinetik/1.4 (https://github.com/ThierGauX/kinetik)"
    })
    try:
        with urlopen(request, timeout=6) as response:
            data = json.loads(response.read(512_000))
        if "error" in data:
            return {"pages": [], "unavailable": True}
        pages = sorted(data.get("query", {}).get("pages", []), key=lambda p: p["index"])
        return {"pages": [
            {"title": p["title"], "id": int(p["pageid"]), "extract": p["extract"][:850]}
            for p in pages if p.get("extract", "").strip()
        ]}
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return {"pages": [], "unavailable": True}


def article(page_id: object) -> dict:
    if type(page_id) is not int or not 0 < page_id <= 2**53 - 1:
        return {"unavailable": True}
    params = urlencode(dict(action="query", pageids=page_id, prop="extracts",
                            explaintext=1, format="json", formatversion=2))
    request = Request("https://fr.wikipedia.org/w/api.php?" + params, headers={
        "User-Agent": "Kinetik/1.4 (https://github.com/ThierGauX/kinetik)"
    })
    try:
        with urlopen(request, timeout=12) as response:
            data = json.loads(response.read(4_000_000))
        page = data["query"]["pages"][0]
        if not page.get("extract", "").strip():
            return {"unavailable": True}
        return {"title": page["title"], "text": page["extract"]}
    except (OSError, ValueError, KeyError, TypeError, IndexError):
        return {"unavailable": True}
