import type { SpriteArt } from './PixelSprite';

const INK = '#120c26';

export const PIP_BODY: SpriteArt = {
  palette: {
    k: INK,
    c: '#ff6b7a',
    C: '#ffb3a0',
    l: '#b6fff0',
    b: '#38d6c2',
    d: '#1f9c8e',
    v: '#0e1a2e',
    V: '#16294a',
    y: '#ffcf4a',
    w: '#ff9e6b',
  },
  rows: [
    '..........kk..kk........',
    '.........kCckkcck.......',
    '.........kccccck........',
    '.......kkkkkkkkkkk......',
    '.....kklllbbbbbbbkk.....',
    '....klllbbbbbbbbbbbk....',
    '...klbbbbbbbbbbbbbbbk...',
    '...klbVVVVVVVVVVVVVbdk..',
    '..klbVvvvvvvvvvvvvvVbdk.',
    '..klbVvvvvvvvvvvvvvVbdk.',
    '..klbVvvvvvvvvvvvvvVbdk.',
    '..klbVvvvvvvvvvvvvvVbdk.',
    '..klbVvvvvvvvvvvvvvVbdk.',
    '..kbbbVVVVVVVVVVVVVbbdk.',
    'kkkbbbbbbbbkyykbbbbbbdkkk',
    'kwwkbbbbbbbbkkbbbbbbdkwwk',
    '.kwwkbbbbbbbbbbbbbbddkwk.',
    '..kkkdbbbbbbbbbbbbdddkk..',
    '.....kddbbbbbbbbbdddk....',
    '......kkddddddddddkk.....',
    '........kkkkkkkkkk.......',
  ],
};

export const STAR: SpriteArt = {
  palette: { k: INK, y: '#ffcf4a', l: '#fff3b0', d: '#e8a317' },
  rows: [
    '....kk....',
    '...kyyk...',
    '...kyyk...',
    'kkkkylykkk',
    'kyyyllyyyk',
    '.kyyyyyyk.',
    '..kyyyyk..',
    '.kyydkyyk.',
    '.kydk.kdk.',
    '.kkk...kk.',
  ],
};

export const STAR_EMPTY: SpriteArt = {
  palette: { k: '#5b4a8f', y: '#2c1d5c' },
  rows: STAR.rows.map((row) => row.replace(/[ld]/g, 'y')),
};

export const BATTERY_FULL: SpriteArt = {
  palette: { k: INK, g: '#5edb8b', l: '#b8ffd2' },
  rows: [
    '..kkkk..',
    'kkkkkkkk',
    'klggggk.',
    'kggggggk',
    'kllllllk',
    'kggggggk',
    'kggggggk',
    'kllllllk',
    'kggggggk',
    'kggggggk',
    'kkkkkkkk',
  ].map((row) => row.replace('klggggk.', 'kggggggk')),
};

export const BATTERY_EMPTY: SpriteArt = {
  palette: { k: '#5b4a8f', g: '#1d1340' },
  rows: BATTERY_FULL.rows.map((row) => row.replace(/l/g, 'g')),
};

export const MAGNIFIER: SpriteArt = {
  palette: { k: INK, g: '#b6fff0', w: '#ffffff', h: '#ffcf4a' },
  rows: [
    '..kkkk....',
    '.kgwggk...',
    'kgwggggk..',
    'kgggggggk.',
    'kgggggggk.',
    '.kgggggk..',
    '..kkkkkhk.',
    '.......khk',
    '........kk',
  ],
};

export const LEO_FRAMES: SpriteArt[] = (() => {
  const palette = {
    k: INK,
    h: '#3b2416',
    s: '#f2b48c',
    S: '#d48a63',
    e: INK,
    j: '#4f7cff',
    J: '#3557c9',
    p: '#2a2f45',
    P: '#1c2033',
    w: '#ffffff',
    m: '#9be8ff',
  };
  const top = [
    '...kkkkk...',
    '..khhhhhk..',
    '.khhhhhhhk.',
    '.khssshhhk.',
    '.ksesessk..',
    '.kssssssk..',
    '..kSsssk...',
    '.kjjjjjjk..',
    'kjjJjjjjjk.',
    'kjkjjjjkjk.',
    'kskjjjjkmk.',
    'kkkjjjjkmk.',
    '..kJJJJkk..',
    '..kppppk...',
  ];
  const stride = ['..kpkkpk...', '.kpk..kpk..', '.kPk..kPk..', 'kwwk..kwwk.'];
  const stand = ['..kpkkpk...', '..kpkkpk...', '..kPkkPk...', '.kwwkkwwk..'];
  return [
    { palette, rows: [...top, ...stride] },
    { palette, rows: [...top, ...stand] },
  ];
})();

export const BADGE_ICON: SpriteArt = {
  palette: { k: INK, r: '#ff6b7a', R: '#c9455a', y: '#ffcf4a', l: '#fff3b0' },
  rows: [
    '..kkkkkk..',
    '.kyyllyyk.',
    'kyyllyyyyk',
    'kyllyyyyyk',
    'kyyyyyyyyk',
    '.kyyyyyyk.',
    '..kkkkkk..',
    '..krRRrk..',
    '.krrkkrrk.',
    '.kkk..kkk.',
  ],
};

export const FLAME: SpriteArt = {
  palette: { k: INK, o: '#ff9e3d', y: '#ffcf4a', r: '#ff6b7a' },
  rows: [
    '....k.....',
    '...kok....',
    '...koyk.k.',
    '..koyyokok',
    '.koyyyyook',
    'koyyyyyyok',
    'koyrryyyok',
    'kyrrrrryyk',
    '.kyrrrryk.',
    '..kkkkkk..',
  ],
};
