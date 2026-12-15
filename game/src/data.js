// data.js — the six mirrored scenes and every planted difference.
// One job: static definitions. No state, no drawing, no input.
//
// Each scene is painted twice by render.js: once as the original (left)
// and once with every difference applied (right). A difference is a point
// in panel-local coordinates (the panel is 560x470) plus a label the game
// can announce. The painter asks `alt(id)` to decide which version of an
// object to draw, so the definition here and the paint there must agree
// on ids and roughly on position — the click tolerance is generous
// (MARK_RADIUS) but the changed object really is at the listed point.

export const W = 1280;
export const H = 720;
export const PANEL_W = 560;
export const PANEL_H = 470;
export const PANEL_Y = 106;
export const PANEL_LX = 18;
export const PANEL_RX = 702;
export const MARK_RADIUS = 30; // click tolerance, panel pixels

const d = (id, x, y, label) => ({ id, x, y, label });

export const SETS = [
  {
    id: 'market',
    name: 'Dawn Market',
    place: 'the mirrored market at first light',
    sky: ['#ffd9a0', '#ff9e7d'],
    accent: '#e4572e',
    difficulty: 'Gentle',
    time: 160,
    diffs: [
      d('lantern-colour', 118, 128, 'the hanging lantern changed colour'),
      d('awning-stripe', 314, 290, 'an awning stripe changed colour'),
      d('bunting-flag', 415, 96, 'a bunting flag changed colour'),
      d('lit-window', 66, 217, 'a window went dark'),
      d('sign-word', 473, 217, 'the stall sign says something else'),
      d('apple-count', 180, 374, 'an apple is missing from the crate'),
      d('cat', 452, 352, 'the cat on the crates is gone'),
      d('price-tag', 286, 384, 'the cloth stall price tag was repriced'),
    ],
  },
  {
    id: 'harbor',
    name: 'Harbor Morning',
    place: 'fishing boats under a striped lighthouse',
    sky: ['#bfe6f5', '#7fc4de'],
    accent: '#1d6f8e',
    difficulty: 'Steady',
    time: 175,
    diffs: [
      d('lighthouse-band', 484, 158, 'a lighthouse band changed colour'),
      d('lighthouse-window', 484, 226, 'the lighthouse window went dark'),
      d('mast-flag', 196, 196, 'the mast flag changed colour'),
      d('sail-stripe', 196, 292, 'the sail stripe changed colour'),
      d('hull-number', 268, 362, 'the number on the hull changed'),
      d('gull', 326, 88, 'a gull is missing'),
      d('barrel-count', 124, 408, 'a barrel is missing'),
      d('buoy-colour', 398, 404, 'the buoy changed colour'),
      d('far-buoy', 521, 418, 'the far buoy changed colour'),
    ],
  },
  {
    id: 'greenhouse',
    name: 'The Greenhouse',
    place: 'glass, leaves and one very patient snail',
    sky: ['#dff3d8', '#a8dba8'],
    accent: '#2e7d4f',
    difficulty: 'Tricky',
    time: 190,
    diffs: [
      d('butterfly', 148, 138, 'the butterfly changed colour'),
      d('bee', 258, 158, 'the bee is gone'),
      d('hanging-pot', 404, 112, 'the hanging pot lost its stripe'),
      d('pane-tint', 498, 186, 'a glass pane changed tint'),
      d('big-leaf', 318, 272, 'a big leaf is missing'),
      d('snail', 206, 330, 'the snail is gone'),
      d('flower-colour', 92, 378, 'the potted flowers changed colour'),
      d('mushroom-count', 344, 428, 'a mushroom is missing'),
      d('watering-can', 470, 404, 'the watering can is gone'),
      d('dragonfly', 339, 168, 'the dragonfly changed colour'),
    ],
  },
  {
    id: 'station',
    name: 'Night Station',
    place: 'the last train under a station clock',
    sky: ['#2b2a55', '#171733'],
    accent: '#f2b544',
    difficulty: 'Sharp',
    time: 205,
    diffs: [
      d('moon', 502, 72, 'the moon turned around'),
      d('clock-hands', 282, 116, 'the station clock shows another hour'),
      d('platform-sign', 432, 176, 'the platform number changed'),
      d('poster', 118, 188, 'the poster changed colour'),
      d('lamp', 74, 262, 'a platform lamp went out'),
      d('train-window', 152, 325, 'a train window went dark'),
      d('train-stripe', 306, 348, 'the train stripe changed colour'),
      d('train-number', 216, 372, 'the number on the train changed'),
      d('pigeon', 352, 398, 'the pigeon is gone'),
      d('suitcase', 472, 414, 'the suitcase changed colour'),
      d('window-hat', 238, 240, 'the waiting silhouette is wearing a hat'),
    ],
  },
  {
    id: 'snow',
    name: 'Snow Village',
    place: 'lamplit houses and a well-dressed snowman',
    sky: ['#cfe4f7', '#8fb6dd'],
    accent: '#b83a48',
    difficulty: 'Keen',
    time: 220,
    diffs: [
      d('chimney-smoke', 362, 118, 'a puff of chimney smoke is missing'),
      d('tree-star', 264, 182, 'the star on the tree changed colour'),
      d('icicles', 194, 214, 'an icicle is missing'),
      d('ornament', 248, 246, 'a tree ornament changed colour'),
      d('snowman-hat', 452, 262, 'the snowman changed hats'),
      d('house-window', 122, 272, 'a house window went dark'),
      d('snowman-scarf', 452, 330, 'the snowman scarf changed colour'),
      d('wreath', 332, 346, 'the door wreath is gone'),
      d('sled', 158, 424, 'the sled is gone'),
      d('snowballs', 84, 434, 'a snowball is missing'),
      d('fence-picket', 536, 426, 'a fence picket is missing'),
      d('gift-colour', 320, 446, 'the gift by the path changed colour'),
    ],
  },
  {
    id: 'observatory',
    name: 'Clockwork Observatory',
    place: 'brass gears, star charts and a sleepy owl',
    sky: ['#241d4d', '#120e2e'],
    accent: '#d9a441',
    difficulty: 'Expert',
    time: 235,
    diffs: [
      d('planet-ring', 196, 92, 'the ringed planet changed colour'),
      d('dome-window', 282, 126, 'the dome window went dark'),
      d('star-chart', 472, 142, 'a star is missing from the chart'),
      d('big-gear', 118, 158, 'the big gear changed metal'),
      d('banner', 382, 196, 'the banner symbol changed'),
      d('telescope', 316, 276, 'the telescope tilted'),
      d('wall-clock', 502, 308, 'the wall clock shows another hour'),
      d('small-gear', 182, 336, 'the small gear is gone'),
      d('book-spine', 92, 392, 'a book spine changed colour'),
      d('candle', 432, 404, 'the candle went out'),
      d('owl-eyes', 252, 420, 'the owl opened its eyes'),
      d('astrolabe', 508, 420, 'the astrolabe ring changed colour'),
      d('comet', 72, 88, 'the comet is gone'),
    ],
  },
];

export const TOTAL_DIFFS = SETS.reduce((n, s) => n + s.diffs.length, 0);
