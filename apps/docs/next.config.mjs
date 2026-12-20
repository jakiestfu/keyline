import project from '../../project.json' with { type: 'json' }

const root = process.env.NODE_ENV === 'production' ? new URL(project.homepage).pathname : '/'

export default {
  output: 'export',
  basePath: root + 'docs',
  trailingSlash: true,
  devIndicators: false,
}
