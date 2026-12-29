"""CORS：許可した画面（ALLOWED_ORIGINS）からの通信だけを受け付ける"""

PREFLIGHT = {
    "Access-Control-Request-Method": "DELETE",
    "Access-Control-Request-Headers": "Authorization",
}


def test_許可した画面からの確認の通信は通る(client):
    res = client.options("/notes/1", headers={"Origin": "http://localhost:3000", **PREFLIGHT})
    assert res.status_code == 200
    assert res.headers["access-control-allow-origin"] == "http://localhost:3000"


def test_知らないサイトからの確認の通信は断る(client):
    res = client.options("/notes/1", headers={"Origin": "https://evil.example.com", **PREFLIGHT})
    assert res.status_code == 400
    assert "access-control-allow-origin" not in res.headers


def test_クッキーの送信は許可しない(client):
    res = client.options("/notes/1", headers={"Origin": "http://localhost:3000", **PREFLIGHT})
    assert "access-control-allow-credentials" not in res.headers
