class_name KeylineDiagram
extends "res://addons/keyline/keyline_prompt.gd"

func _show_profile(selected: Dictionary, _input_id: String) -> void:
    var changed := false
    var lines := PackedStringArray()
    for entry in selected.bindings:
        var current = Pack.binding(entry.id, selected.keyboard, device) if follow_input else ""
        var remapped = current and current not in entry.inputs
        if remapped: changed = true
        lines.append(entry.label + " — " + (current if remapped else entry.alt))
    if changed or selected.diagram < 0:
        _display(-1, "\n".join(lines))
    else:
        _display(int(selected.diagram), selected.alt)
