from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://diacerto:diacerto_dev_change_me@localhost:5432/diacerto"
    api_token: str = "dev-token-troque-em-producao"
    cors_origins: str = "http://localhost:5173,http://localhost:8080"
    tz: str = "America/Sao_Paulo"


settings = Settings()
