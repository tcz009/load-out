import {PUBLIC_BASE_URL} from '../assets/public-base';
// Original art: four touring lights, eight cargo carriers and two inspect-only states.
export const TOURING_LIGHTS = [
  {
    "id": "v3-light-hybrid-pro",
    "name": "Hybrid beam/profile moving head",
    "dims": [
      0.4159,
      0.4881,
      0.4027
    ],
    "notes": "Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.",
    "weightKg": 22
  },
  {
    "id": "v3-light-pixelwash-19",
    "name": "19-lens moving wash",
    "dims": [
      0.4098,
      0.4225,
      0.3015
    ],
    "notes": "Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.",
    "weightKg": 13.3
  },
  {
    "id": "v3-light-outdoor-longthrow",
    "name": "Heavy outdoor long-throw profile",
    "dims": [
      0.5016,
      0.6484,
      0.5452
    ],
    "notes": "Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.",
    "weightKg": 42.5
  },
  {
    "id": "v3-light-pixelbatten-18",
    "name": "18-pixel tilting LED batten",
    "dims": [
      1.007,
      0.2647,
      0.1871
    ],
    "notes": "Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.",
    "weightKg": 18.1
  }
] as const;
export const TOURING_CARRIERS = [
  {
    "id": "v3-protective-case-small",
    "name": "Compact protective hard case",
    "dims": [
      0.271,
      0.123,
      0.248
    ],
    "notes": "Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.",
    "grid": [
      1,
      1,
      1
    ],
    "weightKg": 3,
    "contents": [
      {
        "componentId": "wireless-bodypack-tx",
        "count": 2
      },
      {
        "componentId": "wireless-lavalier",
        "count": 2
      }
    ]
  },
  {
    "id": "v3-protective-case-roller",
    "name": "Protective carry-on roller case",
    "dims": [
      0.558,
      0.228,
      0.355
    ],
    "notes": "Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.",
    "grid": [
      2,
      1,
      1
    ],
    "weightKg": 9,
    "contents": [
      {
        "componentId": "wireless-handheld-mic",
        "count": 2
      },
      {
        "componentId": "wireless-iem-pack",
        "count": 2
      },
      {
        "componentId": "wireless-iem-earphones",
        "count": 2
      }
    ]
  },
  {
    "id": "v3-protective-case-large",
    "name": "Large protective touring roller case",
    "dims": [
      0.828,
      0.28,
      0.467
    ],
    "notes": "Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.",
    "grid": [
      2,
      1,
      1
    ],
    "weightKg": 20,
    "contents": [
      {
        "componentId": "comms-handheld-radio",
        "count": 6
      },
      {
        "componentId": "comms-sixway-charger",
        "count": 1
      }
    ]
  },
  {
    "id": "v3-engineer-mobile-case",
    "name": "Engineer mobile five-drawer flightcase",
    "dims": [
      0.528,
      0.74,
      0.6
    ],
    "notes": "Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.",
    "grid": [
      2,
      2,
      2
    ],
    "weightKg": 55,
    "contents": [
      {
        "componentId": "truss-hammer",
        "count": 1
      },
      {
        "componentId": "truss-spigot-pin",
        "count": 12
      },
      {
        "componentId": "safety-clip",
        "count": 12
      },
      {
        "componentId": "signal-dmx-lead",
        "count": 2
      }
    ]
  },
  {
    "id": "v3-light-hybrid-twin-case",
    "name": "Hybrid fixture twin flightcase",
    "dims": [
      1.074,
      0.793,
      0.632
    ],
    "notes": "Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.",
    "grid": [
      3,
      2,
      2
    ],
    "weightKg": 72,
    "contents": [
      {
        "componentId": "v3-light-hybrid-pro",
        "count": 2
      }
    ]
  },
  {
    "id": "v3-light-wash-quad-case",
    "name": "Four pixel-wash fixture flightcase",
    "dims": [
      1.054,
      0.633,
      0.932
    ],
    "notes": "Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.",
    "grid": [
      3,
      2,
      2
    ],
    "weightKg": 83,
    "contents": [
      {
        "componentId": "v3-light-pixelwash-19",
        "count": 4
      }
    ]
  },
  {
    "id": "v3-light-outdoor-single-case",
    "name": "Heavy profile single flightcase",
    "dims": [
      0.714,
      0.993,
      0.612
    ],
    "notes": "Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.",
    "grid": [
      2,
      2,
      2
    ],
    "weightKg": 71,
    "contents": [
      {
        "componentId": "v3-light-outdoor-longthrow",
        "count": 1
      }
    ]
  },
  {
    "id": "v3-light-batten-triple-case",
    "name": "Triple LED batten flightcase",
    "dims": [
      1.254,
      0.703,
      0.632
    ],
    "notes": "Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.",
    "grid": [
      3,
      2,
      2
    ],
    "weightKg": 81,
    "contents": [
      {
        "componentId": "v3-light-pixelbatten-18",
        "count": 3
      }
    ]
  }
] as const;
export const TOURING_REFERENCES = [
  {
    "id": "v3-engineer-mobile-case-open",
    "name": "Engineer case open with table (state reference)",
    "dims": [
      1.102,
      0.742,
      0.7295
    ],
    "notes": "Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.",
    "stockParent": "v3-engineer-mobile-case"
  },
  {
    "id": "v3-light-hybrid-twin-case-open",
    "name": "Twin flightcase open with actual fixtures",
    "dims": [
      1.074,
      1.2282,
      0.8645
    ],
    "notes": "Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.",
    "stockParent": "v3-light-hybrid-twin-case"
  }
] as const;
export const TOURING_MODEL_URLS = {
 'v3-protective-case-small':PUBLIC_BASE_URL+'assets/festival-kit/models/v3-protective-case-small.glb',
 'v3-protective-case-roller':PUBLIC_BASE_URL+'assets/festival-kit/models/v3-protective-case-roller.glb',
 'v3-protective-case-large':PUBLIC_BASE_URL+'assets/festival-kit/models/v3-protective-case-large.glb',
 'v3-engineer-mobile-case':PUBLIC_BASE_URL+'assets/festival-kit/models/v3-engineer-mobile-case.glb',
 'v3-engineer-mobile-case-open':PUBLIC_BASE_URL+'assets/festival-kit/models/v3-engineer-mobile-case-open.glb',
 'v3-light-hybrid-pro':PUBLIC_BASE_URL+'assets/festival-kit/models/v3-light-hybrid-pro.glb',
 'v3-light-pixelwash-19':PUBLIC_BASE_URL+'assets/festival-kit/models/v3-light-pixelwash-19.glb',
 'v3-light-outdoor-longthrow':PUBLIC_BASE_URL+'assets/festival-kit/models/v3-light-outdoor-longthrow.glb',
 'v3-light-pixelbatten-18':PUBLIC_BASE_URL+'assets/festival-kit/models/v3-light-pixelbatten-18.glb',
 'v3-light-hybrid-twin-case':PUBLIC_BASE_URL+'assets/festival-kit/models/v3-light-hybrid-twin-case.glb',
 'v3-light-wash-quad-case':PUBLIC_BASE_URL+'assets/festival-kit/models/v3-light-wash-quad-case.glb',
 'v3-light-outdoor-single-case':PUBLIC_BASE_URL+'assets/festival-kit/models/v3-light-outdoor-single-case.glb',
 'v3-light-batten-triple-case':PUBLIC_BASE_URL+'assets/festival-kit/models/v3-light-batten-triple-case.glb',
 'v3-light-hybrid-twin-case-open':PUBLIC_BASE_URL+'assets/festival-kit/models/v3-light-hybrid-twin-case-open.glb',
} as const;
export const TOURING_THUMBNAILS:Record<string,string>=Object.fromEntries([...TOURING_LIGHTS,...TOURING_CARRIERS,...TOURING_REFERENCES].map(a=>[a.id,PUBLIC_BASE_URL+"assets/festival-kit/images/"+a.id+".png"]));
