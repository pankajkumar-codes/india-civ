"""Curated district notes, crops and industries (original wording), keyed by district id.
Sources are general references (state agriculture/industry departments, GI registry, tourism and district
gazetteers); see data/sources.json. Representative, not exhaustive."""
from districts_notes_a import RAW as A
from districts_notes_b import RAW as B
from districts_notes_c import RAW as C


def _split(s):
    return [x.strip() for x in s.split(",") if x.strip()]


NOTES = {}
for line in (A + B + C).strip().splitlines():
    if not line.strip():
        continue
    head, notes, crops, ind = (line.split("|") + ["", "", ""])[:4]
    st, slug = head.split(" ", 1)
    did = f"{st.lower()}-{slug.strip()}"
    assert did not in NOTES, did
    NOTES[did] = {"notes": [n.strip() for n in notes.split(";") if n.strip()], "crops": _split(crops), "ind": _split(ind)}
