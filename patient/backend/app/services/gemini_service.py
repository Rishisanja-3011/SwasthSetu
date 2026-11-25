from google import genai
from google.genai import types

from app.core.config import settings
from app.prompts.medical_prompt import MEDICAL_SYSTEM_PROMPT
from app.utils.text_formatter import clean_response


class GeminiService:
    def __init__(self):
        self.client = None

    def _client(self):
        if self.client is None:
            if not settings.gemini_api_key.strip():
                raise RuntimeError("MediBot AI provider is not configured.")
            self.client = genai.Client(api_key=settings.gemini_api_key.strip())
        return self.client

    def generate_response(self, question: str, history: list):
        roles = {"user": "user", "assistant": "model"}
        contents = [
            types.Content(
                role=roles[message["role"]],
                parts=[types.Part.from_text(text=message.get("content", ""))],
            )
            for message in history
            if message.get("role") in roles and message.get("content")
        ]
        contents.append(types.Content(role="user", parts=[types.Part.from_text(text=question)]))

        response = self._client().models.generate_content(
            model="gemini-flash-latest",
            contents=contents,
            config=types.GenerateContentConfig(system_instruction=MEDICAL_SYSTEM_PROMPT),
        )
        answer = clean_response(response.text)
        if not answer:
            raise RuntimeError("MediBot returned an empty response.")
        return answer


gemini_service = GeminiService()
