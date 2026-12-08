from fastapi import APIRouter

from app.api.routers import auth, boards, cards, lists

api_router = APIRouter(prefix="/api")
api_router.include_router(auth.router)
api_router.include_router(boards.router)
api_router.include_router(lists.router)
api_router.include_router(cards.router)
