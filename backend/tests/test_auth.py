from fastapi.testclient import TestClient


def test_register_and_me(client: TestClient) -> None:
    resp = client.post(
        "/api/auth/register",
        json={"email": "  NewUser@Example.COM ", "name": "  New User ", "password": "secret123"},
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["user"]["email"] == "newuser@example.com"
    assert data["user"]["name"] == "New User"
    assert data["token_type"] == "bearer"

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {data['access_token']}"})
    assert me.status_code == 200
    assert me.json()["email"] == "newuser@example.com"


def test_register_duplicate_email_returns_409(client: TestClient) -> None:
    resp = client.post(
        "/api/auth/register",
        json={"email": "OWNER@DEMO.COM", "name": "Dup", "password": "secret123"},
    )
    assert resp.status_code == 409


def test_login_demo_user_and_invalid_password(client: TestClient) -> None:
    ok = client.post("/api/auth/login", json={"email": "OWNER@DEMO.COM", "password": "demo1234"})
    assert ok.status_code == 200
    assert ok.json()["user"]["email"] == "owner@demo.com"

    bad = client.post("/api/auth/login", json={"email": "owner@demo.com", "password": "wrong"})
    assert bad.status_code == 401


def test_me_requires_valid_token(client: TestClient) -> None:
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"}).status_code == 401
