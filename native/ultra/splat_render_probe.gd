extends SceneTree
# Controlled A/B render: same camera, environment and capture; only visibility changes.
const Splats = preload("res://splat_bridge.gd")
func _initialize() -> void:
	call_deferred("run_probe")

func run_probe() -> void:
	ProjectSettings.set_setting("gdgs/rendering/backend","Raster")
	var world := Node3D.new()
	root.add_child(world)
	var env := WorldEnvironment.new()
	var bg := Environment.new()
	bg.background_mode = Environment.BG_COLOR
	bg.background_color = Color(0.03,0.04,0.05)
	env.environment = bg
	world.add_child(env)
	var count := Splats.attach(world,env)
	var real := OS.has_environment("ULTRA_REAL_CAPTURE")
	if (not real and count != 100) or (real and count < 100):
		push_error("ULTRA_RENDER_PROBE fixture failed")
		quit(1)
		return
	var capture := world.get_node_or_null("NikoGaussianCapture") as Node3D
	if capture == null:
		quit(1)
		return
	var camera := Camera3D.new()
	world.add_child(camera)
	camera.position = capture.position + Vector3(0,0,5)
	if real:
		var gaussian: Resource = capture.get("gaussian")
		var bounds: AABB = gaussian.get("aabb")
		var world_bounds: AABB = capture.global_transform * bounds
		var target := world_bounds.get_center()
		var extent := maxf(world_bounds.size.length(),0.05)
		camera.near = maxf(0.001,extent/10000.0)
		camera.far = maxf(10.0,extent*10.0)
		camera.position = target+Vector3(0.6,0.25,1.0).normalized()*extent*1.3
		camera.look_at(target,Vector3.UP)
	else:
		camera.look_at(capture.position,Vector3.UP)
	camera.current = true
	for i in range(30 if real else 20):
		await process_frame
	await RenderingServer.frame_post_draw
	var shown := root.get_texture().get_image()
	capture.visible = false
	for i in range(4):
		await process_frame
	await RenderingServer.frame_post_draw
	var hidden := root.get_texture().get_image()
	if shown == null or hidden == null or shown.is_empty() or hidden.is_empty() or shown.get_size()!=hidden.get_size():
		push_error("ULTRA_RENDER_PROBE invalid image")
		quit(1)
		return
	shown.convert(Image.FORMAT_RGB8)
	hidden.convert(Image.FORMAT_RGB8)
	var a := shown.get_data()
	var b := hidden.get_data()
	var changed := 0
	for i in range(0,a.size(),3):
		if absi(int(a[i])-int(b[i]))+absi(int(a[i+1])-int(b[i+1]))+absi(int(a[i+2])-int(b[i+2]))>24:
			changed += 1
	var output := OS.get_environment("ULTRA_PROBE_DIR")
	var saved := shown.save_png(output.path_join("splats-on.png"))==OK and hidden.save_png(output.path_join("splats-off.png"))==OK
	var passed := changed>=100 and saved
	print("ULTRA_RENDER_PROBE changed_pixels=",changed," pass=",passed)
	quit(0 if passed else 1)
