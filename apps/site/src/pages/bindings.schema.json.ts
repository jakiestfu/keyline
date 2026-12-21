import schema from '@keyline/core/bindings.schema.json'

export function GET() {
  return Response.json(schema)
}
