from typing import Dict, List, Literal

from pydantic import BaseModel, Field, field_validator


class ChatRequest(BaseModel):
    question: str = Field(
        ...,
        min_length=1,
        max_length=1000,
        description="Medical question asked by the user.",
    )
    history: List[Dict[str, str]] = Field(
        default_factory=list,
        description="Previous messages from the current conversation.",
    )
    locale: Literal["en", "hi", "gu", "mr"] = "en"

    @field_validator("question", mode="before")
    @classmethod
    def strip_question(cls, value):
        return value.strip() if isinstance(value, str) else value
