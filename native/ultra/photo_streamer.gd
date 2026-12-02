extends Node3D
const Registration = preload("res://geo_splat_scene.gd")
const ROOT = "res://assets/photo_tiles/"
const LIMITS = [60000,150000,250000]
const COUNTS = [1,2,4]
const RADII = [[45.0,65.0],[100.0,140.0],[200.0,260.0]]
var entries: Dictionary = {}
var loaded: Dictionary = {}
var failed: Dictionary = {}
var env: WorldEnvironment
var total_points := 0
var synthetic := false
var terrain: Node3D
var worker: Thread
var pending_id := ""
var pending_points := 0
var discard_pending := false

func configure(environment: WorldEnvironment, terrain_stream: Node3D = null) -> bool:
	env = environment
	terrain = terrain_stream
	var index_path := ROOT+("pack-index.json" if terrain != null else "index.json")
	if not FileAccess.file_exists(index_path):
		return false
	var index: Variant = JSON.parse_string(FileAccess.get_file_as_string(index_path))
	if not index is Dictionary or index.get("version")!=1 or not index.get("synthetic") is bool:
		return false
	var tiles: Variant = index.get("tiles")
	if not tiles is Array or tiles.is_empty() or tiles.size()>128:
		return false
	var id_pattern := RegEx.new()
	id_pattern.compile("^[a-z0-9_-]{1,32}$")
	var survey_hash := ""
	if terrain == null:
		survey_hash = FileAccess.get_sha256("res://assets/survey.glb")
		if survey_hash.is_empty() or survey_hash!=index.get("survey_sha256"):
			return false
	else:
		if FileAccess.get_sha256("res://assets/world/world.json")!=index.get("world_sha256") or terrain.synthetic!=index.synthetic:
			return false
	var staged: Dictionary = {}
	for row in tiles:
		if not row is Dictionary:
			return false
		var id := str(row.get("id",""))
		if id_pattern.search(id)==null or staged.has(id):
			return false
		var directory := ROOT+id+"/"
		var key := Vector2i.ZERO
		var offset := Vector3.ZERO
		var survey_path := "res://assets/survey.glb"
		if terrain != null:
			var sector: Variant = row.get("sector")
			if not sector is Array or sector.size()!=2:
				return false
			key=Vector2i(int(sector[0]),int(sector[1]))
			if not terrain.entries.has(key):
				return false
			survey_path=terrain.path_for(key)
			survey_hash=FileAccess.get_sha256(survey_path)
			offset=Vector3(key.x*terrain.size_m-terrain.size_m/2,float(terrain.entries[key].elevation)-terrain.datum,key.y*terrain.size_m-terrain.size_m/2)
		var m: Variant = JSON.parse_string(FileAccess.get_file_as_string(directory+"registration.json"))
		var g: Variant = JSON.parse_string(FileAccess.get_file_as_string(directory+"splat.json"))
		if not m is Dictionary or not g is Dictionary or m.get("survey_sha256")!=survey_hash or m.get("synthetic")!=index.synthetic or g.get("synthetic")!=index.synthetic:
			return false
		var p: Variant = m.get("position")
		if not p is Array or p.size()!=3:
			return false
		var center := Vector3(float(p[0]),float(p[1]),float(p[2]))
		var points := int(g.get("points",0))
		var radius := float(row.get("radius_m",0))
		if not center.is_finite() or points<1 or points>250000 or not is_finite(radius) or radius<0 or radius>100:
			return false
		staged[id] = {"center":center+offset,"radius":radius,"points":points,"directory":directory,"sector":key,"offset":offset,"survey":survey_path}
	entries = staged
	synthetic = index.synthetic
	return true

func distance_to_tile(id: String, observer: Vector3) -> float:
	var e: Dictionary = entries[id]
	return maxf(0.0,observer.distance_to(e.center)-float(e.radius))

func tick(observer: Vector3, level: int) -> void:
	if not observer.is_finite():
		return
	level = clampi(level,0,2)
	var order: Array = entries.keys()
	order.sort_custom(func(a,b): return distance_to_tile(a,observer)<distance_to_tile(b,observer))
	var wanted: Dictionary = {}
	var budget := 0
	for id in order:
		if failed.has(id) or (terrain != null and not terrain.loaded.has(entries[id].sector)):
			continue
		var threshold: float = RADII[level][1 if loaded.has(id) or id==pending_id else 0]
		var count := int(entries[id].points)
		if distance_to_tile(id,observer)>threshold or budget+count>LIMITS[level] or wanted.size()>=COUNTS[level]:
			continue
		wanted[id] = true
		budget += count
	for id in loaded.keys():
		if not wanted.has(id):
			var node: Node3D = loaded[id]
			total_points -= int(node.get_meta("points"))
			remove_child(node)
			node.queue_free()
			loaded.erase(id)
	# One worker maximum. Retain its reservation until it exits, even if obsolete.
	if worker != null:
		if not wanted.has(pending_id):
			discard_pending = true
		if worker.is_alive():
			return
		var prepared: Variant = worker.wait_to_finish()
		worker = null
		var id := pending_id
		var discard := discard_pending
		pending_id = ""
		pending_points = 0
		discard_pending = false
		if discard or not wanted.has(id):
			return
		if not prepared is Dictionary or prepared.is_empty():
			failed[id]=true
			return
		prepared["point"] = prepared["point"] + entries[id].offset
		var node := Registration.mount(self,env,prepared)
		if node==null:
			failed[id]=true
			return
		var actual := int(node.get_meta("points",0))
		if actual!=int(entries[id].points) or total_points+actual>LIMITS[level]:
			remove_child(node)
			node.queue_free()
			failed[id]=true
			return
		loaded[id]=node
		total_points+=actual
		return
	for id in order:
		if wanted.has(id) and not loaded.has(id):
			var count := int(entries[id].points)
			if total_points+count>LIMITS[level]:
				continue
			var directory: String = entries[id].directory
			var task := Thread.new()
			var error := task.start(Registration.prepare.bind(directory,directory+"registration.json",entries[id].survey))
			if error!=OK:
				failed[id]=true
				return
			worker=task
			pending_id=id
			pending_points=count
			discard_pending=false
			return

func _exit_tree() -> void:
	# A thread must be joined before its owner is destroyed.
	if worker != null:
		worker.wait_to_finish()
		worker=null
		pending_id=""
		pending_points=0

func release_all() -> void:
	discard_pending=true
	for node in loaded.values():
		remove_child(node)
		node.queue_free()
	loaded.clear()
	total_points=0
