extends SceneTree
const Stream = preload("res://photo_streamer.gd")
func _initialize() -> void:
	call_deferred("run_test")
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
	stream.tick(Vector3(100,4,50),0)
	await process_frame
	var ok := stream.loaded.has("near") and stream.loaded.size()==1 and stream.total_points==100
	var previous: Node3D = stream.loaded.get("near")
	stream.tick(Vector3(100,4,180),0)
	await process_frame
	await process_frame
	ok = ok and not is_instance_valid(previous) and stream.loaded.has("far") and stream.loaded.size()==1 and stream.total_points==100
	stream.tick(Vector3(100,4,115),2)
	await process_frame
	stream.tick(Vector3(100,4,115),2)
	await process_frame
	ok = ok and stream.loaded.size()==2 and stream.total_points==200
	stream.tick(Vector3(1000,4,1000),2)
	await process_frame
	ok = ok and stream.loaded.is_empty() and stream.total_points==0
	print("ULTRA_PHOTO_STREAM pass=",ok)
	quit(0 if ok else 1)
