extends SceneTree
## A scripted session of a game, run headless: loads the main scene (or `scene`), sends input events, waits, and checks
## the state of nodes. Usage (through play.sh): godot --headless --path <game> -s playtest.gd -- <script.json> [--out dir]
## Script: {"scene": "res://scenes/main.tscn", "steps": [ ... ]}. Steps:
##   {"wait": 0.5}                         seconds of game time
##   {"frames": 3}                         process frames
##   {"press": "jump"} / {"release": "jump"} / {"hold": "right", "for": 0.3}   input actions
##   {"key": "SPACE"}                      a key press and release
##   {"expect": "Player:position:x", "gt": 10}   node path, then the property path; eq ne gt ge lt le
##   {"print": "Player:position"}          shows a value
##   {"screenshot": "name"}                writes <out>/name.png when a window exists (skipped headless)
## Node paths start below the scene's root. Every check prints PASS or FAIL; the process exits 1 on a FAIL.

var _checks := 0
var _failures := 0
var _out := "res://test-results/playtest"
var _scene: Node


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var args := OS.get_cmdline_user_args()
	if args.is_empty():
		_fail("usage: -- <script.json> [--out dir]")
		return
	if args.size() >= 3 and args[1] == "--out":
		_out = args[2]
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(args[0]))
	if typeof(parsed) != TYPE_DICTIONARY or not parsed.has("steps"):
		_fail("%s is not a playtest script (an object with \"steps\")" % args[0])
		return
	var scene_path: String = parsed.get("scene", ProjectSettings.get_setting("application/run/main_scene", ""))
	var packed := load(scene_path) as PackedScene
	if packed == null:
		_fail("cannot load the scene %s" % scene_path)
		return
	_scene = packed.instantiate()
	root.add_child(_scene)
	current_scene = _scene
	await process_frame
	for step in parsed["steps"]:
		await _step(step)
	print("PLAYTEST %d checks, %d failed" % [_checks, _failures])
	quit(1 if _failures > 0 else 0)


func _step(step: Dictionary) -> void:
	if step.has("wait"):
		await create_timer(float(step["wait"])).timeout
	elif step.has("frames"):
		for i in int(step["frames"]):
			await process_frame
	elif step.has("press"):
		Input.action_press(step["press"])
	elif step.has("release"):
		Input.action_release(step["release"])
	elif step.has("hold"):
		Input.action_press(step["hold"])
		await create_timer(float(step.get("for", 0.1))).timeout
		Input.action_release(step["hold"])
	elif step.has("key"):
		_key(String(step["key"]))
		await process_frame
	elif step.has("expect"):
		_expect(step)
	elif step.has("print"):
		print("VALUE %s = %s" % [step["print"], _value(step["print"])])
	elif step.has("screenshot"):
		await _screenshot(String(step["screenshot"]))
	else:
		_fail("unknown step %s" % JSON.stringify(step))


func _key(name: String) -> void:
	var code := OS.find_keycode_from_string(name)
	if code == KEY_NONE:
		_fail("unknown key %s" % name)
		return
	for pressed in [true, false]:
		var event := InputEventKey.new()
		event.keycode = code
		event.physical_keycode = code
		event.pressed = pressed
		Input.parse_input_event(event)


func _value(path: String) -> Variant:
	var parts := path.split(":", true, 1)
	var node := _scene if parts[0] == "" else _scene.get_node_or_null(NodePath(parts[0]))
	if node == null:
		return null
	return node.get_indexed(NodePath(parts[1])) if parts.size() > 1 else node


func _expect(step: Dictionary) -> void:
	var path: String = step["expect"]
	var actual: Variant = _value(path)
	var ok := false
	var wanted := ""
	for op in ["eq", "ne", "gt", "ge", "lt", "le"]:
		if not step.has(op):
			continue
		wanted = "%s %s" % [op, step[op]]
		ok = _compare(op, actual, step[op])
	_checks += 1
	if ok:
		print("PASS %s (%s)" % [path, actual])
	else:
		_failures += 1
		print("FAIL %s: got %s, wanted %s" % [path, actual, wanted])


func _compare(op: String, actual: Variant, wanted: Variant) -> bool:
	if actual == null:
		return false
	match op:
		"eq":
			return actual == wanted
		"ne":
			return actual != wanted
		"gt":
			return actual > wanted
		"ge":
			return actual >= wanted
		"lt":
			return actual < wanted
		"le":
			return actual <= wanted
	return false


func _screenshot(name: String) -> void:
	if DisplayServer.get_name() == "headless":
		print("SKIP screenshot %s (no window: run with --window)" % name)
		return
	await RenderingServer.frame_post_draw
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(_out))
	var file := ProjectSettings.globalize_path("%s/%s.png" % [_out, name])
	var error := root.get_viewport().get_texture().get_image().save_png(file)
	if error != OK:
		_failures += 1
		print("FAIL screenshot %s: %s" % [file, error_string(error)])
		return
	print("SHOT %s" % file)


func _fail(message: String) -> void:
	print("FAIL %s" % message)
	quit(1)
