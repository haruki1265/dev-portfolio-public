"""テストの共通の準備。

- DB は一時フォルダの SQLite を使う（PostgreSQL や Docker は要らない）
- ChromaDB と Gemini は偽物に差し替える（ネットにも API キーにも頼らない）
- main.py は読み込んだ時点で環境変数を読むので、ここで先に環境変数を決めてから読み込む
"""

import os
import sys
import tempfile
import uuid
from pathlib import Path

import pytest

TMP_DIR = Path(tempfile.mkdtemp(prefix="ai-note-test-"))

# .env より先に決めておく（load_dotenv は、すでにある環境変数を上書きしない）
os.environ["DATABASE_URL"] = f"sqlite:///{(TMP_DIR / 'test.db').as_posix()}"
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-only-0123456789"
os.environ["GEMINI_API_KEY"] = "dummy-key-for-tests"
os.environ["CHROMA_PATH"] = str(TMP_DIR / "chroma_db")
os.environ["UPLOAD_DIR"] = str(TMP_DIR / "uploads")
os.environ["ALLOWED_ORIGINS"] = "http://localhost:3000"

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import main  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402


class FakeCollection:
    """ChromaDB のコレクションの代わり。

    本物は文章を意味のベクトルにするためのモデルをネットから取ってくるので、テストでは使わない。
    検索は「持ち主で絞って、入っている順に返す」だけにしてある（意味の近さは見ない）。
    """

    def __init__(self):
        self.items: dict[str, dict] = {}

    def add(self, documents, ids, metadatas):
        # 本物の add は、すでにある ID を上書きしない
        for doc, id_, meta in zip(documents, ids, metadatas):
            self.items.setdefault(id_, {"document": doc, "metadata": meta})

    def upsert(self, documents, ids, metadatas):
        for doc, id_, meta in zip(documents, ids, metadatas):
            self.items[id_] = {"document": doc, "metadata": meta}

    def delete(self, ids):
        for id_ in ids:
            self.items.pop(id_, None)

    def query(self, query_texts, n_results, where):
        hits = [
            item
            for item in self.items.values()
            if all(item["metadata"].get(k) == v for k, v in where.items())
        ][:n_results]
        return {
            "documents": [[h["document"] for h in hits]],
            "metadatas": [[h["metadata"] for h in hits]],
        }


class FakeGemini:
    """ask_gemini の代わり。渡された質問文を記録して、決めた答えを返す"""

    def __init__(self):
        self.prompts: list[str] = []
        self.reply = "（テスト用の答え）"

    def __call__(self, prompt: str) -> str:
        self.prompts.append(prompt)
        return self.reply


@pytest.fixture
def chroma(monkeypatch):
    fake = FakeCollection()
    monkeypatch.setattr(main, "chroma_collection", fake)
    return fake


@pytest.fixture
def gemini(monkeypatch):
    fake = FakeGemini()
    monkeypatch.setattr(main, "ask_gemini", fake)
    return fake


@pytest.fixture
def client(chroma, gemini):
    return TestClient(main.app)


def signup_and_login(client: TestClient) -> dict:
    """新しいユーザーを作ってログインし、そのユーザーとして送るためのヘッダーを返す"""
    email = f"user-{uuid.uuid4().hex[:8]}@example.com"
    password = "correct-horse-battery"
    assert client.post("/signup", json={"email": email, "password": password}).status_code == 200
    res = client.post("/login", data={"username": email, "password": password})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture
def alice(client):
    return signup_and_login(client)


@pytest.fixture
def bob(client):
    return signup_and_login(client)
