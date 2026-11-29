// Pure launch policy. A frame candidate is not a guarantee of embeddability.
export const BLOCKED_FRAME_HOSTS = Object.freeze(['github.com','google.com','linear.app','figma.com','notion.so','slack.com','x.com','twitter.com','spotify.com','apple.com','youtube.com','whatsapp.com']);
export const ALLOWED_PROTOCOLS = Object.freeze(['https:','http:']);
export const SAFE_DEEP_LINK_SCHEMES = Object.freeze(['orbit:','shortcuts:','obsidian:','linear:','figma:','spotify:','mailto:','tel:']);
export interface LaunchDecision { valid: boolean; url?: string; mode?: 'native-panel' | 'sandboxed-iframe' | 'external-fallback' | 'native-deeplink'; badge?: string; reason?: string; error?: string }
const invalid = (error: string): LaunchDecision => ({valid:false,error});
export function sanitizeAndInspectTarget(rawUrl: unknown, type: string='web', platform: string='web'): LaunchDecision {
  if (!['web','pwa','deeplink','shortcut','builtin'].includes(type)) return invalid('Unknown app type.');
  if (type === 'builtin' || (type === 'shortcut' && !rawUrl)) return {valid:true,url:'',mode:'native-panel',badge:'Native Panel',reason:'Local Orbit tool.'};
  if (typeof rawUrl !== 'string' || rawUrl.length > 4096 || /[\x00-\x1f\x7f\\]/.test(rawUrl)) return invalid('Invalid target characters or length.');
  const target=rawUrl.trim();
  if (!target || target.startsWith('//')) return invalid('Enter a complete URL or hostname.');
  const scheme=target.match(/^([a-z][a-z0-9+.-]*:)/i)?.[1].toLowerCase();
  if (scheme && !ALLOWED_PROTOCOLS.includes(scheme)) {
    if (type !== 'deeplink' || !SAFE_DEEP_LINK_SCHEMES.includes(scheme)) return invalid('Unapproved URI scheme.');
    return {valid:true,url:target,mode:platform==='web'?'external-fallback':'native-deeplink',badge:'Deep Link',reason:'Opens using an OS handler if available.'};
  }
  let parsed;
  try { parsed=new URL(scheme?target:`https://${target}`); } catch { return invalid('Invalid URL format.'); }
  if (!ALLOWED_PROTOCOLS.includes(parsed.protocol) || parsed.username || parsed.password) return invalid('Only credential-free HTTP(S) URLs are allowed.');
  const host=parsed.hostname.toLowerCase().replace(/\.$/,'');
  const external=parsed.protocol!=='https:' || type==='deeplink' || BLOCKED_FRAME_HOSTS.some(h=>host===h||host.endsWith('.'+h));
  return {valid:true,url:parsed.href,mode:external?'external-fallback':'sandboxed-iframe',badge:external?'External Fallback':'Web Panel',reason:external?'Open externally; embedding is unavailable or not appropriate.':'Sandboxed frame candidate. The site may refuse embedding; Open External is always available.'};
}
