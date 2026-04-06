import os
import subprocess
import language_tool_python
import speech_recognition as sr

_recognizer = sr.Recognizer()


def _convert_to_wav(input_path: str) -> str:
    """Convert any audio to WAV 16kHz mono using ffmpeg or pydub."""
    output_path = input_path + ".wav"

    # Try ffmpeg first
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-i", input_path, "-ar", "16000", "-ac", "1", output_path],
            capture_output=True, check=True,
        )
        return output_path
    except (subprocess.CalledProcessError, FileNotFoundError):
        pass

    # Fallback: pydub
    try:
        from pydub import AudioSegment
        audio = AudioSegment.from_file(input_path)
        audio = audio.set_frame_rate(16000).set_channels(1)
        audio.export(output_path, format="wav")
        return output_path
    except Exception:
        pass

    # Last resort: use original file as-is
    return input_path


def transcribe_and_analyze(audio_path: str) -> dict:
    wav_path = _convert_to_wav(audio_path)

    try:
        with sr.AudioFile(wav_path) as source:
            audio_data = _recognizer.record(source)

        # Uses Google's free STT (requires internet)
        spoken_text = _recognizer.recognize_google(audio_data).strip()

    except sr.UnknownValueError:
        return {"error": "Could not understand the audio. Please speak clearly and try again."}
    except sr.RequestError as e:
        return {"error": f"Speech recognition service error: {str(e)}. Check your internet connection."}
    except Exception as e:
        return {"error": f"Transcription failed: {str(e)}"}
    finally:
        if wav_path != audio_path:
            try:
                os.remove(wav_path)
            except Exception:
                pass

    if not spoken_text:
        return {"error": "No speech detected. Please try again."}

    # Grammar check on transcribed text
    try:
        tool = language_tool_python.LanguageTool("en-US")
        matches = tool.check(spoken_text)
        corrected = language_tool_python.utils.correct(spoken_text, matches)

        errors = []
        for m in matches:
            errors.append({
                "message":     m.message,
                "bad_text":    spoken_text[m.offset: m.offset + m.errorLength],
                "suggestions": m.replacements[:3],
            })

        score = max(0, 100 - len(errors) * 15)

    except Exception:
        return {
            "spoken":    spoken_text,
            "corrected": spoken_text,
            "errors":    [],
            "score":     100,
            "feedback":  "Grammar check unavailable.",
        }

    return {
        "spoken":    spoken_text,
        "corrected": corrected,
        "errors":    errors,
        "score":     score,
        "feedback":  _feedback(score),
    }


def _feedback(score: int) -> str:
    if score == 100:
        return "Excellent! Your sentence is grammatically perfect. Keep it up!"
    elif score >= 70:
        return "Good job! Just a few minor issues — review the corrections above."
    elif score >= 40:
        return "Decent attempt! Focus on the highlighted corrections and try again."
    else:
        return "Keep practising! Try one grammar rule at a time."
