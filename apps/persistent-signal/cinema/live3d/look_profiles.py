"""Validate local look presets for a single, stable anatomical actor.

These controls are material/wardrobe/grooming directions, not a facial scan.
The caller selects an explicit dated look; missing months are never silently
filled using another month's appearance. No reference images are loaded here.
"""
from pathlib import Path
import json, math

MONTHS = tuple(f"{i:02d}" for i in range(1,13))
DEFAULT = {
    "hair_base": [0.37,0.23,0.10],
    "hair_tip": [0.54,0.36,0.16],
    "hair_length": 0.27,
    "hair_wave": 0.015,
    "fringe": "side",
    "glasses": "none",
    "jacket": [0.045,0.085,0.054],
    "trousers": [0.035,0.057,0.085],
    "backpack": True,
}
COLORS = ("hair_base", "hair_tip", "jacket", "trousers")
NUMBERS = {"hair_length": (0.12,0.38), "hair_wave": (0.0,0.04)}
ENUMS = {"fringe": ("side","straight","none"), "glasses": ("none","clear","dark")}

def number(value, lo, hi):
    return type(value) in (float,int) and math.isfinite(value) and lo <= value <= hi

def validate_look(overrides):
    if not isinstance(overrides,dict):
        raise ValueError("look must be an object")
    if set(overrides) - set(DEFAULT):
        raise ValueError("unknown look fields: " + ", ".join(sorted(set(overrides)-set(DEFAULT))))
    result = {**DEFAULT, **overrides}
    for name in COLORS:
        c = result[name]
        if not isinstance(c,list) or len(c)!=3 or not all(number(v,0,1) for v in c):
            raise ValueError(f"{name} must be three finite linear RGB values in [0,1]")
    for name, (lo, hi) in NUMBERS.items():
        if not number(result[name],lo,hi):
            raise ValueError(f"{name} must be in [{lo},{hi}]")
    for name, options in ENUMS.items():
        if result[name] not in options:
            raise ValueError(f"{name} must be one of {options}")
    if type(result["backpack"]) is not bool:
        raise ValueError("backpack must be a boolean")
    return result

def load_look(path, month=None):
    plan=json.loads(Path(path).read_text())
    if not isinstance(plan,dict) or set(plan)-{"base","months"}:
        raise ValueError("expected base and months object")
    base=validate_look(plan.get("base",{}))
    months=plan.get("months",{})
    if not isinstance(months,dict) or set(months)-set(MONTHS):
        raise ValueError("months must be keyed by 01 through 12")
    for override in months.values():
        if not isinstance(override,dict):
            raise ValueError("month override must be an object")
        validate_look({**base,**override})
    if month is None:
        return base
    if month not in MONTHS or month not in months:
        raise ValueError(f"no explicitly authored look for month {month}")
    return validate_look({**base,**months[month]})
