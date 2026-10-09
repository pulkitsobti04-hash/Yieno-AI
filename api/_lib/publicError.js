// What a failed generation says to the person who clicked Generate.
//
// Provider errors are written for developers: they name the provider, quote raw HTTP
// responses, or mention missing server configuration. None of that belongs on a user's
// screen. Anything that looks like that becomes `fallback`; a short plain sentence
// (for example a safety-policy refusal) is passed through unchanged.

const INTERNAL = /fal\.ai|fal-ai|\bfal\b|FAL_|HTTP\s*\d{3}|status\s*\d{3}|unparseable|api[ _-]?key|environment variable|vercel|supabase|groq|ECONN|ETIMEDOUT|ENOTFOUND|socket hang up|fetch failed|stack|undefined|\[object|<\/?[a-z]/i;

/**
 * @param {unknown} err
 * @param {string} fallback shown when the real message is not fit for a user
 */
export function publicErrorMessage(err, fallback) {
  const text = typeof err === 'string' ? err : (typeof err?.message === 'string' ? err.message : '');
  if (!text || text.length > 200 || INTERNAL.test(text)) return fallback;
  return text;
}
