// Short monogram for a model name: its first letter plus the version number,
// e.g. "Seedance 2.0" -> "S2", "Veo 3.1" -> "V3.1", "Grok Imagine" -> "G".
// Used instead of a generic icon so each model has a clean, distinct mark.
export function modelMark(name) {
  const n = String(name || '');
  const letter = (n.match(/[A-Za-z]/) || ['?'])[0].toUpperCase();
  const ver = (n.match(/(\d+(?:\.\d+)?)/) || [])[1];
  return letter + (ver ? ver.replace(/\.0$/, '') : '');
}
