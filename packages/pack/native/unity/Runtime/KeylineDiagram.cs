using System;
using System.Collections.Generic;

namespace Keyline
{
    public sealed class KeylineDiagram : KeylinePrompt
    {
        protected override void Draw(KeylinePack.Profile selected, string control, bool down)
        {
            var lines = new List<string>();
            bool changed = false;
            foreach (var entry in selected.bindings)
            {
                var current = Binding(entry.id, selected.keyboard);
                var remapped = current != null && Array.IndexOf(entry.inputs, current) < 0;
                changed |= remapped;
                lines.Add(entry.label + " — " + (remapped ? current : entry.alt));
            }
            if (changed || selected.diagram < 0) Display(-1, string.Join("\n", lines));
            else Display(selected.diagram, selected.alt);
        }
    }
}
