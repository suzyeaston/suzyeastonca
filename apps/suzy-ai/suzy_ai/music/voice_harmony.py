"""Night Sketch related live voicings. All notes belong to A major/F-sharp minor.

Never rewrite the original song deck or recorded MIDI/PCM loops.
"""

VOICE_PALETTES = [
    {
        "id": "sketch",
        "name": "Home",
        "description": "Floating minor opening",
        "names": [
            "F♯m7",
            "Dmaj7",
            "Amaj7",
            "Esus4"
        ],
        "notes": [
            [
                54,
                57,
                61,
                64
            ],
            [
                50,
                54,
                57,
                61
            ],
            [
                57,
                61,
                64,
                68
            ],
            [
                52,
                57,
                59,
                64
            ]
        ]
    },
    {
        "id": "sketch-glass",
        "name": "Glass",
        "description": "Intimate verse · suspended colour",
        "names": [
            "F♯m9(no5)",
            "Bm7/F♯",
            "Dmaj7",
            "Aadd9"
        ],
        "notes": [
            [
                54,
                57,
                64,
                68
            ],
            [
                54,
                57,
                59,
                62
            ],
            [
                50,
                54,
                57,
                61
            ],
            [
                57,
                59,
                61,
                64
            ]
        ]
    },
    {
        "id": "sketch-lift",
        "name": "Lift",
        "description": "Open chorus · brighter motion",
        "names": [
            "Dmaj7",
            "Eadd9",
            "F♯m7",
            "Amaj7"
        ],
        "notes": [
            [
                50,
                54,
                57,
                61
            ],
            [
                52,
                56,
                59,
                66
            ],
            [
                54,
                57,
                61,
                64
            ],
            [
                57,
                61,
                64,
                68
            ]
        ]
    },
    {
        "id": "sketch-eclipse",
        "name": "Eclipse",
        "description": "Shadow bridge · inward turn",
        "names": [
            "Bm7/F♯",
            "F♯m7",
            "C♯m7/E",
            "Dmaj7"
        ],
        "notes": [
            [
                54,
                57,
                59,
                62
            ],
            [
                54,
                57,
                61,
                64
            ],
            [
                52,
                56,
                59,
                61
            ],
            [
                50,
                54,
                57,
                61
            ]
        ]
    },
    {
        "id": "sketch-afterglow",
        "name": "Afterglow",
        "description": "Breathy return · suspended ending",
        "names": [
            "Amaj7",
            "E/G♯",
            "Dmaj7",
            "Esus4"
        ],
        "notes": [
            [
                57,
                61,
                64,
                68
            ],
            [
                56,
                59,
                64,
                68
            ],
            [
                50,
                54,
                57,
                61
            ],
            [
                52,
                57,
                59,
                64
            ]
        ]
    }
]

VOICE_HARMONIES = tuple(bank["id"] for bank in VOICE_PALETTES)
