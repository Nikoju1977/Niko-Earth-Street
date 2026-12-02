extends SceneTree
const Stream = preload("res://photo_streamer.gd")
func _initialize() -> void:
	call_deferred("run_test")

func settle(stream: Node3D, point: Vector3, level: int, expected: int) -> bool:
	for i in range(300):
		stream.tick(point,level)
		await create_timer(.01).timeout
		if stream.worker==null and stream.loaded.size()==expected:
			return true
	return false

func run_test() -> void:
	var world := Node3D.new()
	root.add_child(world)
	var env := WorldEnvironment.new()
	world.add_child(env)
	var stream := Stream.new()
	world.add_child(stream)
	if not stream.configure(env):
		quit(1)
		return
	# Request near then move before polling: stale resource must never mount.
	stream.tick(Vector3(100,4,50),0)
	var ok := stream.worker!=null and stream.pending_points==100 and stream.loaded.is_empty()
	stream.tick(Vector3(100,4,180),0)
	ok = ok and not stream.loaded.has("near")
	var ready := await settle(stream,Vector3(100,4,180),0,1)
	ok = ok and ready and stream.loaded.has("far") and stream.total_points==100
	var previous: Node3D = stream.loaded.get("far")
	ready = await settle(stream,Vector3(100,4,50),0,1)
	ok = ok and ready and not is_instance_valid(previous) and stream.loaded.has("near") and stream.total_points==100
	ready = await settle(stream,Vector3(100,4,115),2,2)
	ok = ok and ready and stream.total_points==200
	ready = await settle(stream,Vector3(1000,4,1000),2,0)
	ok = ok and ready and stream.loaded.is_empty() and stream.total_points==0 and stream.pending_points==0
	# Destroy owner with an outstanding job; _exit_tree joins safely.
	stream.tick(Vector3(100,4,50),0)
	ok = ok and stream.worker!=null
	stream.queue_free()
	await process_frame
	await process_frame
	ok = ok and not is_instance_valid(stream)
	print("ULTRA_PHOTO_STREAM pass=",ok)
	quit(0 if ok else 1)
