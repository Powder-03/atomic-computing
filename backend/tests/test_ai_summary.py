import json

import httpx
from fastapi.testclient import TestClient

from app.core.config import settings
from tests.conftest import auth_headers


def test_summary_rbac_and_fallback_persistence(client: TestClient, monkeypatch) -> None:
    monkeypatch.setattr(settings, "llm_api_key", None)
    viewer_h = auth_headers(client, "viewer@demo.com")
    member_h = auth_headers(client, "member@demo.com")

    # Viewer can read cached summary, cannot trigger new generation
    cached = client.get("/api/boards/1/summary", headers=viewer_h)
    assert cached.status_code == 200
    assert cached.json()["source"] == "cached"
    assert "Product Launch Q2" in cached.json()["summary"]

    assert client.post("/api/boards/1/summary", headers=viewer_h).status_code == 403

    # Member creates a new card and refreshes summary (uses deterministic fallback)
    client.post("/api/lists/1/cards", json={"title": "Ship Neon integration"}, headers=member_h)
    generated = client.post("/api/boards/1/summary", headers=member_h)
    assert generated.status_code == 200
    body = generated.json()
    assert body["source"] == "fallback"
    assert "Ship Neon integration" in body["summary"]

    # Viewer now sees the newly cached summary
    viewer_after = client.get("/api/boards/1/summary", headers=viewer_h).json()
    assert "Ship Neon integration" in viewer_after["summary"]


def test_summary_llm_scoping_and_timeout_fallback(client: TestClient, monkeypatch) -> None:
    monkeypatch.setattr(settings, "llm_api_key", "test-key")
    owner_h = auth_headers(client, "owner@demo.com")
    captured_payloads: list[dict] = []

    class FakeResponse:
        def __init__(self, status_code: int, payload: dict):
            self.status_code = status_code
            self._payload = payload

        def raise_for_status(self) -> None:
            if self.status_code >= 400:
                req = httpx.Request("POST", "https://api.openai.com/v1/chat/completions")
                resp = httpx.Response(self.status_code, request=req)
                raise httpx.HTTPStatusError("rate limited", request=req, response=resp)

        def json(self) -> dict:
            return self._payload

    orig_post = httpx.Client.post

    def fake_post_success(self, url, *args, **kwargs):
        if str(url).endswith("/chat/completions"):
            captured_payloads.append(kwargs.get("json"))
            return FakeResponse(
                200,
                {"choices": [{"message": {"content": "### Overview\nLLM summary text."}}]},
            )
        return orig_post(self, url, *args, **kwargs)

    monkeypatch.setattr(httpx.Client, "post", fake_post_success)
    ok = client.post("/api/boards/1/summary", headers=owner_h)
    assert ok.status_code == 200
    assert ok.json()["source"] == "llm"
    assert ok.json()["summary"] == "### Overview\nLLM summary text."

    # Verify strict scoping: no user emails leaked in prompt payload
    sent_text = json.dumps(captured_payloads[0])
    assert "owner@demo.com" not in sent_text
    assert "member@demo.com" not in sent_text
    assert "viewer@demo.com" not in sent_text
    assert "Product Launch Q2" in sent_text

    # Simulate timeout -> falls back cleanly without 500
    def fake_post_timeout(self, url, *args, **kwargs):
        if str(url).endswith("/chat/completions"):
            raise httpx.ReadTimeout("timed out")
        return orig_post(self, url, *args, **kwargs)

    monkeypatch.setattr(httpx.Client, "post", fake_post_timeout)
    fallback = client.post("/api/boards/1/summary", headers=owner_h)
    assert fallback.status_code == 200
    assert fallback.json()["source"] == "fallback"

    # Simulate 429 rate limit -> falls back cleanly without 500
    def fake_post_429(self, url, *args, **kwargs):
        if str(url).endswith("/chat/completions"):
            return FakeResponse(429, {})
        return orig_post(self, url, *args, **kwargs)

    monkeypatch.setattr(httpx.Client, "post", fake_post_429)
    rate_limited = client.post("/api/boards/1/summary", headers=owner_h)
    assert rate_limited.status_code == 200
    assert rate_limited.json()["source"] == "fallback"
