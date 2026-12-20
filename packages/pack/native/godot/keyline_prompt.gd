class_name KeylinePrompt
extends TextureRect

const Pack = preload("res://addons/keyline/keyline_pack.gd")
signal description_changed(text: String)

@export var action: StringName = &"equip":
    set(value):
        action = value
        _pressed = false
        if is_node_ready(): refresh()
@export var profile: String = "":
    set(value):
        profile = value
        if is_node_ready(): refresh()
@export var device: int = -1
@export var accept_keyboard := true
@export var follow_input := true
var description := ""
var _active := ""
var _active_device := -1
var _pressed := false
var _frame := -1
var _fallback := ""

func _ready() -> void:
    expand_mode = TextureRect.EXPAND_IGNORE_SIZE
    stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
    mouse_filter = Control.MOUSE_FILTER_IGNORE
    if not Pack.load_pack() or Pack.data.profiles.is_empty():
        set_process_input(false)
        return
    _active = Pack.data.profiles[0].id
    if not accept_keyboard and device >= 0:
        _active = Pack.controller(device)
        _active_device = device
    Input.joy_connection_changed.connect(_connection)
    refresh()

func _connection(id: int, connected: bool) -> void:
    if follow_input and not connected and _active_device == id:
        _active_device = -1
        _pressed = false
        _active = Pack.keyboard() if accept_keyboard else "standard"
        refresh()

func _notification(what: int) -> void:
    if what == NOTIFICATION_APPLICATION_FOCUS_OUT and _pressed and follow_input:
        _pressed = false
        refresh()

func _input(event: InputEvent) -> void:
    if not follow_input or event.is_echo() or Pack.data.is_empty():
        return
    var next := _active
    var previous_device := _active_device
    if event is InputEventKey and accept_keyboard:
        if event.pressed:
            next = Pack.keyboard()
            _active_device = -1
        elif _active_device != -1:
            return
    elif (event is InputEventJoypadButton or event is InputEventJoypadMotion) and (device < 0 or device == event.device):
        if (event is InputEventJoypadButton and event.pressed) or (event is InputEventJoypadMotion and abs(event.axis_value) > 0.25):
            next = Pack.controller(event.device)
            _active_device = event.device
        elif _active_device != event.device:
            return
    else:
        return
    var down := _pressed
    if next != _active or previous_device != _active_device:
        down = false
    if InputMap.has_action(action) and event.is_action(action):
        down = event.get_action_strength(action) > 0.0
    if next != _active or down != _pressed or previous_device != _active_device:
        _active = next
        _pressed = down
        refresh()

# Call after editing InputMap, or pass a canonical control from a custom input system.
func refresh(input_id: String = "") -> void:
    if Pack.data.is_empty(): return
    var selected = Pack.profile(profile if profile else _active)
    if selected.is_empty():
        _display(-1, str(action))
        return
    _show_profile(selected, input_id)

func _show_profile(selected: Dictionary, input_id: String) -> void:
    var entry = Pack.find(selected.actions, action)
    var label = entry.get("label", str(action))
    if not input_id and follow_input:
        input_id = Pack.binding(action, selected.keyboard, _active_device if device == -1 else device)
    if input_id and (entry.is_empty() or input_id not in entry.inputs):
        entry = Pack.find(selected.glyphs, input_id)
    if entry.is_empty():
        _display(-1, label + (" — " + input_id if input_id else ""))
        return
    _display(int(entry.pressed if _pressed else entry.idle), label + " — " + entry.alt)

func show_input(profile_id: String, input_id: String, pressed := false) -> void:
    _active = profile_id
    _pressed = pressed
    refresh(input_id)

func _display(index: int, text: String) -> void:
    if index != _frame:
        _frame = index
        texture = Pack.texture(index) if index >= 0 else null
    _fallback = text if index < 0 else ""
    if text != description:
        description = text
        tooltip_text = text
        if "accessibility_name" in self:
            set("accessibility_name", text)
        description_changed.emit(text)
    queue_redraw()

func _draw() -> void:
    if _fallback:
        draw_multiline_string(get_theme_default_font(), Vector2(0,get_theme_default_font_size()),
            _fallback, HORIZONTAL_ALIGNMENT_CENTER, size.x, get_theme_default_font_size(), -1,
            get_theme_color("font_color", "Label"))
