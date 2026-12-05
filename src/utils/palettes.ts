export interface PalettePreset {
  id: string;
  name: string;
  swatches: [string, string, string, string, string];
  light: {
    bgApp: string;
    bgCard: string;
    bgSubtle: string;
    bgPill: string;
    textMain: string;
    textMuted: string;
    borderSoft: string;
    accent: string;
    accentSoft: string;
    teal: string;
    tealSoft: string;
    orchid: string;
    orchidSoft: string;
    bgGradient: string;
  };
  dark: {
    bgApp: string;
    bgCard: string;
    bgSubtle: string;
    bgPill: string;
    textMain: string;
    textMuted: string;
    borderSoft: string;
    accent: string;
    accentSoft: string;
    teal: string;
    tealSoft: string;
    orchid: string;
    orchidSoft: string;
    bgGradient: string;
  };
}

export interface CustomPaletteConfig {
  baseHex: string;
  primary?: string;
  secondary?: string;
  bgTint?: string;
  cardTint?: string;
}

export const PALETTE_PRESETS: PalettePreset[] = [
  {
    id: 'twilight',
    name: 'Twilight Pastel',
    swatches: ['#5B5799', '#8A85D6', '#49A6AC', '#C97BAB', '#F7F5FB'],
    light: {
      bgApp: '#f7f5fb',
      bgCard: 'rgba(255, 255, 255, 0.86)',
      bgSubtle: 'rgba(238, 234, 247, 0.74)',
      bgPill: 'rgba(255, 255, 255, 0.85)',
      textMain: '#27253a',
      textMuted: '#6c6882',
      borderSoft: 'rgba(213, 206, 232, 0.8)',
      accent: '#6863b5',
      accentSoft: '#eceaf9',
      teal: '#49a6ac',
      tealSoft: 'rgba(73, 166, 172, 0.14)',
      orchid: '#c97bab',
      orchidSoft: 'rgba(201, 123, 171, 0.15)',
      bgGradient:
        'radial-gradient(at 4% 2%, rgba(217, 158, 194, 0.26) 0px, transparent 46%), radial-gradient(at 96% 4%, rgba(132, 212, 216, 0.24) 0px, transparent 46%), radial-gradient(at 88% 96%, rgba(162, 214, 156, 0.22) 0px, transparent 48%)',
    },
    dark: {
      bgApp: '#141424',
      bgCard: 'rgba(29, 30, 50, 0.88)',
      bgSubtle: 'rgba(40, 42, 70, 0.78)',
      bgPill: 'rgba(26, 27, 45, 0.9)',
      textMain: '#f0eef9',
      textMuted: '#a4a0bd',
      borderSoft: 'rgba(63, 66, 102, 0.75)',
      accent: '#8a85d6',
      accentSoft: '#2a284e',
      teal: '#5ec1c7',
      tealSoft: 'rgba(94, 193, 199, 0.16)',
      orchid: '#d890bc',
      orchidSoft: 'rgba(216, 144, 188, 0.17)',
      bgGradient:
        'radial-gradient(at 8% 4%, rgba(138, 133, 214, 0.18) 0px, transparent 45%), radial-gradient(at 92% 8%, rgba(94, 193, 199, 0.15) 0px, transparent 45%)',
    },
  },
  {
    id: 'calming-blues',
    name: 'Calming Blues',
    swatches: ['#233C67', '#4470AD', '#6888BE', '#99AFD7', '#CCDBEE'],
    light: {
      bgApp: '#eef3fa',
      bgCard: 'rgba(255, 255, 255, 0.88)',
      bgSubtle: 'rgba(204, 219, 238, 0.48)',
      bgPill: 'rgba(247, 250, 255, 0.88)',
      textMain: '#1d2d4a',
      textMuted: '#4e658a',
      borderSoft: 'rgba(153, 175, 215, 0.55)',
      accent: '#4470AD',
      accentSoft: 'rgba(153, 175, 215, 0.28)',
      teal: '#6888BE',
      tealSoft: 'rgba(104, 136, 190, 0.16)',
      orchid: '#233C67',
      orchidSoft: 'rgba(35, 60, 103, 0.12)',
      bgGradient:
        'radial-gradient(at 6% 4%, rgba(153, 175, 215, 0.36) 0px, transparent 50%), radial-gradient(at 94% 6%, rgba(204, 219, 238, 0.55) 0px, transparent 52%), radial-gradient(at 50% 96%, rgba(104, 136, 190, 0.18) 0px, transparent 50%)',
    },
    dark: {
      bgApp: '#121d33',
      bgCard: 'rgba(25, 42, 74, 0.88)',
      bgSubtle: 'rgba(35, 60, 103, 0.68)',
      bgPill: 'rgba(20, 34, 60, 0.9)',
      textMain: '#e8f0fc',
      textMuted: '#9db4d8',
      borderSoft: 'rgba(104, 136, 190, 0.35)',
      accent: '#6888BE',
      accentSoft: 'rgba(68, 112, 173, 0.3)',
      teal: '#99AFD7',
      tealSoft: 'rgba(153, 175, 215, 0.18)',
      orchid: '#7fa4dc',
      orchidSoft: 'rgba(127, 164, 220, 0.16)',
      bgGradient:
        'radial-gradient(at 10% 5%, rgba(68, 112, 173, 0.26) 0px, transparent 48%), radial-gradient(at 90% 90%, rgba(35, 60, 103, 0.45) 0px, transparent 52%)',
    },
  },
  {
    id: 'blue-grey',
    name: 'Shades of Blue + Grey',
    swatches: ['#1F2631', '#2B3542', '#526E8F', '#7991AB', '#E2E0DD'],
    light: {
      bgApp: '#ecebe9',
      bgCard: 'rgba(255, 255, 255, 0.88)',
      bgSubtle: 'rgba(226, 224, 221, 0.72)',
      bgPill: 'rgba(247, 246, 244, 0.9)',
      textMain: '#1F2631',
      textMuted: '#586778',
      borderSoft: 'rgba(208, 205, 201, 0.95)',
      accent: '#526E8F',
      accentSoft: 'rgba(121, 145, 171, 0.22)',
      teal: '#7991AB',
      tealSoft: 'rgba(121, 145, 171, 0.16)',
      orchid: '#2B3542',
      orchidSoft: 'rgba(43, 53, 66, 0.12)',
      bgGradient:
        'radial-gradient(at 5% 4%, rgba(121, 145, 171, 0.22) 0px, transparent 48%), radial-gradient(at 95% 5%, rgba(208, 205, 201, 0.52) 0px, transparent 50%), radial-gradient(at 80% 96%, rgba(82, 110, 143, 0.14) 0px, transparent 48%)',
    },
    dark: {
      bgApp: '#171c24',
      bgCard: 'rgba(31, 38, 49, 0.92)',
      bgSubtle: 'rgba(43, 53, 66, 0.84)',
      bgPill: 'rgba(25, 31, 41, 0.92)',
      textMain: '#e8eaee',
      textMuted: '#a2aebc',
      borderSoft: 'rgba(121, 145, 171, 0.28)',
      accent: '#7991AB',
      accentSoft: 'rgba(82, 110, 143, 0.34)',
      teal: '#8da6c2',
      tealSoft: 'rgba(141, 166, 194, 0.16)',
      orchid: '#b0b8c2',
      orchidSoft: 'rgba(176, 184, 194, 0.14)',
      bgGradient:
        'radial-gradient(at 8% 4%, rgba(82, 110, 143, 0.22) 0px, transparent 48%), radial-gradient(at 92% 90%, rgba(43, 53, 66, 0.5) 0px, transparent 52%)',
    },
  },
  {
    id: 'botanical-sage',
    name: 'Botanical Sage',
    swatches: ['#2E4D42', '#4F7D6E', '#6BA38D', '#A4CBB9', '#EDF4F0'],
    light: {
      bgApp: '#eff5f1',
      bgCard: 'rgba(255, 255, 255, 0.88)',
      bgSubtle: 'rgba(227, 239, 233, 0.78)',
      bgPill: 'rgba(248, 252, 249, 0.88)',
      textMain: '#1f322b',
      textMuted: '#567066',
      borderSoft: 'rgba(164, 203, 185, 0.65)',
      accent: '#4F7D6E',
      accentSoft: 'rgba(107, 163, 141, 0.2)',
      teal: '#6BA38D',
      tealSoft: 'rgba(107, 163, 141, 0.15)',
      orchid: '#5D9C59',
      orchidSoft: 'rgba(93, 156, 89, 0.14)',
      bgGradient:
        'radial-gradient(at 5% 4%, rgba(164, 203, 185, 0.35) 0px, transparent 48%), radial-gradient(at 92% 94%, rgba(107, 163, 141, 0.22) 0px, transparent 50%)',
    },
    dark: {
      bgApp: '#111b17',
      bgCard: 'rgba(23, 36, 31, 0.9)',
      bgSubtle: 'rgba(34, 52, 45, 0.8)',
      bgPill: 'rgba(19, 30, 26, 0.92)',
      textMain: '#e6f0eb',
      textMuted: '#94afa4',
      borderSoft: 'rgba(107, 163, 141, 0.28)',
      accent: '#6BA38D',
      accentSoft: 'rgba(79, 125, 110, 0.3)',
      teal: '#86bda7',
      tealSoft: 'rgba(134, 189, 167, 0.16)',
      orchid: '#7bc476',
      orchidSoft: 'rgba(123, 196, 118, 0.15)',
      bgGradient:
        'radial-gradient(at 10% 4%, rgba(79, 125, 110, 0.22) 0px, transparent 48%), radial-gradient(at 90% 90%, rgba(46, 77, 66, 0.35) 0px, transparent 52%)',
    },
  },
  {
    id: 'dusty-orchid',
    name: 'Dusty Orchid & Rose',
    swatches: ['#4B2D47', '#8E5A88', '#B86B9A', '#DFB6CE', '#F8F1F5'],
    light: {
      bgApp: '#f9f2f6',
      bgCard: 'rgba(255, 255, 255, 0.88)',
      bgSubtle: 'rgba(244, 227, 237, 0.72)',
      bgPill: 'rgba(255, 250, 253, 0.88)',
      textMain: '#382235',
      textMuted: '#785a74',
      borderSoft: 'rgba(223, 182, 206, 0.72)',
      accent: '#8E5A88',
      accentSoft: 'rgba(184, 107, 154, 0.18)',
      teal: '#B86B9A',
      tealSoft: 'rgba(184, 107, 154, 0.15)',
      orchid: '#6F4E7C',
      orchidSoft: 'rgba(111, 78, 124, 0.14)',
      bgGradient:
        'radial-gradient(at 6% 4%, rgba(223, 182, 206, 0.38) 0px, transparent 48%), radial-gradient(at 94% 92%, rgba(184, 107, 154, 0.2) 0px, transparent 50%)',
    },
    dark: {
      bgApp: '#1a1219',
      bgCard: 'rgba(38, 25, 36, 0.9)',
      bgSubtle: 'rgba(54, 35, 51, 0.82)',
      bgPill: 'rgba(30, 20, 29, 0.92)',
      textMain: '#f5eaf3',
      textMuted: '#b89bb4',
      borderSoft: 'rgba(184, 107, 154, 0.3)',
      accent: '#C47FB0',
      accentSoft: 'rgba(142, 90, 136, 0.34)',
      teal: '#D699C2',
      tealSoft: 'rgba(214, 153, 194, 0.16)',
      orchid: '#a884ba',
      orchidSoft: 'rgba(168, 132, 186, 0.16)',
      bgGradient:
        'radial-gradient(at 8% 4%, rgba(142, 90, 136, 0.25) 0px, transparent 48%), radial-gradient(at 90% 90%, rgba(75, 45, 71, 0.45) 0px, transparent 52%)',
    },
  },
];

function makeCohesivePreset(
  id: string,
  name: string,
  swatches: [string, string, string, string, string]
): PalettePreset {
  const [deep, primary, mid, soft, mist] = swatches;
  return {
    id,
    name,
    swatches,
    light: {
      bgApp: mist,
      bgCard: 'rgba(255, 255, 255, 0.88)',
      bgSubtle: `${soft}3d`,
      bgPill: 'rgba(255, 255, 255, 0.88)',
      textMain: deep,
      textMuted: `${deep}b3`,
      borderSoft: `${soft}99`,
      accent: primary,
      accentSoft: `${primary}22`,
      teal: mid,
      tealSoft: `${mid}24`,
      orchid: deep,
      orchidSoft: `${deep}1a`,
      bgGradient: `radial-gradient(at 6% 4%, ${soft}66 0px, transparent 48%), radial-gradient(at 94% 92%, ${mid}2e 0px, transparent 52%)`,
    },
    dark: {
      bgApp: '#14171f',
      bgCard: `${deep}40`,
      bgSubtle: `${deep}66`,
      bgPill: 'rgba(20, 23, 31, 0.92)',
      textMain: mist,
      textMuted: soft,
      borderSoft: `${mid}44`,
      accent: mid,
      accentSoft: `${primary}44`,
      teal: soft,
      tealSoft: `${soft}26`,
      orchid: soft,
      orchidSoft: `${soft}22`,
      bgGradient: `radial-gradient(at 8% 4%, ${primary}33 0px, transparent 48%), radial-gradient(at 90% 90%, ${deep}55 0px, transparent 52%)`,
    },
  };
}

PALETTE_PRESETS.push(
  makeCohesivePreset('ice-sky-blue', 'Ice & Sky Blue', ['#1B436B', '#4A89C8', '#7DB3E6', '#B8D9F6', '#F0F7FD']),
  makeCohesivePreset('powder-mist-blue', 'Powder & Mist Blue', ['#263F59', '#5B82A6', '#88A9C7', '#BED3E6', '#F2F6FA']),
  makeCohesivePreset('cerulean-azure', 'Cerulean & Azure Mist', ['#124E78', '#2B7BB9', '#5AA3D6', '#A3CFE9', '#ECF6FC']),
  makeCohesivePreset('deep-sapphire', 'Deep Sapphire & Steel', ['#172A4D', '#2D4C84', '#5778B0', '#99B2DC', '#EDF2FA']),
  makeCohesivePreset('nordic-glacier', 'Nordic Glacier Blue', ['#20384A', '#3E6782', '#6C94AE', '#AAC5D6', '#F1F6F9']),
  makeCohesivePreset('indigo-denim', 'Indigo Denim & Cloud', ['#1E2B58', '#3E5296', '#6D80BF', '#ABB8E3', '#F1F3FA']),
  makeCohesivePreset('seafoam-mist', 'Seafoam & Mist Teal', ['#1E4D52', '#2F7B82', '#5CA7AD', '#9FD1D4', '#EAF5F5']),
  makeCohesivePreset('oceanic-navy', 'Oceanic Teal + Navy', ['#142D4C', '#235375', '#388087', '#6FB3B8', '#E8F4F5']),
  makeCohesivePreset('periwinkle-lilac', 'Periwinkle & Soft Lilac', ['#383B6B', '#5F65A8', '#8F95D3', '#C7CAF0', '#F3F4FC']),
  makeCohesivePreset('matcha-cream', 'Matcha & Olive Cream', ['#364628', '#607744', '#8CA36B', '#C3D2A8', '#F4F6EE']),
  makeCohesivePreset('warm-terracotta', 'Warm Sand & Terracotta', ['#5C3B2E', '#9D5D48', '#C9846B', '#E5BCA8', '#F8F2EE']),
  makeCohesivePreset('sunset-coral', 'Sunset Peach & Coral', ['#5E3339', '#B05B5E', '#DC8A83', '#F2C4BC', '#FCF3F1']),
  makeCohesivePreset('warm-taupe', 'Warm Taupe & Espresso', ['#3A322D', '#6E6057', '#9C8D82', '#CFC6BE', '#F5F2EF'])
);

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToHex(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(100, s)) / 100;
  const ll = Math.max(0, Math.min(100, l)) / 100;
  const a = ss * Math.min(ll, 1 - ll);
  const f = (n: number) => {
    const k = (n + hh / 30) % 12;
    const color = ll - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function generateSimilarSwatches(baseHex: string): [string, string, string, string, string] {
  const { h, s } = hexToHsl(baseHex || '#4470AD');
  const sat = Math.max(18, Math.min(72, s));
  return [
    hslToHex(h, Math.min(75, sat + 5), 24), // Deep shade
    hslToHex(h, sat, 45),                    // Primary
    hslToHex((h + 10) % 360, Math.max(15, sat - 6), 60), // Mid companion
    hslToHex(h, Math.max(12, sat - 12), 78), // Soft pastel
    hslToHex(h, Math.max(8, sat - 20), 93),  // Mist / background
  ];
}

export function buildCustomPreset(cfg: CustomPaletteConfig): PalettePreset {
  const base = cfg.primary || cfg.baseHex || '#4470AD';
  const { h, s } = hexToHsl(base);
  const sat = Math.max(16, Math.min(72, s));
  const swatches = generateSimilarSwatches(base);
  const secondary = cfg.secondary || swatches[2];

  const lightBg = cfg.bgTint || hslToHex(h, Math.max(10, Math.min(35, sat - 18)), 95);
  const lightSubtle = hslToHex(h, Math.max(10, Math.min(35, sat - 14)), 90);
  const lightBorder = hslToHex(h, Math.max(10, Math.min(38, sat - 12)), 82);
  const lightText = hslToHex(h, Math.min(48, sat), 18);
  const lightMuted = hslToHex(h, Math.min(30, sat), 42);

  const darkBg = hslToHex(h, Math.min(42, sat), 11);
  const darkCard = cfg.cardTint || `rgba(${parseInt(hslToHex(h, sat, 18).slice(1, 3), 16)}, ${parseInt(hslToHex(h, sat, 18).slice(3, 5), 16)}, ${parseInt(hslToHex(h, sat, 18).slice(5, 7), 16)}, 0.9)`;
  const darkSubtle = hslToHex(h, Math.min(38, sat), 22);
  const darkAccent = hslToHex(h, Math.min(68, sat + 4), 66);

  return {
    id: 'custom',
    name: 'Custom Similar Palette',
    swatches,
    light: {
      bgApp: lightBg,
      bgCard: cfg.cardTint || 'rgba(255, 255, 255, 0.88)',
      bgSubtle: lightSubtle,
      bgPill: 'rgba(255, 255, 255, 0.88)',
      textMain: lightText,
      textMuted: lightMuted,
      borderSoft: lightBorder,
      accent: base,
      accentSoft: `${base}24`,
      teal: secondary,
      tealSoft: `${secondary}22`,
      orchid: swatches[0],
      orchidSoft: `${swatches[0]}1c`,
      bgGradient: `radial-gradient(at 6% 4%, ${swatches[3]}66 0px, transparent 50%), radial-gradient(at 92% 94%, ${swatches[2]}33 0px, transparent 52%)`,
    },
    dark: {
      bgApp: darkBg,
      bgCard: darkCard,
      bgSubtle: darkSubtle,
      bgPill: `${darkBg}e8`,
      textMain: '#eef1f7',
      textMuted: hslToHex(h, Math.min(25, sat), 72),
      borderSoft: `${swatches[2]}44`,
      accent: darkAccent,
      accentSoft: `${base}44`,
      teal: swatches[3],
      tealSoft: `${swatches[3]}26`,
      orchid: swatches[2],
      orchidSoft: `${swatches[2]}26`,
      bgGradient: `radial-gradient(at 8% 4%, ${base}33 0px, transparent 48%), radial-gradient(at 90% 90%, ${swatches[0]}55 0px, transparent 52%)`,
    },
  };
}

export function applyPaletteToDocument(
  theme: 'light' | 'dark',
  paletteId: string,
  customCfg?: CustomPaletteConfig | null,
  accentOverride?: string
) {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');

  let preset = PALETTE_PRESETS.find((p) => p.id === paletteId);
  if (paletteId === 'custom' && customCfg?.baseHex) {
    preset = buildCustomPreset(customCfg);
  } else if (!preset) {
    preset = PALETTE_PRESETS[0];
  }

  const vars = theme === 'dark' ? preset.dark : preset.light;
  const accent = accentOverride && paletteId !== 'custom' ? accentOverride : vars.accent;

  root.style.setProperty('--bg-app', vars.bgApp);
  root.style.setProperty('--bg-card', vars.bgCard);
  root.style.setProperty('--bg-subtle', vars.bgSubtle);
  root.style.setProperty('--bg-pill', vars.bgPill);
  root.style.setProperty('--text-main', vars.textMain);
  root.style.setProperty('--text-muted', vars.textMuted);
  root.style.setProperty('--border-soft', vars.borderSoft);
  root.style.setProperty('--accent', accent);
  root.style.setProperty('--accent-soft', accentOverride && paletteId !== 'custom' ? `${accentOverride}24` : vars.accentSoft);
  root.style.setProperty('--teal', vars.teal);
  root.style.setProperty('--teal-soft', vars.tealSoft);
  root.style.setProperty('--orchid', vars.orchid);
  root.style.setProperty('--orchid-soft', vars.orchidSoft);
  document.body.style.backgroundImage = vars.bgGradient;
}
