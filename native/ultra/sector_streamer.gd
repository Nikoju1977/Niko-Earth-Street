extends Node3D
# A bounded local pack. No network or procedural substitution.
const PBR = preload("res://pbr_materials.gd")
const Contact = preload("res://road_contact.gd")
const Vegetation = preload("res://mapped_vegetation.gd")
const Furniture = preload("res://mapped_furniture.gd")
const Traffic = preload("res://mapped_traffic.gd")
const MANIFEST = "res://assets/world/world.json"
var size_m := 600.0
var datum := 0.0
var synthetic := false
var entries: Dictionary = {}
var loaded: Dictionary = {}
var pending: Dictionary = {}
var failed: Dictionary = {}
var center := Vector2i.ZERO
var spawn := Vector3.ZERO
var spawn_yaw := 0.0

func configure() -> bool:
	if not FileAccess.file_exists(MANIFEST):
		return false
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(MANIFEST))
	if not parsed is Dictionary or parsed.get("version") != 1:
		return false
	size_m = float(parsed.get("sector_size",0))
	datum = float(parsed.get("datum",0))
	synthetic = bool(parsed.get("synthetic",false))
	if size_m < 200 or size_m > 2000 or not is_finite(datum):
		return false
	for row in parsed.get("sectors",[]):
		var key := Vector2i(int(row.x),int(row.z))
		var expected := "s_%d_%d/survey.glb" % [key.x,key.y]
		if row.path != expected or not is_finite(float(row.elevation)):
			return false
		entries[key] = row
	if not entries.has(Vector2i.ZERO):
		return false
	var root := instantiate_sector(Vector2i.ZERO,load(path_for(Vector2i.ZERO)) as PackedScene)
	if root == null:
		return false
	var marker := root.find_child("VehicleSpawn",true,false) as Node3D
	if marker == null:
		return false
	spawn = marker.global_position
	spawn_yaw = marker.global_rotation.y
	return true

func path_for(key: Vector2i) -> String:
	return "res://assets/world/" + str(entries[key].path)

func key_at(p: Vector3) -> Vector2i:
	return Vector2i(floori((p.x+size_m/2)/size_m),floori((p.z+size_m/2)/size_m))

func instantiate_sector(key: Vector2i, packed: PackedScene) -> Node3D:
	if packed == null:
		return null
	var root := packed.instantiate() as Node3D
	if root == null:
		return null
	root.position = Vector3(key.x*size_m-size_m/2,float(entries[key].elevation)-datum,key.y*size_m-size_m/2)
	add_child(root)
	PBR.apply(root)
	if add_colliders(root) == 0:
		root.queue_free()
		return null
	Vegetation.apply(root,path_for(key).get_base_dir()+"/vegetation.json",size_m)
	Furniture.apply(root,path_for(key).get_base_dir()+"/furniture.json",size_m)
	Traffic.apply(root,path_for(key).get_base_dir()+"/traffic.json",size_m)
	loaded[key] = root
	return root

func add_colliders(node: Node) -> int:
	var count := 0
	if node is MeshInstance3D and node.mesh and not str(node.name).begins_with("Facade") and not str(node.name).begins_with("RoadMarkings"):
		Contact.add_collision(node)
		count += 1
	for child in node.get_children():
		count += add_colliders(child)
	return count

func tick(pos: Vector3) -> void:
	center = key_at(pos)
	for key: Vector2i in pending.keys():
		var path: String = pending[key]
		var status := ResourceLoader.load_threaded_get_status(path)
		if status == ResourceLoader.THREAD_LOAD_LOADED:
			var packed := ResourceLoader.load_threaded_get(path) as PackedScene
			pending.erase(key)
			if distance_from_center(key) <= 1 and instantiate_sector(key,packed) == null:
				failed[key] = true
		elif status == ResourceLoader.THREAD_LOAD_FAILED or status == ResourceLoader.THREAD_LOAD_INVALID_RESOURCE:
			pending.erase(key)
			failed[key] = true
	for key: Vector2i in loaded.keys():
		if distance_from_center(key)>1:
			loaded[key].queue_free()
			loaded.erase(key)
	for dz in range(-1,2):
		for dx in range(-1,2):
			var key := center + Vector2i(dx,dz)
			if not entries.has(key) or loaded.has(key) or pending.has(key) or failed.has(key):
				continue
			if pending.size() >= 2:
				return
			var path := path_for(key)
			if ResourceLoader.load_threaded_request(path,"PackedScene") == OK:
				pending[key] = path
			else:
				failed[key] = true

func distance_from_center(key: Vector2i) -> int:
	return maxi(absi(key.x-center.x),absi(key.y-center.y))

func safe_ahead(pos: Vector3,velocity: Vector3) -> bool:
	if not loaded.has(key_at(pos)):
		return false
	var future := pos + velocity*1.5
	return loaded.has(key_at(future))
