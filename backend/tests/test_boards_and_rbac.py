from fastapi.testclient import TestClient

from tests.conftest import auth_headers


def test_board_visibility_and_rbac_across_roles(client: TestClient) -> None:
    owner_h = auth_headers(client, "owner@demo.com")
    member_h = auth_headers(client, "member@demo.com")
    viewer_h = auth_headers(client, "viewer@demo.com")

    reg = client.post(
        "/api/auth/register",
        json={"email": "outsider@demo.com", "name": "Outsider", "password": "secret123"},
    )
    outsider_h = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    # Outsider sees no boards and gets 403 on seeded board
    assert client.get("/api/boards", headers=outsider_h).json() == []
    assert client.get("/api/boards/1", headers=outsider_h).status_code == 403
    assert client.get("/api/boards/1/members", headers=outsider_h).status_code == 403

    # Each seeded role sees their own role and ordered lists/cards
    for headers, expected_role in [(owner_h, "owner"), (member_h, "member"), (viewer_h, "viewer")]:
        boards = client.get("/api/boards", headers=headers).json()
        assert len(boards) == 1
        assert boards[0]["role"] == expected_role

        detail = client.get("/api/boards/1", headers=headers)
        assert detail.status_code == 200
        body = detail.json()
        assert body["role"] == expected_role
        assert [lst["title"] for lst in body["lists"]] == ["To Do", "In Progress", "Done"]
        assert [lst["position"] for lst in body["lists"]] == [0, 1, 2]

    # Only owner can rename or delete a board
    assert client.patch("/api/boards/1", json={"title": "Nope"}, headers=member_h).status_code == 403
    assert client.patch("/api/boards/1", json={"title": "Nope"}, headers=viewer_h).status_code == 403
    assert client.delete("/api/boards/1", headers=member_h).status_code == 403

    renamed = client.patch("/api/boards/1", json={"title": "Launch Q2 Updated"}, headers=owner_h)
    assert renamed.status_code == 200
    assert renamed.json()["title"] == "Launch Q2 Updated"


def test_member_management_and_last_owner_protection(client: TestClient) -> None:
    owner_h = auth_headers(client, "owner@demo.com")
    member_h = auth_headers(client, "member@demo.com")

    reg = client.post(
        "/api/auth/register",
        json={"email": "collab@demo.com", "name": "Collab", "password": "secret123"},
    )
    collab_id = reg.json()["user"]["id"]
    collab_h = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    # Member cannot invite
    assert (
        client.post(
            "/api/boards/1/members",
            json={"email": "collab@demo.com", "role": "viewer"},
            headers=member_h,
        ).status_code
        == 403
    )

    # Unknown user returns 404
    assert (
        client.post(
            "/api/boards/1/members",
            json={"email": "missing@demo.com", "role": "viewer"},
            headers=owner_h,
        ).status_code
        == 404
    )

    # Owner invites collab as viewer, then promotes to member
    invited = client.post(
        "/api/boards/1/members",
        json={"email": "COLLAB@demo.com", "role": "viewer"},
        headers=owner_h,
    )
    assert invited.status_code == 201
    assert invited.json()["role"] == "viewer"

    # Duplicate invite returns 409
    assert (
        client.post(
            "/api/boards/1/members",
            json={"email": "collab@demo.com", "role": "member"},
            headers=owner_h,
        ).status_code
        == 409
    )

    # Update role
    updated = client.patch(
        f"/api/boards/1/members/{collab_id}",
        json={"role": "member"},
        headers=owner_h,
    )
    assert updated.status_code == 200
    assert updated.json()["role"] == "member"
    assert client.get("/api/boards/1", headers=collab_h).json()["role"] == "member"

    # Cannot demote or remove last owner (owner id = 1)
    assert (
        client.patch("/api/boards/1/members/1", json={"role": "member"}, headers=owner_h).status_code
        == 400
    )
    assert client.delete("/api/boards/1/members/1", headers=owner_h).status_code == 400

    # Can remove collab
    assert client.delete(f"/api/boards/1/members/{collab_id}", headers=owner_h).status_code == 204
    assert client.get("/api/boards/1", headers=collab_h).status_code == 403


def test_create_and_delete_board(client: TestClient) -> None:
    member_h = auth_headers(client, "member@demo.com")
    created = client.post("/api/boards", json={"title": "Personal Sprint"}, headers=member_h)
    assert created.status_code == 201
    board_id = created.json()["id"]
    assert created.json()["role"] == "owner"

    assert client.delete(f"/api/boards/{board_id}", headers=member_h).status_code == 204
    assert client.get(f"/api/boards/{board_id}", headers=member_h).status_code == 404
