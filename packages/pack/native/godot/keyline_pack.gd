class_name KeylineDevices
extends RefCounted

const ROOT = "res://addons/keyline/"
const BUTTONS = ["south", "east", "west", "north", "select", "home", "start",
    "ls", "rs", "lb", "rb", "up", "down", "left", "right"]
const KEYS = {"Shift":"ShiftLeft", "Ctrl":"ControlLeft", "Alt":"AltLeft",
    "Meta":"MetaLeft", "Up":"ArrowUp", "Left":"ArrowLeft", "Right":"ArrowRight", "Down":"ArrowDown"}
static var data: Dictionary = {}
static var textures: Dictionary = {}
static var controllers: Dictionary = {}

static func _invalidate(device: int, _connected: bool) -> void:
    controllers.erase(device)

static func load_pack() -> bool:
    if not data.is_empty():
        return true
    var parsed = JSON.parse_string(FileAccess.get_file_as_string(ROOT + "keyline.json"))
    if not parsed is Dictionary or parsed.get("version") != 1:
        push_error("Missing or unsupported Keyline pack. Include keyline.json in the export.")
        return false
    data = parsed
    if not Input.joy_connection_changed.is_connected(_invalidate):
        Input.joy_connection_changed.connect(_invalidate)
    return true

static func find(items: Array, id: String) -> Dictionary:
    for item in items:
        if item.id == id:
            return item
    return {}

static func profile(id: String) -> Dictionary:
    return find(data.profiles, id)

static func keyboard() -> String:
    for item in data.profiles:
        if item.keyboard:
            return item.id
    return ""

static func identify(device_name: String, info: Dictionary = {}) -> String:
    var hardware = "%04x:%04x" % [int(info.get("vendor_id",0)), int(info.get("product_id",0))]
    for rule in data.rules:
        if hardware in rule.hardware:
            return rule.profile
    for rule in data.rules:
        if rule.vendor and hardware.begins_with(rule.vendor + ":"):
            return rule.profile
        if rule.pattern and RegEx.create_from_string("(?i)" + rule.pattern).search(device_name):
            return rule.profile
    return "standard"

static func controller(device: int) -> String:
    if not load_pack(): return "standard"
    if controllers.has(device):
        return controllers[device]
    var info = Input.call("get_joy_info", device) if Input.has_method("get_joy_info") else {}
    controllers[device] = identify(str(info.get("raw_name","")) + " " + Input.get_joy_name(device), info)
    return controllers[device]

static func control(event: InputEvent) -> String:
    if event is InputEventKey:
        var code = event.physical_keycode if event.physical_keycode else event.keycode
        var key = OS.get_keycode_string(code)
        if event.ctrl_pressed or event.shift_pressed or event.alt_pressed or event.meta_pressed:
            return event.as_text()
        if code >= KEY_A and code <= KEY_Z:
            return "Key" + key
        if code >= KEY_0 and code <= KEY_9:
            return "Digit" + key
        return KEYS.get(key, key)
    if event is InputEventJoypadButton and event.button_index >= 0 and event.button_index < BUTTONS.size():
        return BUTTONS[event.button_index]
    if event is InputEventJoypadMotion:
        match event.axis:
            JOY_AXIS_TRIGGER_LEFT: return "lt"
            JOY_AXIS_TRIGGER_RIGHT: return "rt"
            JOY_AXIS_LEFT_X, JOY_AXIS_LEFT_Y: return "ls"
            JOY_AXIS_RIGHT_X, JOY_AXIS_RIGHT_Y: return "rs"
    return event.as_text()

static func binding(action: StringName, keyboard_input: bool, device: int) -> String:
    if not InputMap.has_action(action):
        return ""
    for event in InputMap.action_get_events(action):
        if keyboard_input and event is InputEventKey:
            return control(event)
        if not keyboard_input and (event is InputEventJoypadButton or event is InputEventJoypadMotion):
            if device < 0 or event.device < 0 or device == event.device:
                return control(event)
    return "Unbound"

static func texture(index: int) -> AtlasTexture:
    if not textures.has(index):
        var f = data.frames[index]
        var tile = AtlasTexture.new()
        tile.atlas = load(ROOT + data.pages[int(f.page)] + ".png")
        tile.region = Rect2(f.x, f.y, f.width, f.height)
        tile.filter_clip = true
        textures[index] = tile
    return textures[index]
