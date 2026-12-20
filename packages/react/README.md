# React adapter for SVG control diagrams

The adapter accepts the same bindings and options as the vanilla library. It renders SVG on the server and starts optional live input handling after mount.

```jsx
import { Viewer } from '@keyline/react'

export default function Hint() {
  return <Viewer controls={[{ key: 'e', label: 'Equip' }]} mode="single" interactive />
}
```

Use React 18 or later. To update bindings, pass a fresh array. The component accepts className and style on its outer div.

For detailed controllers import `@keyline/core/meshes` in both server and client entries. Pass `rotatable` for drag rotation or a fixed `rotation={{yaw: 32, pitch: 22}}`. With `device="gamepad"` and `interactive`, a paired ShiftLeft and rt binding depresses the right trigger while Shift is held. Listen for the bubbling `controls-travel` DOM event on a parent element to read normalized values.

## Accessibility

```jsx
<Viewer
  controls={[{ key: 'e', label: 'Equip' }]}
  interactive
  rotatable
  accessibility={{ text: true, tester: true, announcements: 'actions' }}
  onDescriptionChange={setDescription}
/>
```

The optional callback receives the initial mounted description and updates when the resolved bindings or profile change. Read `description.alt` for an external image or `description.actions` for a custom list. Single prompts have accessible names by default. Text and tester views render their list on the server and hide the redundant image. Live announcements are off by default. Keep them off for passive hints.

Use `highContrast` and `labelScale={1.5}` for stronger outlines and larger labels. With a camera button focused, arrow keys rotate the diagram and Home resets it. The viewer accepts the same accessibility options as `@keyline/core`, including localized input names, message overrides and decorative mode.
