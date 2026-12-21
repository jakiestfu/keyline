import { Columns2 } from 'lucide-react'
import { Select } from './components/ui'
import type { Config, Change } from './playground'

export function LabelLayout({ config, change }: { config: Config; change: Change }) {
  return (
    <div className="label-layout" title="Label layout">
      <Select
        label="Label layout"
        icon={<Columns2 size={16} />}
        value={config.labelLayout ?? 'auto'}
        items={{ 'Label layout': { auto: 'Auto', spatial: 'Spatial', columns: 'Columns' } }}
        change={(value) => change({ labelLayout: value as Config['labelLayout'] })}
      />
    </div>
  )
}
