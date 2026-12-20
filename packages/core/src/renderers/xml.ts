const entities: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
}
// Unicode mode preserves valid pairs and strips unpaired surrogates and illegal XML characters.
const unsafe = /[&<>"'\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/gu
export const esc = (s: string) => s.replace(unsafe, (c) => entities[c] ?? '')
