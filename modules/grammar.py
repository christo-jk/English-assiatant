import language_tool_python

# Load once at startup (downloads LanguageTool JAR on first run)
_tool = None


def _get_tool():
    global _tool
    if _tool is None:
        print("Loading LanguageTool (first run may take a moment)...")
        _tool = language_tool_python.LanguageTool("en-US")
    return _tool


def check_grammar(text: str) -> dict:
    tool = _get_tool()
    matches = tool.check(text)

    errors = []
    for match in matches:
        errors.append({
            "message":     match.message,
            "offset":      match.offset,
            "length":      match.error_length,
            "bad_text":    text[match.offset: match.offset + match.error_length],
            "suggestions": match.replacements[:3],   # top 3 suggestions
            "rule":        match.rule_id,
        })

    corrected = language_tool_python.utils.correct(text, matches)

    score = max(0, 100 - len(errors) * 15)

    return {
        "original":  text,
        "corrected": corrected,
        "errors":    errors,
        "score":     score,
        "error_count": len(errors),
    }
