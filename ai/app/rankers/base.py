from app.schemas import MAX_TEXT_CHARS, Profile, SkipCode


def profile_query(profile: Profile) -> str:
    # Mục tiêu đứng đầu; ranker có trọng số (Phần 4) sẽ nhân trọng số theo vị trí này
    parts = [profile.target.field, profile.current.field, profile.experience, profile.bio]
    return " ".join(part for part in parts if part)


def skip_code(text: str) -> SkipCode | None:
    if not text.strip():
        return "NO_TEXT"
    if len(text) > MAX_TEXT_CHARS:
        return "TOO_LONG"
    return None
