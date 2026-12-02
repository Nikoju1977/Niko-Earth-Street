extends RefCounted
const Splats = preload("res://splat_bridge.gd")
const ROOT = "res://assets/"
static func attach(parent: Node3D, env: WorldEnvironment, directory: String = ROOT+"splat/", registration_path: String = ROOT+"registration.json") -> Node3D:
	return mount(parent,env,prepare(directory,registration_path))

# CPU-only validation and resource decoding. No scene nodes or rendering calls.
static func prepare(directory: String, registration_path: String, survey_path: String = ROOT+"survey.glb") -> Dictionary:
	var path := registration_path
	if not FileAccess.file_exists(path):
		return {}
	var m: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if not m is Dictionary or m.get("version")!=1:
		return {}
	var survey_meta := survey_path.get_basename()+".source.json"
	var pairs := {survey_path:"survey_sha256",survey_meta:"survey_metadata_sha256",directory+"capture.ply":"capture_sha256",directory+"splat.json":"capture_metadata_sha256"}
	for file in pairs:
		if not FileAccess.file_exists(file) or FileAccess.get_sha256(file)!=m.get(pairs[file]):
			return {}
	var sm: Variant = JSON.parse_string(FileAccess.get_file_as_string(survey_meta))
	var gm: Variant = JSON.parse_string(FileAccess.get_file_as_string(directory+"splat.json"))
	if not sm is Dictionary or not gm is Dictionary or not m.get("synthetic") is bool or sm.get("synthetic")!=m.synthetic or gm.get("synthetic")!=m.synthetic:
		return {}
	var p: Variant = m.get("position")
	if not p is Array or p.size()!=3:
		return {}
	var scale_m := float(m.get("scale",0))
	var yaw := float(m.get("yaw_degrees",NAN))
	var tolerance := float(m.get("tolerance_m",0))
	var rmse := float(m.get("rmse_m",INF))
	var max_error := float(m.get("max_error_m",INF))
	var point := Vector3(float(p[0]),float(p[1]),float(p[2]))
	if not point.is_finite() or not is_finite(yaw) or not is_finite(scale_m) or scale_m<.001 or scale_m>1000 or not is_finite(rmse) or not is_finite(max_error) or tolerance<=0 or tolerance>2 or rmse<0 or rmse>tolerance or max_error>2*tolerance or int(m.get("control_count",0))<3:
		return {}
	var expected := int(gm.get("points",0))
	if expected<1 or expected>250000 or gm.get("version")!=1 or gm.get("sha256")!=m.get("capture_sha256"):
		return {}
	var raw := directory+"capture.ply"
	if not ResourceLoader.exists(raw):
		return {}
	var gaussian := ResourceLoader.load(raw,"",ResourceLoader.CACHE_MODE_IGNORE) as Resource
	if gaussian==null or int(gaussian.get("point_count"))!=expected:
		return {}
	return {"point":point,"yaw":yaw,"scale":scale_m,"rmse":rmse,"synthetic":m.synthetic,"metadata":gm,"gaussian":gaussian}

static func mount(parent: Node3D, env: WorldEnvironment, prepared: Dictionary) -> Node3D:
	if prepared.is_empty():
		return null
	var point: Vector3 = prepared.point
	var yaw: float = prepared.yaw
	var scale_m: float = prepared.scale
	var rmse: float = prepared.rmse
	var holder := Node3D.new()
	holder.name = "RegisteredGaussian"
	holder.position = point
	holder.rotation_degrees.y = yaw
	holder.scale = Vector3.ONE*scale_m
	parent.add_child(holder)
	var count := Splats.mount(holder,env,true,prepared.metadata,prepared.gaussian)
	if count==0:
		parent.remove_child(holder)
		holder.queue_free()
		return null
	holder.set_meta("points",count)
	holder.set_meta("synthetic",prepared.synthetic)
	print("ULTRA_REGISTRATION points=",count," rmse=",rmse," synthetic=",prepared.synthetic)
	return holder
