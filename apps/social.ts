export const socialViewport = { width: 1200, height: 630 }

export function socialImageFor(project: { name: string; tagline: string; homepage: string }) {
  return {
    ...socialViewport,
    url: new URL('og.png', project.homepage).href,
    type: 'image/png',
    alt: `${project.name} — ${project.tagline}. Controllers and WASD keycaps surround the logo.`,
  }
}
