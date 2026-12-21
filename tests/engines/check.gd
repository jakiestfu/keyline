extends SceneTree

const Prompt = preload("res://addons/keyline/keyline_prompt.gd")
const Diagram = preload("res://addons/keyline/keyline_diagram.gd")

func _initialize():
    run.call_deferred()

# The headless display server updates Input but doesn't forward events to the window.
func dispatch(event: InputEvent):
    Input.parse_input_event(event.duplicate())
    Input.flush_buffered_events()
    root.push_input(event)

func run():
    var key = InputEventKey.new()
    key.physical_keycode = KEY_E
    InputMap.add_action("equip")
    InputMap.action_add_event("equip",key)
    var prompt = Prompt.new()
    var diagram = Diagram.new()
    root.add_child(prompt)
    root.add_child(diagram)
    assert(prompt.description == "Equip — E")
    for i in range(Prompt.Pack.data.pages.size()):
        var sheet = load(Prompt.Pack.ROOT + Prompt.Pack.data.pages[i] + ".png")
        var bounds = Prompt.Pack.data.sizes[i]
        assert(sheet and sheet.get_width() == int(bounds.width) and sheet.get_height() == int(bounds.height))
    assert(diagram.texture != null)
    var idle = prompt.texture
    assert(idle != null and idle.atlas != null)
    var e = key.duplicate()
    e.pressed = true
    dispatch(e)
    assert(Input.is_action_pressed("equip") == e.pressed)
    assert(prompt.texture != idle)
    e.pressed = false
    dispatch(e)
    assert(Input.is_action_pressed("equip") == e.pressed)
    assert(prompt.texture == idle)
    InputMap.action_erase_events("equip")
    key.physical_keycode = KEY_F
    InputMap.action_add_event("equip",key)
    prompt.refresh()
    diagram.refresh()
    assert(prompt.description == "Equip — F" and prompt.texture != idle)
    assert(diagram.texture == null and "Equip — KeyF" in diagram.description)
    var south = InputEventJoypadButton.new()
    south.device = 2
    south.button_index = JOY_BUTTON_A
    InputMap.action_add_event("equip",south)
    Prompt.Pack.controllers[2] = "switch-2"
    var pad = south.duplicate()
    pad.pressed = true
    dispatch(pad)
    var held = prompt.texture
    assert(held and prompt.description == "Equip — B button")
    pad.pressed = false
    dispatch(pad)
    assert(prompt.texture and prompt.texture != held)
    prompt._connection(1,false)
    assert(prompt.description == "Equip — B button")
    prompt._connection(2,false)
    assert(prompt.description == "Equip — F")
    var cases = JSON.parse_string(FileAccess.get_file_as_string("res://cases.json"))
    for item in cases.cases:
        prompt.show_input(item.profile,item.control)
        var normal = prompt.texture
        assert(normal and normal.atlas and prompt.description == item.text)
        prompt.show_input(item.profile,item.control,true)
        assert(prompt.texture and prompt.texture != normal)
    prompt.show_input("ansi","KeyZ")
    assert(prompt.texture == null and "KeyZ" in prompt.description)
    assert(Prompt.Pack.identify("DualSense") == "dualsense")
    assert(Prompt.Pack.identify("unknown",{"vendor_id":0x057e, "product_id":0x2069}) == "switch-2")
    assert(Prompt.Pack.identify("unknown") == "standard")
    print("Native checks passed")
    quit()
