extends RefCounted
const ROOT = "res://assets/splat/"
const NODE_SCRIPT = "res://addons/gdgs/runtime/nodes/gaussian_splat_node.gd"
const EFFECT_SCRIPT = "res://addons/gdgs/runtime/compositor/gaussian_compositor_effect.gd"

static func attach(parent: Node3D, env: WorldEnvironment, registered: bool = false, directory: String = ROOT) -> int:
	if not FileAccess.file_exists(directory+"splat.json") or not ResourceLoader.exists(NODE_SCRIPT):
		return 0
	var meta: Variant = JSON.parse_string(FileAccess.get_file_as_string(directory+"splat.json"))
	if not meta is Dictionary or meta.get("version") != 1:
		return 0
	var raw := directory+"capture.ply"
	if not FileAccess.file_exists(raw) or FileAccess.get_sha256(raw)!=meta.get("sha256") or not ResourceLoader.exists(raw):
		return 0
	var expected := int(meta.get("points",0))
	if expected<1 or expected>250000:
		return 0
	var gaussian := ResourceLoader.load(raw,"",ResourceLoader.CACHE_MODE_IGNORE) as Resource
	if gaussian == null or int(gaussian.get("point_count"))!=expected:
		return 0
	return mount(parent,env,registered,meta,gaussian)

# Scene/GPU work stays on the main thread.
static func mount(parent: Node3D, env: WorldEnvironment, registered: bool, meta: Dictionary, gaussian: Resource) -> int:
	var expected := int(meta.get("points",0))
	if gaussian == null or expected<1 or expected>250000 or int(gaussian.get("point_count"))!=expected:
		return 0
	var script := load(NODE_SCRIPT) as GDScript
	if script == null or not script.can_instantiate():
		return 0
	var node := script.new() as Node3D
	if node == null:
		return 0
	var p: Array = [0,0,0] if registered else meta.position
	var r: Array = [0,0,180] if registered else meta.rotation_degrees
	if p.size()!=3 or r.size()!=3:
		node.free()
		return 0
	node.position = Vector3(float(p[0]),float(p[1]),float(p[2]))
	node.rotation_degrees = Vector3(float(r[0]),float(r[1]),float(r[2]))
	node.scale = Vector3.ONE*(1.0 if registered else float(meta.scale))
	if not node.position.is_finite() or not node.rotation.is_finite() or not node.scale.is_finite() or node.scale.x<.001 or node.scale.x>1000:
		node.free()
		return 0
	if RenderingServer.get_current_rendering_method()=="forward_plus" and env.compositor == null:
		var effect_script := load(EFFECT_SCRIPT) as GDScript
		if effect_script==null or not effect_script.can_instantiate():
			node.free()
			return 0
		var effect := effect_script.new() as CompositorEffect
		var compositor := Compositor.new()
		compositor.compositor_effects = [effect]
		env.compositor = compositor
	node.name = "NikoGaussianCapture"
	node.set("gaussian",gaussian)
	parent.add_child(node)
	return expected
