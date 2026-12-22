# LED rigging inventory and crew shifts

Local review branch, not deployed. Original LOAD OUT game artwork in matching PNG and GLB form.

## New parts
- Ground stack: base rail, rear foot, ladder frame, diagonal brace, cabinet connector.
- Flown kit: single and double flying bars, shackle-style lifting connector, curved-wall connector.
- Motors: compact and large touring versions alongside the existing standard motor.
- Transport: ground-support stillage, flying hardware case and three individual motor cases. Contents use canonical Blueprint IDs, not duplicate assembled stock.

## Play
Home → Crew Workshop → LED Ground Stack / LED Flown Wall. The ground build fits ten individual support pieces, fits all eight cabinets starting at the bottom, turns to fit eight rear connectors, links all eight cabinets and powers up. The flown build fits two compact motors, two lift connectors and two flying bars, builds from the top, links and powers up. The existing LED Technician/fault test remains available. All models are real authored 3D assets; the support puzzle uses simplified game-only placement and is not a structural engineering or lifting guide. New hardware is catalogue-only in Blueprint Studio (no change to existing socket rules or career loads).

Visual reference: [ROE Visual hanging and stacking accessories](https://www.roevisual.com/en/products/accessories-hanging-and-stacking). Original stylised models, no manufacturer logos or rated capacities. No actual load calculations. Rebuild source: `src/led/led-rigging-art.ts`.
