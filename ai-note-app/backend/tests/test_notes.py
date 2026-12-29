"""ノートの作成・一覧・更新・削除と、持ち主の確認"""


def make_note(client, headers, title="授業メモ", content="TCP は3ウェイハンドシェイクでつなぐ"):
    res = client.post("/notes", json={"title": title, "content": content}, headers=headers)
    assert res.status_code == 200
    return res.json()


def test_作ったノートが一覧に出る(client, alice):
    note = make_note(client, alice)
    notes = client.get("/notes", headers=alice).json()
    assert [n["id"] for n in notes] == [note["id"]]


def test_一覧には自分のノートだけが出る(client, alice, bob):
    make_note(client, alice, title="alice のノート")
    make_note(client, bob, title="bob のノート")
    titles = [n["title"] for n in client.get("/notes", headers=alice).json()]
    assert titles == ["alice のノート"]


def test_自分のノートは更新できる(client, alice):
    note = make_note(client, alice)
    res = client.put(
        f"/notes/{note['id']}", json={"title": "新しい題", "content": "新しい本文"}, headers=alice
    )
    assert res.status_code == 200
    assert res.json()["content"] == "新しい本文"


def test_他人のノートは更新できない(client, alice, bob):
    note = make_note(client, alice)
    res = client.put(
        f"/notes/{note['id']}", json={"title": "乗っ取り", "content": "x"}, headers=bob
    )
    assert res.status_code == 404
    assert client.get("/notes", headers=alice).json()[0]["title"] == "授業メモ"


def test_自分のノートは削除できる(client, alice):
    note = make_note(client, alice)
    assert client.delete(f"/notes/{note['id']}", headers=alice).status_code == 200
    assert client.get("/notes", headers=alice).json() == []


def test_他人のノートは削除できない(client, alice, bob):
    note = make_note(client, alice)
    assert client.delete(f"/notes/{note['id']}", headers=bob).status_code == 404
    assert len(client.get("/notes", headers=alice).json()) == 1


def test_ログインしていないと削除できない(client, alice):
    note = make_note(client, alice)
    assert client.delete(f"/notes/{note['id']}").status_code == 401


# --- ChromaDB（AI 検索の中身）とノートがずれないこと ---


def test_作ったノートはAI検索の中身にも入る(client, alice, chroma):
    note = make_note(client, alice, content="ベクトル検索の練習")
    assert chroma.items[str(note["id"])]["document"] == "ベクトル検索の練習"


def test_削除したノートはAI検索の中身からも消える(client, alice, chroma):
    note = make_note(client, alice)
    client.delete(f"/notes/{note['id']}", headers=alice)
    assert str(note["id"]) not in chroma.items


def test_更新したノートはAI検索の中身も新しくなる(client, alice, chroma):
    note = make_note(client, alice, title="古い題", content="古い本文")
    client.put(
        f"/notes/{note['id']}", json={"title": "新しい題", "content": "新しい本文"}, headers=alice
    )
    item = chroma.items[str(note["id"])]
    assert item["document"] == "新しい本文"
    assert item["metadata"]["title"] == "新しい題"


def test_本文を空にしたノートはAI検索の中身から消える(client, alice, chroma):
    note = make_note(client, alice, content="あとで消す本文")
    client.put(f"/notes/{note['id']}", json={"title": "題だけ", "content": ""}, headers=alice)
    assert str(note["id"]) not in chroma.items
