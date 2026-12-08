import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

import app.main as app_main
import app.models  # noqa: F401
from app.api.deps import get_db
from app.core.database import Base
from app.services.seed_service import seed_demo_data


@pytest.fixture()
def client(tmp_path, monkeypatch) -> TestClient:
    """Create a TestClient backed by an isolated temporary SQLite database."""
    db_file = tmp_path / "test_app.db"
    test_engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})

    @event.listens_for(test_engine, "connect")
    def _fk_on(dbapi_conn, _record) -> None:
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

    monkeypatch.setattr(app_main, "engine", test_engine)
    monkeypatch.setattr(app_main, "SessionLocal", TestingSessionLocal)

    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    try:
        seed_demo_data(db)
    finally:
        db.close()

    def override_get_db():
        session: Session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    application = app_main.create_app()
    application.dependency_overrides[get_db] = override_get_db

    with TestClient(application) as test_client:
        yield test_client

    application.dependency_overrides.clear()
    test_engine.dispose()


def auth_headers(client: TestClient, email: str, password: str = "demo1234") -> dict[str, str]:
    """Log in and return an Authorization Bearer header dictionary."""
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
