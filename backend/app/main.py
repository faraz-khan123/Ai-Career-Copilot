from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.db.database import Base, engine
from app.api.routes import auth, resumes, analysis, content, interview

# Create tables on startup (fine for dev; use Alembic migrations in production)
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="AI Career Co-Pilot API",
    description="Multi-agent, RAG-powered job & skill gap analyzer backend.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(resumes.router)
app.include_router(analysis.router)
app.include_router(content.router)
app.include_router(interview.router)


@app.get("/api/health", tags=["health"])
def health_check():
    return {"status": "ok", "service": "ai-career-copilot-backend"}
