from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password, normalize_email
from app.models import Board, BoardList, BoardMember, Card, User

INITIAL_SEED_SUMMARY = """### Overview
**Product Launch Q2** currently tracks **7 cards** across **3 lists** (`To Do`, `In Progress`, and `Done`). Core infrastructure and design specs are completed, active engineering is focused on API integration and role-based testing, and launch marketing tasks remain queued.

### Progress by List
- **To Do (3 cards):** Write launch blog post, Set up analytics funnel, Prepare customer onboarding email
- **In Progress (2 cards):** Build drag-and-drop Kanban UI, Configure Neon PostgreSQL & Render deployment
- **Done (2 cards):** Finalize Q2 product roadmap, Design role-based permission matrix

### Recommended Next Steps
1. Complete the drag-and-drop UI and Neon deployment cards in **In Progress**.
2. Prioritize the analytics funnel setup before publishing the launch blog post."""


def seed_demo_data(db: Session) -> None:
    """Seed demo users, sample board, lists, cards, and cached summary idempotently."""
    owner_email = normalize_email("owner@demo.com")
    existing_owner = db.scalar(select(User).where(User.email == owner_email))
    if existing_owner is not None:
        return

    demo_pw_hash = hash_password("demo1234")
    owner = User(email=owner_email, name="Alex Owner", password_hash=demo_pw_hash)
    member = User(email=normalize_email("member@demo.com"), name="Sam Member", password_hash=demo_pw_hash)
    viewer = User(email=normalize_email("viewer@demo.com"), name="Pat Viewer", password_hash=demo_pw_hash)
    db.add_all([owner, member, viewer])
    db.flush()

    board = Board(
        title="Product Launch Q2",
        ai_summary=INITIAL_SEED_SUMMARY,
        ai_summary_updated_at=datetime.now(UTC),
    )
    db.add(board)
    db.flush()

    db.add_all(
        [
            BoardMember(board_id=board.id, user_id=owner.id, role="owner"),
            BoardMember(board_id=board.id, user_id=member.id, role="member"),
            BoardMember(board_id=board.id, user_id=viewer.id, role="viewer"),
        ]
    )

    todo = BoardList(board_id=board.id, title="To Do", position=0)
    in_progress = BoardList(board_id=board.id, title="In Progress", position=1)
    done = BoardList(board_id=board.id, title="Done", position=2)
    db.add_all([todo, in_progress, done])
    db.flush()

    db.add_all(
        [
            Card(
                list_id=todo.id,
                title="Write launch blog post",
                description="Draft announcement covering RBAC, drag-and-drop workflow, and AI summaries.",
                position=0,
            ),
            Card(
                list_id=todo.id,
                title="Set up analytics funnel",
                description="Track sign-ups, board creations, and AI summary usage events.",
                position=1,
            ),
            Card(
                list_id=todo.id,
                title="Prepare customer onboarding email",
                description="Send quick-start guide to early beta testers.",
                position=2,
            ),
            Card(
                list_id=in_progress.id,
                title="Build drag-and-drop Kanban UI",
                description="Implement React board with @hello-pangea/dnd and optimistic move updates.",
                position=0,
            ),
            Card(
                list_id=in_progress.id,
                title="Configure Neon PostgreSQL & Render deployment",
                description="Connect FastAPI backend to Neon DB and deploy frontend on Vercel.",
                position=1,
            ),
            Card(
                list_id=done.id,
                title="Finalize Q2 product roadmap",
                description="Aligned engineering and design milestones for launch.",
                position=0,
            ),
            Card(
                list_id=done.id,
                title="Design role-based permission matrix",
                description="Defined owner, member, and viewer capabilities across boards and AI summaries.",
                position=1,
            ),
        ]
    )
    db.commit()
