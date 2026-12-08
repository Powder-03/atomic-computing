from fastapi.testclient import TestClient

from tests.conftest import auth_headers


def test_viewer_cannot_mutate_lists_or_cards(client: TestClient) -> None:
    viewer_h = auth_headers(client, "viewer@demo.com")

    assert client.post("/api/boards/1/lists", json={"title": "Blocked"}, headers=viewer_h).status_code == 403
    assert client.patch("/api/lists/1", json={"title": "Blocked"}, headers=viewer_h).status_code == 403
    assert client.patch("/api/lists/1/move", json={"position": 2}, headers=viewer_h).status_code == 403
    assert client.delete("/api/lists/1", headers=viewer_h).status_code == 403

    assert client.post("/api/lists/1/cards", json={"title": "Blocked"}, headers=viewer_h).status_code == 403
    assert client.patch("/api/cards/1", json={"title": "Blocked"}, headers=viewer_h).status_code == 403
    assert (
        client.patch("/api/cards/1/move", json={"target_list_id": 2, "position": 0}, headers=viewer_h).status_code
        == 403
    )
    assert client.delete("/api/cards/1", headers=viewer_h).status_code == 403


def test_list_create_rename_move_and_delete(client: TestClient) -> None:
    member_h = auth_headers(client, "member@demo.com")

    # Create 4th list ("Review")
    created = client.post("/api/boards/1/lists", json={"title": "Review"}, headers=member_h)
    assert created.status_code == 201
    review_id = created.json()["id"]
    assert created.json()["position"] == 3

    # Negative position returns 422
    assert client.patch(f"/api/lists/{review_id}/move", json={"position": -1}, headers=member_h).status_code == 422

    # Move Review to position 1
    moved = client.patch(f"/api/lists/{review_id}/move", json={"position": 1}, headers=member_h)
    assert moved.status_code == 200
    assert moved.json()["position"] == 1

    board = client.get("/api/boards/1", headers=member_h).json()
    assert [(lst["title"], lst["position"]) for lst in board["lists"]] == [
        ("To Do", 0),
        ("Review", 1),
        ("In Progress", 2),
        ("Done", 3),
    ]

    # Rename and delete Review, verifying contiguous re-indexing
    renamed = client.patch(f"/api/lists/{review_id}", json={"title": "QA"}, headers=member_h)
    assert renamed.status_code == 200
    assert renamed.json()["title"] == "QA"

    assert client.delete(f"/api/lists/{review_id}", headers=member_h).status_code == 204
    board_after = client.get("/api/boards/1", headers=member_h).json()
    assert [(lst["title"], lst["position"]) for lst in board_after["lists"]] == [
        ("To Do", 0),
        ("In Progress", 1),
        ("Done", 2),
    ]


def test_card_same_list_cross_list_and_cross_board_guard(client: TestClient) -> None:
    member_h = auth_headers(client, "member@demo.com")

    # Seeded To Do (list 1) has cards 1, 2, 3. Move card 3 to index 0 (same-list move)
    move_same = client.patch("/api/cards/3/move", json={"target_list_id": 1, "position": 0}, headers=member_h)
    assert move_same.status_code == 200
    assert move_same.json() == {"id": 3, "list_id": 1, "position": 0}

    board = client.get("/api/boards/1", headers=member_h).json()
    todo_cards = board["lists"][0]["cards"]
    assert [(c["id"], c["position"]) for c in todo_cards] == [(3, 0), (1, 1), (2, 2)]

    # Cross-list move: move card 3 from list 1 to list 2 at clamped large position 99
    move_cross = client.patch("/api/cards/3/move", json={"target_list_id": 2, "position": 99}, headers=member_h)
    assert move_cross.status_code == 200
    assert move_cross.json() == {"id": 3, "list_id": 2, "position": 2}

    board2 = client.get("/api/boards/1", headers=member_h).json()
    assert [(c["id"], c["position"]) for c in board2["lists"][0]["cards"]] == [(1, 0), (2, 1)]
    assert [(c["id"], c["position"]) for c in board2["lists"][1]["cards"]] == [(4, 0), (5, 1), (3, 2)]

    # Missing target list returns 404
    assert (
        client.patch("/api/cards/3/move", json={"target_list_id": 9999, "position": 0}, headers=member_h).status_code
        == 404
    )

    # Negative position returns 422
    assert (
        client.patch("/api/cards/3/move", json={"target_list_id": 2, "position": -2}, headers=member_h).status_code
        == 422
    )

    # Create second board + list; moving card 3 there must return 400
    b2 = client.post("/api/boards", json={"title": "Other Board"}, headers=member_h).json()
    other_list = client.post(f"/api/boards/{b2['id']}/lists", json={"title": "Other List"}, headers=member_h).json()
    assert (
        client.patch(
            "/api/cards/3/move",
            json={"target_list_id": other_list["id"], "position": 0},
            headers=member_h,
        ).status_code
        == 400
    )


def test_card_create_update_and_delete(client: TestClient) -> None:
    member_h = auth_headers(client, "member@demo.com")

    created = client.post(
        "/api/lists/1/cards",
        json={"title": "Verify DB", "description": "Check Neon SSL"},
        headers=member_h,
    )
    assert created.status_code == 201
    card_id = created.json()["id"]
    assert created.json()["position"] == 3

    updated = client.patch(
        f"/api/cards/{card_id}",
        json={"title": "Verify Neon DB", "description": "SSL verified"},
        headers=member_h,
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Verify Neon DB"

    assert client.delete(f"/api/cards/{card_id}", headers=member_h).status_code == 204
    assert client.patch(f"/api/cards/{card_id}", json={"title": "Gone"}, headers=member_h).status_code == 404
