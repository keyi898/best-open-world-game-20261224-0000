// world-data.js — the authored geography of Emberfall Vale: regions,
// landmarks, the road network, beacons and collectible placements.
// Coordinates are world units; (0,0) is the north-west corner.

export const REGIONS = [
  { id: 'frostwatch', name: 'Frostwatch Heights', x: 2680, y: 420, tint: '#e8eef2' },
  { id: 'pinewood', name: 'The Whispering Pinewood', x: 760, y: 760, tint: '#2f5d3a' },
  { id: 'meadow', name: 'Bramblewick Meadows', x: 900, y: 2350, tint: '#7fae4e' },
  { id: 'lake', name: 'Mirrorlake', x: 2050, y: 1650, tint: '#3d7ea6' },
  { id: 'saffron', name: 'Saffron Dunes', x: 2750, y: 2750, tint: '#dcb26a' },
  { id: 'ember', name: 'Ember Observatory Grounds', x: 1850, y: 620, tint: '#8a6a8f' },
];

export const LANDMARKS = [
  { id: 'bramblewick', name: 'Bramblewick Village', kind: 'village', x: 820, y: 2420, blurb: 'Your home. Lantern-keeper Wren waits by the well.' },
  { id: 'spire', name: 'The Lantern Spire', kind: 'spire', x: 1500, y: 2050, blurb: 'A needle of pale stone that hums when the wind turns.' },
  { id: 'chapel', name: 'Sunken Chapel', kind: 'chapel', x: 1980, y: 2380, blurb: 'Bells ring under Mirrorlake on still mornings.' },
  { id: 'observatory', name: 'Ember Observatory', kind: 'observatory', x: 1900, y: 640, blurb: 'Astronomers chart the ember rain from its copper dome.' },
  { id: 'frostwatch', name: 'Frostwatch Keep', kind: 'keep', x: 2920, y: 430, blurb: 'The last watch-fire before the white silence.' },
  { id: 'port', name: 'Port Saffron', kind: 'port', x: 2880, y: 2980, blurb: 'Spice, salt and sailcloth at the edge of the dunes.' },
  { id: 'pinegate', name: 'Pinegate Lodge', kind: 'lodge', x: 700, y: 900, blurb: 'Woodcutters leave soup on the step for travellers.' },
  { id: 'standing', name: 'The Nine Standing Stones', kind: 'stones', x: 1180, y: 1400, blurb: 'Older than the road. Older than the Vale’s name.' },
];

// Roads are polylines the terrain painter stamps and the map draws.
export const ROADS = [
  [[820, 2420], [1120, 2280], [1500, 2050], [1780, 1500], [1900, 640]],            // village -> spire -> observatory
  [[1500, 2050], [1980, 2380], [2400, 2700], [2880, 2980]],                        // spire -> chapel -> port
  [[1900, 640], [2380, 520], [2920, 430]],                                         // observatory -> frostwatch
  [[820, 2420], [760, 1750], [700, 900]],                                          // village -> pinegate
  [[700, 900], [1180, 1400], [1500, 2050]],                                        // pinegate -> stones -> spire
  [[1980, 2380], [2250, 1900], [2380, 520]],                                       // chapel -> east shore -> heights road
];

// The five beacons of the Lantern Road, lit in quest order.
export const BEACONS = [
  { id: 'beacon-spire', landmark: 'spire', x: 1560, y: 1990 },
  { id: 'beacon-chapel', landmark: 'chapel', x: 2040, y: 2320 },
  { id: 'beacon-observatory', landmark: 'observatory', x: 1965, y: 585 },
  { id: 'beacon-frostwatch', landmark: 'frostwatch', x: 2985, y: 375 },
  { id: 'beacon-port', landmark: 'port', x: 2945, y: 2925 },
];

export const START = { x: 820, y: 2500 };
export const CART_START = { x: 940, y: 2560, angle: -0.5 };

// Sky shards: optional discoveries scattered off the beaten road.
export const SHARDS = [
  [420, 3200], [1500, 3200], [3300, 1800], [3300, 700], [2600, 1200], [1100, 500],
  [350, 1500], [1180, 1330], [2050, 1500], [2300, 3300], [600, 2900], [1750, 2750],
  [3050, 2400], [1450, 950], [900, 1150], [2620, 2250], [340, 700], [2050, 320],
  [1250, 2650], [2980, 1500], [1650, 1700], [450, 2050], [3200, 3250], [1000, 3300],
].map(([x, y], i) => ({ id: 'shard-' + i, x, y }));

export function landmarkById(id) {
  return LANDMARKS.find((l) => l.id === id) || null;
}

export function nearestRegion(x, y) {
  let best = REGIONS[0], bestD = Infinity;
  for (const r of REGIONS) {
    const d = (r.x - x) ** 2 + (r.y - y) ** 2;
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}
