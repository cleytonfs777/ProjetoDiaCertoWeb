from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import financas, organizacao, sync

app = FastAPI(
    title="DiaCerto API",
    version="2.0.0",
    description="API central (Postgres) para o site e sync com o app SQLite.",
)

origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(sync.router)
app.include_router(financas.router)
app.include_router(organizacao.router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "servico": "diacerto-api"}
