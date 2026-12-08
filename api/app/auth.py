from fastapi import Header, HTTPException, status

from app.config import settings


def exigir_token(authorization: str | None = Header(default=None), x_api_token: str | None = Header(default=None)) -> None:
    token = None
    if x_api_token:
        token = x_api_token.strip()
    elif authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
    if not token or token != settings.api_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido")
