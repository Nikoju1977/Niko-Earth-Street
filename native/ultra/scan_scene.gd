extends Node3D
const ROOT = "res://assets/scan/"
var spawn := Vector3.ZERO
var synthetic := false
var visual_root: Node3D
var visual_meshes := 0
var collision_meshes := 0

func configure() -> bool:
	if not FileAccess.file_exists(ROOT+"scan.json"):
		return false
	var meta: Variant = JSON.parse_string(FileAccess.get_file_as_string(ROOT+"scan.json"))
	if not meta is Dictionary or meta.get("version") != 1:
		return false
	if meta.get("kind") not in ["synthetic_fixture","user_declared_photogrammetry"]:
		return false
	synthetic = meta.kind == "synthetic_fixture"
	var xyz: Variant = meta.get("spawn")
	if not xyz is Array or xyz.size()!=3:
		return false
	spawn = Vector3(float(xyz[0]),float(xyz[1]),float(xyz[2]))
	if not spawn.is_finite() or maxf(absf(spawn.x),maxf(absf(spawn.y),absf(spawn.z))) >= 10000:
		return false
	for label in ["visual","collision"]:
		var path: String = ROOT+label+".glb"
		if not ResourceLoader.exists(path) or not FileAccess.file_exists(path):
			return false
		var record: Variant = meta.get(label)
		if not record is Dictionary or FileAccess.get_sha256(path) != record.get("sha256"):
			return false
		var packed := load(path) as PackedScene
		if packed == null:
			return false
		var root := packed.instantiate() as Node3D
		if root == null:
			return false
		add_child(root)
		if label == "visual":
			visual_root = root
			visual_meshes = process_meshes(root,false)
		else:
			collision_meshes = process_meshes(root,true)
			root.visible = false
	return visual_meshes>0 and collision_meshes>0

func process_meshes(node: Node, physics: bool) -> int:
	# Strip imported physics objects: only the proxy is authoritative.
	if node is CollisionObject3D:
		node.collision_layer = 0
		node.collision_mask = 0
	var count := 0
	for child in node.get_children():
		count += process_meshes(child,physics)
	if node is MeshInstance3D and node.mesh:
		var mesh_node := node as MeshInstance3D
		if physics:
			mesh_node.create_trimesh_collision()
		count += 1
	return count
