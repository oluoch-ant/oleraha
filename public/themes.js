// Oleraha Poultry: colour themes. Each sets the tokens in index.html; names are in strings.js (T.themeNames).
// The first is the default. Dark ones also soften the alert colours.
export const THEMES = {
  shamba: { dark: false, "bg": "#f7f3ea", "paper": "#fdfaf3", "field": "#f1ece0", "ink": "#1a241d", "muted": "#75806f", "line": "#e2dccb", "line-soft": "#ece7d8", "g": "#1d5c3b", "g-deep": "#143f29", "g-soft": "#e4ede6", "on-g": "#f7f3ea", "gold": "#c9a24a" },
  savannah: { dark: false, "bg": "#f5ecdc", "paper": "#fbf5e9", "field": "#efe3cd", "ink": "#2b2016", "muted": "#857562", "line": "#e3d5bb", "line-soft": "#ece1cc", "g": "#b4552b", "g-deep": "#8a3f1e", "g-soft": "#f3e3d8", "on-g": "#fbf5e9", "gold": "#d9a441" },
  lake: { dark: false, "bg": "#f1f4f6", "paper": "#f9fbfc", "field": "#e8edf1", "ink": "#18232d", "muted": "#6d7b87", "line": "#d8e0e6", "line-soft": "#e4eaef", "g": "#2f4f6f", "g-deep": "#213a52", "g-soft": "#e1e9f0", "on-g": "#f4f7f9", "gold": "#b8923a" },
  maasai: { dark: false, "bg": "#faf3ee", "paper": "#fdf8f4", "field": "#f3e8e1", "ink": "#2b1a1a", "muted": "#8a7470", "line": "#e8d8d0", "line-soft": "#efe3dc", "g": "#9c2a2a", "g-deep": "#731d1d", "g-soft": "#f5e0e0", "on-g": "#fbf3ee", "gold": "#c8922e" },
  clay: { dark: false, "bg": "#f3e9e0", "paper": "#faf3ec", "field": "#ecdfd3", "ink": "#2a1e14", "muted": "#847262", "line": "#e0d0c1", "line-soft": "#eadcd0", "g": "#6b4a2b", "g-deep": "#4d351e", "g-soft": "#ede1d5", "on-g": "#f9f1e8", "gold": "#c49a4a" },
  mombasa: { dark: false, "bg": "#eef5f3", "paper": "#f7fbfa", "field": "#e3eeeb", "ink": "#15282a", "muted": "#6a7f7c", "line": "#d3e2de", "line-soft": "#dfeae7", "g": "#0f6e63", "g-deep": "#0a4f47", "g-soft": "#dcede9", "on-g": "#f2faf8", "gold": "#c9a24a" },
  jacaranda: { dark: false, "bg": "#f6f1f5", "paper": "#fbf8fa", "field": "#efe6ed", "ink": "#241a21", "muted": "#7f7280", "line": "#e3d8e0", "line-soft": "#ebe2e8", "g": "#6a2d5c", "g-deep": "#4c1f42", "g-soft": "#eee0ea", "on-g": "#faf4f8", "gold": "#c9a24a" },
  ink: { dark: false, "bg": "#f4f4f2", "paper": "#fafaf8", "field": "#ebebe8", "ink": "#1c1c1a", "muted": "#777773", "line": "#dcdcd8", "line-soft": "#e6e6e2", "g": "#2a2a28", "g-deep": "#111110", "g-soft": "#e7e7e3", "on-g": "#f7f7f4", "gold": "#9a9488" },
  night: { dark: true, "bg": "#15201a", "paper": "#1b2920", "field": "#223328", "ink": "#ece6d6", "muted": "#9aa693", "line": "#2d3e34", "line-soft": "#26362c", "g": "#8fcaa3", "g-deep": "#6fae86", "g-soft": "#223a2d", "on-g": "#12201a", "gold": "#d6b35c", "amber": "#e6b14a", "amber-ink": "#f0c86a", "amber-soft": "#3a2f14", "red": "#f08a7c", "red-soft": "#3d2020" },
  nairobi: { dark: true, "bg": "#14172a", "paper": "#1a1e34", "field": "#22273f", "ink": "#e9e6f2", "muted": "#9a9bb3", "line": "#2c3150", "line-soft": "#262b46", "g": "#a9b8ff", "g-deep": "#8c9ef0", "g-soft": "#252c4d", "on-g": "#12152a", "gold": "#e0bd62", "amber": "#e6b14a", "amber-ink": "#f0c86a", "amber-soft": "#3a2f14", "red": "#f08a7c", "red-soft": "#3d2020" },
  kienyeji: { dark: false, "bg": "#f8f1e1", "paper": "#fdf8ec", "field": "#f1e7d0", "ink": "#2a2414", "muted": "#7f7558", "line": "#e4d9bd", "line-soft": "#ece3cc", "g": "#8a6d1f", "g-deep": "#664f14", "g-soft": "#f0e7cf", "on-g": "#fdf8ec", "gold": "#d9b14a" },
  sukuma: { dark: false, "bg": "#eef4e6", "paper": "#f7fbf2", "field": "#e4ecd9", "ink": "#1b2616", "muted": "#6f7d66", "line": "#d5e0c8", "line-soft": "#e0e9d5", "g": "#4f7a2a", "g-deep": "#395a1d", "g-soft": "#e3ecd8", "on-g": "#f6fbef", "gold": "#c9a24a" },
  yolk: { dark: false, "bg": "#fff7e6", "paper": "#fffbf0", "field": "#fbefd3", "ink": "#2b2110", "muted": "#8a7a58", "line": "#efe0bd", "line-soft": "#f5e9cf", "g": "#d9800f", "g-deep": "#b0660a", "g-soft": "#fbe9cc", "on-g": "#fffaf0", "gold": "#b8761b" },
  sunrise: { dark: false, "bg": "#fff3ec", "paper": "#fff8f3", "field": "#fbe8dc", "ink": "#2e1d16", "muted": "#8d7368", "line": "#f0d9cc", "line-soft": "#f6e5da", "g": "#d4552f", "g-deep": "#a93f20", "g-soft": "#fbe1d6", "on-g": "#fff8f3", "gold": "#e8a84b" },
  rose: { dark: false, "bg": "#fbf0f1", "paper": "#fef7f7", "field": "#f6e4e6", "ink": "#2a1a1d", "muted": "#8b7277", "line": "#ecd5d8", "line-soft": "#f2e1e3", "g": "#b03a5b", "g-deep": "#862a44", "g-soft": "#f6dfe4", "on-g": "#fff6f7", "gold": "#c9a24a" },
  tsavo: { dark: false, "bg": "#f6ebe3", "paper": "#fbf3ee", "field": "#f0e1d6", "ink": "#2c1d15", "muted": "#8a7366", "line": "#e6d2c4", "line-soft": "#eddcd0", "g": "#9a4a2a", "g-deep": "#73351d", "g-soft": "#f1dfd4", "on-g": "#fbf3ee", "gold": "#cfa054" },
  stone: { dark: false, "bg": "#efede8", "paper": "#f7f6f2", "field": "#e6e3dc", "ink": "#232320", "muted": "#7a7872", "line": "#d9d6cd", "line-soft": "#e3e0d8", "g": "#5c6b5e", "g-deep": "#43503f", "g-soft": "#e3e7e1", "on-g": "#f7f6f2", "gold": "#b59a56" },
  sky: { dark: false, "bg": "#eef6fb", "paper": "#f7fbfe", "field": "#e2eef7", "ink": "#14222e", "muted": "#687c8c", "line": "#d2e3ee", "line-soft": "#dfecf4", "g": "#1f7fb8", "g-deep": "#175f8a", "g-soft": "#dcebf5", "on-g": "#f5fafe", "gold": "#c9a24a" },
  forest: { dark: true, "bg": "#0f1a12", "paper": "#162218", "field": "#1d2c20", "ink": "#e6e2d2", "muted": "#95a28f", "line": "#28392c", "line-soft": "#213126", "g": "#d6b35c", "g-deep": "#b9973f", "g-soft": "#2c3a1f", "on-g": "#14200f", "gold": "#8fcaa3", "amber": "#e6b14a", "amber-ink": "#f0c86a", "amber-soft": "#3a2f14", "red": "#f08a7c", "red-soft": "#3d2020" },
  ember: { dark: true, "bg": "#1c1614", "paper": "#241c19", "field": "#2d2420", "ink": "#f0e6dc", "muted": "#a8968b", "line": "#3b2f2a", "line-soft": "#332824", "g": "#f0956a", "g-deep": "#d97a4e", "g-soft": "#3a2a22", "on-g": "#1c1210", "gold": "#e3bd6a", "amber": "#e6b14a", "amber-ink": "#f0c86a", "amber-soft": "#3a2f14", "red": "#f08a7c", "red-soft": "#3d2020" },
};

const KEY = "oleraha.theme";
export const savedTheme = () => { try { return localStorage.getItem(KEY) || "shamba"; } catch (e) { return "shamba"; } };
/** Set the page's colour tokens to a theme and remember it on this phone. */
export function applyTheme(key) {
  const t = THEMES[key] || THEMES.shamba, root = document.documentElement;
  for (const [n, v] of Object.entries(t)) if (n !== "dark") root.style.setProperty("--" + n, v);
  root.dataset.theme = key;
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = t.bg;
  try { localStorage.setItem(KEY, key); } catch (e) {}
  return key;
}
