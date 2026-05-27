from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    DATABASE_URL:              str = "sqlite:///./expense.db"
    SECRET_KEY:                str = "expenseflow-permanent-secret-key-2024-do-not-change"
    ALGORITHM:                 str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 43200

    MAIL_USERNAME:  str = ""
    MAIL_PASSWORD:  str = ""
    MAIL_FROM:      str = ""
    MAIL_SERVER:    str = "smtp.gmail.com"
    MAIL_PORT:      int = 587
    MAIL_FROM_NAME: str = "ExpenseFlow"

    class Config:
        env_file = ".env"

settings = Settings()
