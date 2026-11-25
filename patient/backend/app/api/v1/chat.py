import logging

import httpx
from fastapi import APIRouter, HTTPException
from google.genai import errors as gemini_errors
from groq import APIError as GroqAPIError

from app.core.config import settings
from app.schemas.chat_schema import ChatRequest
from app.schemas.response_schema import ApiResponse
from app.services.gemini_service import gemini_service
from app.services.groq_service import groq_service


router = APIRouter()
logger = logging.getLogger(__name__)

OFF_TOPIC = "MEDIBOT_OFF_TOPIC"
GREETINGS = {"hi", "hello", "hey", "namaste", "नमस्ते", "नमस्कार", "નમસ્તે", "નમસ્કાર"}
SCOPE_REPLIES = {
    "en": "I can help with health questions, lab reports, and nutrition.",
    "hi": "मैं स्वास्थ्य, जाँच रिपोर्ट और पोषण से जुड़े सवालों में मदद कर सकता हूँ।",
    "gu": "હું આરોગ્ય, તપાસ રિપોર્ટ અને પોષણ વિશેના પ્રશ્નોમાં મદદ કરી શકું છું.",
    "mr": "मी आरोग्य, तपासणी अहवाल आणि पोषणाबद्दलच्या प्रश्नांत मदत करू शकतो.",
}


def chat_response(question: str, answer: str) -> ApiResponse:
    return ApiResponse(
        success=True,
        message="Response generated successfully.",
        data={"question": question, "answer": answer},
    )


@router.post("/chat", response_model=ApiResponse)
def chat(request: ChatRequest):
    scope_reply = SCOPE_REPLIES[request.locale]
    if request.question.casefold().strip("!?.,।… ") in GREETINGS:
        return chat_response(request.question, scope_reply)

    providers = (
        ("Groq", settings.groq_api_key, groq_service),
        ("Gemini", settings.gemini_api_key, gemini_service),
    )
    for name, api_key, provider in providers:
        if not api_key.strip():
            continue
        try:
            answer = provider.generate_response(request.question, request.history)
        except (GroqAPIError, gemini_errors.APIError, httpx.TransportError, RuntimeError) as error:
            logger.warning(
                "MediBot %s failed (%s, status=%s)",
                name,
                type(error).__name__,
                getattr(error, "status_code", getattr(error, "code", None)),
            )
            continue

        if answer.partition("\n")[0].strip() == OFF_TOPIC:
            answer = scope_reply
        return chat_response(request.question, answer)

    raise HTTPException(
        status_code=503,
        detail={
            "code": "MEDIBOT_UNAVAILABLE",
            "message": "MediBot is temporarily unavailable.",
        },
    )
