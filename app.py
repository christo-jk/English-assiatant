import os
import tempfile
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv
from modules.grammar import check_grammar
from modules.chatbot import get_chat_response, reset_conversation
from modules.voice import transcribe_and_analyze

load_dotenv()

app = Flask(__name__)


# ──────────────────────────────────────────
# Serve Frontend
# ──────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html")


# ──────────────────────────────────────────
# Grammar Check API
# ──────────────────────────────────────────

@app.route("/api/grammar", methods=["POST"])
def grammar():
    data = request.get_json()
    text = data.get("text", "").strip()

    if not text:
        return jsonify({"error": "No text provided"}), 400

    result = check_grammar(text)
    return jsonify(result)


# ──────────────────────────────────────────
# Chatbot API
# ──────────────────────────────────────────

@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.get_json()
    message = data.get("message", "").strip()

    if not message:
        return jsonify({"error": "No message provided"}), 400

    result = get_chat_response(message)
    return jsonify(result)


@app.route("/api/chat/reset", methods=["POST"])
def chat_reset():
    reset_conversation()
    return jsonify({"status": "Conversation reset"})


# ──────────────────────────────────────────
# Voice Recognition API
# ──────────────────────────────────────────

@app.route("/api/voice", methods=["POST"])
def voice():
    if "audio" not in request.files:
        return jsonify({"error": "No audio file uploaded"}), 400

    audio_file = request.files["audio"]

    # Save temp file
    suffix = ".webm"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        audio_file.save(tmp.name)
        tmp_path = tmp.name

    result = transcribe_and_analyze(tmp_path)

    # Clean up temp file
    try:
        os.remove(tmp_path)
    except Exception:
        pass

    return jsonify(result)


# ──────────────────────────────────────────
# Run Server
# ──────────────────────────────────────────

if __name__ == "__main__":
    print("Starting AI English Learning Assistant...")
    print("Open your browser at: http://localhost:8080")
    app.run(host="0.0.0.0", port=8001, debug=True)
