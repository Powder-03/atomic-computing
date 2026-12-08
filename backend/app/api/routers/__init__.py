from fastapi import APIRouter

from app.api.routers import auth, boards

api_router = APIRouter(prefix="/api")
api_router.include_router(auth.router)
api_router.include_router(boards.router)
