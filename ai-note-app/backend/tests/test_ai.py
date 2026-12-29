"""AI の機能：要約・全ノート検索（RAG）・エージェント・チャットと、Gemini の失敗の扱い"""

import json

import pytest
from fastapi import HTTPException
from google.genai import errors as genai_errors

import main
from test_notes import make_note


def test_要約にはそのノートの本文を渡す(client, alice, gemini):
    note = make_note(client, alice, content="DNS は名前から IP アドレスを引く仕組み")
    gemini.reply = "DNS の要約"
    res = client.post(f"/notes/{note['id']}/summarize", headers=alice)
    assert res.json() == {"summary": "DNS の要約"}
    assert "DNS は名前から IP アドレスを引く仕組み" in gemini.prompts[-1]


def test_他人のノートは要約できない(client, alice, bob, gemini):
    note = make_note(client, alice)
    assert client.post(f"/notes/{note['id']}/summarize", headers=bob).status_code == 404
    assert gemini.prompts == []


def test_全ノート検索は自分のノートだけをAIに渡す(client, alice, bob, gemini):
    make_note(client, alice, content="alice の秘密のメモ")
    make_note(client, bob, content="bob のメモ")
    client.post("/ask", json={"question": "メモは？"}, headers=bob)
    assert "bob のメモ" in gemini.prompts[-1]
    assert "alice の秘密のメモ" not in gemini.prompts[-1]


def test_削除したノートは全ノート検索の答えに使わない(client, alice, gemini):
    make_note(client, alice, content="残すノート")
    gone = make_note(client, alice, content="消したノート")
    client.delete(f"/notes/{gone['id']}", headers=alice)
    client.post("/ask", json={"question": "ノートは？"}, headers=alice)
    assert "残すノート" in gemini.prompts[-1]
    assert "消したノート" not in gemini.prompts[-1]


def test_更新したノートは新しい本文で答える(client, alice, gemini):
    note = make_note(client, alice, content="古い本文")
    client.put(f"/notes/{note['id']}", json={"title": "t", "content": "新しい本文"}, headers=alice)
    client.post("/ask", json={"question": "本文は？"}, headers=alice)
    assert "新しい本文" in gemini.prompts[-1]
    assert "古い本文" not in gemini.prompts[-1]


def test_ノートが無ければAIを呼ばずにそう答える(client, alice, gemini):
    res = client.post("/ask", json={"question": "何かある？"}, headers=alice)
    assert res.json() == {"answer": "関連するノートが見つかりませんでした。"}
    assert gemini.prompts == []


def test_エージェントはJSONの答えからノートを作る(client, alice, gemini):
    gemini.reply = '了解です。\n{"action": "create_note", "title": "買い物", "content": "牛乳と卵"}'
    res = client.post("/ai/agent", json={"prompt": "買い物メモを作って"}, headers=alice)
    assert res.json()["agent_action"] == "created_note"
    titles = [n["title"] for n in client.get("/notes", headers=alice).json()]
    assert titles == ["買い物"]


def test_エージェントはふつうの答えならノートを作らない(client, alice, gemini):
    gemini.reply = "こんにちは"
    res = client.post("/ai/agent", json={"prompt": "こんにちは"}, headers=alice)
    assert res.json() == {"agent_action": "chat", "message": "こんにちは"}
    assert client.get("/notes", headers=alice).json() == []


def test_チャットは会話の流れと自分のノートをAIに渡す(client, alice, gemini):
    make_note(client, alice, title="ネットワーク", content="IPv6 は128ビット")
    messages = [
        {"role": "user", "content": "IPv6 について教えて"},
        {"role": "model", "content": "何が知りたいですか？"},
        {"role": "user", "content": "アドレスの長さは？"},
    ]
    client.post("/ai/chat", json={"messages": messages}, headers=alice)
    prompt = gemini.prompts[-1]
    assert "IPv6 は128ビット" in prompt
    assert "何が知りたいですか？" in prompt


# --- Gemini が失敗したときに、理由の分かるエラーを返すこと ---


def quota_error(quota_id: str) -> genai_errors.APIError:
    return genai_errors.APIError(
        429,
        {"error": {"code": 429, "message": f"Quota exceeded, quotaId: {quota_id}", "status": "RESOURCE_EXHAUSTED"}},
    )


def call_real_ask_gemini(monkeypatch, exc: Exception) -> HTTPException:
    def raise_it(**kwargs):
        raise exc

    monkeypatch.setattr(main.gemini_client.models, "generate_content", raise_it)
    with pytest.raises(HTTPException) as info:
        main.ask_gemini("テスト")
    return info.value


def test_1日の上限に当たったら明日試すよう案内する(monkeypatch):
    err = call_real_ask_gemini(monkeypatch, quota_error("GenerateRequestsPerDayPerProjectPerModel-FreeTier"))
    assert err.status_code == 429
    assert "明日" in err.detail


def test_1分の上限に当たったら少し待つよう案内する(monkeypatch):
    err = call_real_ask_gemini(monkeypatch, quota_error("GenerateRequestsPerMinutePerProjectPerModel-FreeTier"))
    assert err.status_code == 429
    assert "1分" in err.detail


def test_Gemini側の不調は502にする(monkeypatch):
    server_error = genai_errors.APIError(503, {"error": {"code": 503, "message": "overloaded", "status": "UNAVAILABLE"}})
    assert call_real_ask_gemini(monkeypatch, server_error).status_code == 502


def test_時間切れは504にする(monkeypatch):
    class ReadTimeout(Exception):
        pass

    assert call_real_ask_gemini(monkeypatch, ReadTimeout()).status_code == 504


def test_AIの失敗はそのまま画面に伝える(client, alice, monkeypatch):
    def over_limit(prompt):
        raise HTTPException(status_code=429, detail="今日のAIの利用上限（無料枠）に達しました。")

    monkeypatch.setattr(main, "ask_gemini", over_limit)
    note = make_note(client, alice)
    res = client.post(f"/notes/{note['id']}/summarize", headers=alice)
    assert res.status_code == 429
    assert json.loads(res.text)["detail"].startswith("今日のAIの利用上限")
