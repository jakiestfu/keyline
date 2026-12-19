# React adapter for SVG control diagrams

The adapter accepts the same bindings and options as the vanilla library. It renders SVG on the server and starts optional live input handling after mount.

```jsx
import { Viewer } from '@keyline/react'

const controls = [{key:'e',label:'Equip'}]

export default function Hint() {
  return <Viewer controls={controls} mode="single" interactive />
}
```

Use React 18 or later. To update bindings, pass a fresh array. The component accepts className and style on its outer div.

For detailed controllers import `@keyline/core/meshes` in both server and client entries. Pass `rotatable` for drag rotation or a fixed `rotation={{yaw: 32, pitch: 22}}`. With `device="gamepad"` and `interactive`, a paired ShiftLeft and rt binding depresses the right trigger while Shift is held. Listen for the bubbling `controls-travel` DOM event on a parent element to read normalized values.
