export const VERSION = '5.0.0', REPO = 'atifrather001/chroma-escape';
const newer = (a, b) => { const p = v => v.replace(/^v/, '').split('.').map(Number), [x, y] = [p(a), p(b)]; for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
/** Asks GitHub for the latest published release. */
export async function checkForUpdates() {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    if (r.status === 404) return { text: `No releases have been published yet. This is version ${VERSION}.` };
    if (!r.ok) return { text: `GitHub answered with error ${r.status}. Try again later.` };
    const tag = (await r.json()).tag_name || '';
    return newer(tag, VERSION) ? { newer: true, text: `Version ${tag.replace(/^v/, '')} is out. You have ${VERSION}.` } : { text: `You have the latest version, ${VERSION}.` };
  } catch { return { text: 'Could not reach GitHub. Check your connection and try again.' }; }
}
