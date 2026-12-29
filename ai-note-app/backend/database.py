import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base
from sqlalchemy.orm import sessionmaker

# 🟢 環境変数 DATABASE_URL があればクラウドDBを使い、無ければパソコンのDBを使う！
SQLALCHEMY_DATABASE_URL = os.getenv(
    "DATABASE_URL", "postgresql://postgres:password@localhost:5432/note_db"
)

# Renderが発行する postgres:// を SQLAlchemy用の postgresql:// に補正する安全処理
if SQLALCHEMY_DATABASE_URL and SQLALCHEMY_DATABASE_URL.startswith("postgres://"):
    SQLALCHEMY_DATABASE_URL = SQLALCHEMY_DATABASE_URL.replace(
        "postgres://", "postgresql://", 1
    )

# 使う部品（ドライバ）を psycopg2 に固定する。
# SQLAlchemy 2.1 から postgresql:// の既定が psycopg（v3）に変わり、
# requirements.txt の psycopg2-binary だけでは起動できなくなったため。
if SQLALCHEMY_DATABASE_URL.startswith("postgresql://"):
    SQLALCHEMY_DATABASE_URL = SQLALCHEMY_DATABASE_URL.replace(
        "postgresql://", "postgresql+psycopg2://", 1
    )

# SQLite（手元の簡単な確認やテスト）では、FastAPI が別のスレッドから同じ接続を使うので、その制限を外す
connect_args = (
    {"check_same_thread": False}
    if SQLALCHEMY_DATABASE_URL.startswith("sqlite")
    else {}
)

engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args=connect_args)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()
