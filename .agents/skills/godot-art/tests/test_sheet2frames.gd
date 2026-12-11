extends GutTest
## Copied into a throwaway game by sheet2frames_test.sh.
## GRAFT_SHEET2FRAMES names the script under test.

var _builder: GDScript


func before_each() -> void:
	_builder = load(OS.get_environment("GRAFT_SHEET2FRAMES"))


func test_a_sheet_becomes_one_atlas_frame_per_frame() -> void:
	var texture := ImageTexture.create_from_image(Image.create(64, 8, false, Image.FORMAT_RGBA8))
	var frames: SpriteFrames = _builder.build(texture, 8, 12.0, true, "default")
	assert_eq(frames.get_frame_count("default"), 8)
	var third: AtlasTexture = frames.get_frame_texture("default", 2)
	assert_eq(third.region, Rect2(16, 0, 8, 8), "the third frame starts at two frame widths")
	assert_eq(third.atlas, texture)
	assert_eq(frames.get_animation_speed("default"), 12.0)
	assert_true(frames.get_animation_loop("default"))


func test_a_named_animation_replaces_the_default_one_and_saves() -> void:
	var texture := ImageTexture.create_from_image(Image.create(16, 16, false, Image.FORMAT_RGBA8))
	var frames: SpriteFrames = _builder.build(texture, 2, 8.0, false, "run")
	assert_false(frames.has_animation("default"))
	assert_eq(frames.get_frame_count("run"), 2)
	assert_false(frames.get_animation_loop("run"))
	assert_eq(ResourceSaver.save(frames, "user://sheet-probe.tres"), OK, "the resource saves")
	var back: SpriteFrames = load("user://sheet-probe.tres")
	assert_eq(back.get_frame_count("run"), 2, "and reloads with its frames")
