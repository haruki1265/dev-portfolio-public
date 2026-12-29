"""ログインまわり：登録・ログイン・ログインのしるし（JWT）の確認"""

from datetime import datetime, timedelta, timezone

import jwt

import main


def test_同じメールアドレスでは2回登録できない(client):
    body = {"email": "twice@example.com", "password": "pw-12345"}
    assert client.post("/signup", json=body).status_code == 200
    res = client.post("/signup", json=body)
    assert res.status_code == 400


def test_パスワードはハッシュにして保存する(client):
    client.post("/signup", json={"email": "hash@example.com", "password": "plain-password"})
    db = main.SessionLocal()
    try:
        user = db.query(main.models.User).filter_by(email="hash@example.com").one()
    finally:
        db.close()
    assert user.hashed_password != "plain-password"
    assert user.hashed_password.startswith("$2")  # bcrypt の形


def test_パスワードが違うとログインできない(client):
    client.post("/signup", json={"email": "wrong@example.com", "password": "right-pw"})
    res = client.post("/login", data={"username": "wrong@example.com", "password": "bad-pw"})
    assert res.status_code == 400
    assert "access_token" not in res.json()


def test_いないユーザーとパスワード違いは同じ答えにする(client):
    """どちらが間違っているかを教えると、登録済みのメールアドレスを探られてしまう"""
    client.post("/signup", json={"email": "exists@example.com", "password": "right-pw"})
    a = client.post("/login", data={"username": "exists@example.com", "password": "bad-pw"})
    b = client.post("/login", data={"username": "nobody@example.com", "password": "bad-pw"})
    assert (a.status_code, a.json()) == (b.status_code, b.json())


def test_ログインしていないとノートを見られない(client):
    assert client.get("/notes").status_code == 401


def test_でたらめなしるしでは入れない(client):
    res = client.get("/notes", headers={"Authorization": "Bearer not-a-real-token"})
    assert res.status_code == 401


def test_ほかの鍵で作ったしるしでは入れない(client, alice):
    fake = jwt.encode(
        {"sub": "1", "exp": datetime.now(timezone.utc) + timedelta(minutes=5)},
        "someone-elses-key-that-is-long-enough-32b",
        algorithm="HS256",
    )
    res = client.get("/notes", headers={"Authorization": f"Bearer {fake}"})
    assert res.status_code == 401


def test_期限切れのしるしでは入れない(client, alice):
    expired = jwt.encode(
        {"sub": "1", "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        main.SECRET_KEY,
        algorithm="HS256",
    )
    res = client.get("/notes", headers={"Authorization": f"Bearer {expired}"})
    assert res.status_code == 401
