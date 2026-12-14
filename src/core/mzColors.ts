/**
 * Standard RPG Maker MZ Window.png palette (\C[0] - \C[31]).
 * Used for both editor preview and native MZ plugin export.
 */
export const MZ_SYSTEM_COLORS: string[] = [
  '#ffffff', // \C[0] Normal
  '#20a0d6', // \C[1]
  '#ff784c', // \C[2]
  '#66cc40', // \C[3]
  '#99ccff', // \C[4]
  '#ccc0ff', // \C[5]
  '#ffffa0', // \C[6]
  '#808080', // \C[7]
  '#c0c0c0', // \C[8]
  '#2080cc', // \C[9]
  '#ff3810', // \C[10]
  '#00a010', // \C[11]
  '#3e9ade', // \C[12]
  '#a098ff', // \C[13]
  '#ffcc20', // \C[14]
  '#000000', // \C[15]
  '#84aaff', // \C[16] System color
  '#ffff40', // \C[17] Crisis color
  '#ff2020', // \C[18] Death / Knockout
  '#202040', // \C[19] Gauge back
  '#e08040', // \C[20] HP gauge 1
  '#f0c040', // \C[21] HP gauge 2
  '#4080c0', // \C[22] MP gauge 1
  '#40c0f0', // \C[23] MP gauge 2
  '#80ff80', // \C[24] Power up
  '#c08080', // \C[25] Power down
  '#ff8080', // \C[26]
  '#ff80ff', // \C[27]
  '#30a030', // \C[28] TP gauge 1
  '#80ff80', // \C[29] TP gauge 2
  '#9f40ff', // \C[30]
  '#d080ff', // \C[31]
];

const MZ_COLOR_CODE_RE = /^\\C\[(\d{1,2})\]$/i;

export function parseMZColorCode(color: string): number | null {
  const match = MZ_COLOR_CODE_RE.exec(color.trim());
  if (!match) return null;
  const idx = Number(match[1]);
  if (idx >= 0 && idx < MZ_SYSTEM_COLORS.length) {
    return idx;
  }
  return null;
}

export function resolveDisplayColor(color: string): string {
  const idx = parseMZColorCode(color);
  if (idx !== null) {
    return MZ_SYSTEM_COLORS[idx];
  }
  return color || '#ffffff';
}
