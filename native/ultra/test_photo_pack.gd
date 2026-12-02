extends SceneTree
const Terrain = preload("res://sector_streamer.gd")
const Photos = preload("res://photo_streamer.gd")
func _initialize() -> void:
	call_deferred("run_test")
func settle(terrain: Node3D, photos: Node3D, point: Vector3, id: String) -> bool:
	for i in range(500):
		terrain.tick(point)
		photos.tick(point,0)
		await create_timer(.01).timeout
		if photos.worker==null and photos.loaded.size()==1 and photos.loaded.has(id):
			return true
	return false
func run_test() -> void:
	var world := Node3D.new()
	root.add_child(world)
	var env := WorldEnvironment.new()
	world.add_child(env)
	var terrain := Terrain.new()
	world.add_child(terrain)
	var photos := Photos.new()
	world.add_child(photos)
	if not terrain.configure() or not photos.configure(env,terrain):
		quit(1)
		return
	var ok := await settle(terrain,photos,Vector3(0,4,75),"pack_center")
	var near: Node3D = photos.loaded.get("pack_center")
	ok = ok and near!=null and absf(near.position.z-75)<.01 and photos.total_points==100
	var ready := await settle(terrain,photos,Vector3(0,4,125),"pack_south")
	ok = ok and ready and not is_instance_valid(near)
	var far: Node3D = photos.loaded.get("pack_south")
	ok = ok and far!=null and absf(far.position.z-125)<.01 and photos.total_points==100
	if far!=null:
		var expected_y := 4.0+float(terrain.entries[Vector2i(0,1)].elevation)-terrain.datum
		ok = ok and absf(far.position.y-expected_y)<.01
	photos.tick(Vector3(0,4,1000),0)
	await process_frame
	ok = ok and photos.loaded.is_empty()
	print("ULTRA_PHOTO_PACK pass=",ok)
	quit(0 if ok else 1)
