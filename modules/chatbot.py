import os
import requests

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
MODEL = "openai/gpt-4o"   # change to any OpenRouter supported model

SYSTEM_PROMPT = """You are a friendly and encouraging English learning assistant.
Your role is to:
- Help students improve their English grammar, vocabulary, and communication
- Gently correct grammar mistakes in their messages and explain why
- Answer questions about English language rules clearly
- Engage in natural conversation to build speaking confidence
- Adapt your language complexity based on the student's level
- Give vocabulary tips and example sentences when helpful
- Always be patient, positive, and supportive

When you notice a grammar mistake in the student's message:
1. First respond naturally to what they said
2. Then kindly point out the correction like: "Quick tip: instead of '...' you could say '...'"

Keep responses concise and encouraging."""

# Holds conversation history per session (in-memory, single user)
_conversation: list = []
_message_count: int = 0


def _detect_level() -> str:
    if _message_count < 10:
        return "beginner"
    elif _message_count < 30:
        return "intermediate"
    return "advanced"


def get_chat_response(user_message: str) -> dict:
    global _message_count

    _conversation.append({"role": "user", "content": user_message})
    _message_count += 1

    level = _detect_level()
    system = SYSTEM_PROMPT + f"\n\nCurrent student level: {level}."

    if not OPENROUTER_API_KEY:
        return {
            "reply": "OpenRouter API key not set. Please add OPENROUTER_API_KEY to your .env file.",
            "level": level,
            "message_count": _message_count,
        }

    try:
        response = requests.post(
            OPENROUTER_URL,
            headers={
                "Authorization": f"Bearer {OPENROUTER_API_KEY}",
                "Content-Type": "application/json",
                "HTTP-Referer": "http://localhost:8080",
                "X-Title": "AI English Learning Assistant",
            },
            json={
                "model": MODEL,
                "messages": [{"role": "system", "content": system}] + _conversation,
                "max_tokens": 600,
                "temperature": 0.7,
            },
            timeout=30,
        )
        response.raise_for_status()
        data = response.json()
        reply = data["choices"][0]["message"]["content"]

    except requests.exceptions.Timeout:
        reply = "Request timed out. Please try again."
    except requests.exceptions.RequestException as e:
        reply = f"API error: {str(e)}"

    _conversation.append({"role": "assistant", "content": reply})

    return {
        "reply": reply,
        "level": level,
        "message_count": _message_count,
    }


def reset_conversation():
    global _conversation, _message_count
    _conversation = []
    _message_count = 0
