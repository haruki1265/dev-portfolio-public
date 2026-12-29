from sqlalchemy import Column, Integer, String, Text, ForeignKey
from database import Base
from sqlalchemy.orm import relationship
from sqlalchemy import Column, Integer, String, Text, ForeignKey, DateTime
from sqlalchemy.sql import func


# 1. ユーザーテーブルの定義
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(
        String(100), unique=True, index=True, nullable=False
    )  # unique=Trueで重複禁止
    hashed_password = Column(String(255), nullable=False)  # ハッシュ化したパスワード

    # このユーザーが書いた「複数のノート」への繋がり
    notes = relationship("Note", back_populates="owner")


class Note(Base):
    __tablename__ = "notes"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(100), nullable=False)
    content = Column(Text, nullable=True)

    # 👇 誰のノートかを表すスタンプ（ユーザーのIDを指す「外部キー」）
    owner_id = Column(Integer, ForeignKey("users.id"))

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    # 👇 このノートの「持ち主（ユーザー）」への繋がり
    owner = relationship("User", back_populates="notes")
