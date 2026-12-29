"""ファイルのアップロード"""

import io
from pathlib import Path

from pypdf import PdfWriter

import main


def test_テキストファイルからノートができる(client, alice):
    res = client.post(
        "/upload",
        files={"file": ("memo.txt", "OS の授業：プロセスとスレッド".encode("utf-8"), "text/plain")},
        headers=alice,
    )
    assert res.status_code == 200
    assert res.json()["title"] == "memo.txt"
    assert res.json()["content"] == "OS の授業：プロセスとスレッド"


def test_PDFからノートができる(client, alice):
    pdf = io.BytesIO()
    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    writer.write(pdf)
    res = client.post(
        "/upload",
        files={"file": ("slides.pdf", pdf.getvalue(), "application/pdf")},
        headers=alice,
    )
    assert res.status_code == 200
    assert res.json()["title"] == "slides.pdf"


def test_ファイル名に上のフォルダを書いても保存先の外には書き込めない(client, alice):
    upload_dir = Path(main.UPLOAD_DIR).resolve()
    outside = upload_dir.parent / "escaped.txt"
    res = client.post(
        "/upload",
        files={"file": ("../escaped.txt", b"overwrite!", "text/plain")},
        headers=alice,
    )
    assert res.status_code == 200
    assert not outside.exists()
    # 保存先の中には、ちゃんと保存されている
    saved = [p for p in upload_dir.iterdir() if p.read_bytes() == b"overwrite!"]
    assert len(saved) == 1
    # ノートの題には、フォルダの部分を除いた名前を使う
    assert res.json()["title"] == "escaped.txt"


def test_同じ名前のファイルを上げても前のファイルを上書きしない(client, alice):
    for body in (b"first", b"second"):
        client.post("/upload", files={"file": ("same.txt", body, "text/plain")}, headers=alice)
    contents = {p.read_bytes() for p in Path(main.UPLOAD_DIR).iterdir()}
    assert {b"first", b"second"} <= contents


def test_上げたファイルのノートもAI検索の中身に入る(client, alice, chroma):
    res = client.post(
        "/upload", files={"file": ("rag.txt", b"retrieval augmented", "text/plain")}, headers=alice
    )
    assert chroma.items[str(res.json()["id"])]["document"] == "retrieval augmented"


def test_ログインしていないとアップロードできない(client):
    res = client.post("/upload", files={"file": ("a.txt", b"x", "text/plain")})
    assert res.status_code == 401
