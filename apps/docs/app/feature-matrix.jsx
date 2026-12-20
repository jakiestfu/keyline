import { Checkbox } from '../components/ui/checkbox'

function status(text, label) {
  if (text !== '☑' && text !== '☐') return text
  return <Checkbox disabled checked={text === '☑'} aria-label={label} />
}

export default function FeatureMatrix({ legend, table }) {
  const [feature, ...columns] = table.header.map((cell) => cell.tokens[0])
  return (
    <>
      <p className="matrix-key">
        {legend.split(/([☑☐])/).map((part, index) => (
          <span key={index} aria-hidden={part === '☑' || part === '☐'}>
            {status(part)}
          </span>
        ))}
      </p>
      <div className="matrix" role="region" aria-labelledby="feature-matrix" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">{feature.text}</th>
              {columns.map(({ href, text }) => (
                <th key={text} scope="col">
                  <a href={href}>{text}</a>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map(([name, ...values]) => (
              <tr key={name.text}>
                <th scope="row">{name.text}</th>
                {values.map(({ text }, index) => (
                  <td key={columns[index].text}>
                    {status(text, columns[index].text + ' — ' + name.text)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
