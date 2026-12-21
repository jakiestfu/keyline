import schema from 'keyline-ui/bindings.schema.json'

export function GET() {
  return Response.json(schema)
}
