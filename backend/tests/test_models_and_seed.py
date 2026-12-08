import pytest
from sqlalchemy import create_engine, event, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker

import app.models  # noqa: F401
from app.core.database import Base
from app.models import Board, BoardList, BoardMember, Card, User
from app.services.seed_service import seed_demo_data


@pytest.fixture()
def db_session(tmp_path) -> Session:
    db_file = tmp_path / "test_models.db"
    engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_conn, _record) -> None:
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


def test_seed_is_idempotent(db_session: Session) -> None:
    seed_demo_data(db_session)
    seed_demo_data(db_session)

    users = db_session.scalars(select(User)).all()
    boards = db_session.scalars(select(Board)).all()
    lists = db_session.scalars(select(BoardList)).all()
    cards = db_session.scalars(select(Card)).all()

    assert {u.email for u in users} == {"owner@demo.com", "member@demo.com", "viewer@demo.com"}
    assert len(boards) == 1
    assert boards[0].title == "Product Launch Q2"
    assert boards[0].ai_summary is not None
    assert len(lists) == 3
    assert len(cards) == 7


def test_role_check_constraint_and_cascade_delete(db_session: Session) -> None:
    seed_demo_data(db_session)
    board = db_session.scalar(select(Board))
    user = db_session.scalar(select(User))
    assert board is not None and user is not None

    bad_member = BoardMember(board_id=board.id, user_id=user.id, role="superadmin")
    db_session.add(bad_member)
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()

    db_session.delete(board)
    db_session.commit()

    assert db_session.scalars(select(BoardMember)).all() == []
    assert db_session.scalars(select(BoardList)).all() == []
    assert db_session.scalars(select(Card)).all() == []
