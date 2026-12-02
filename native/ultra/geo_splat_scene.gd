extends RefCounted
const Splats = preload("res://splat_bridge.gd")
const ROOT = "res://assets/"
static func attach(parent: Node3D, env: WorldEnvironment) -> Node3D:
	var path := ROOT+"registration.json"
	if not FileAccess.file_exists(path):
		return null
	var m: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if not m is Dictionary or m.get("version")!=1:
		return null
	var pairs := {"survey.glb":"survey_sha256","survey.source.json":"survey_metadata_sha256","splat/capture.ply":"capture_sha256","splat/splat.json":"capture_metadata_sha256"}
	for file in pairs:
		if not FileAccess.file_exists(ROOT+file) or FileAccess.get_sha256(ROOT+file)!=m.get(pairs[file]):
			return null
	var sm: Variant = JSON.parse_string(FileAccess.get_file_as_string(ROOT+"survey.source.json"))
	var gm: Variant = JSON.parse_string(FileAccess.get_file_as_string(ROOT+"splat/splat.json"))
	if not sm is Dictionary or not gm is Dictionary or not m.get("synthetic") is bool or sm.get("synthetic")!=m.synthetic or gm.get("synthetic")!=m.synthetic:
		return null
	var p: Variant = m.get("position")
	if not p is Array or p.size()!=3:
		return null
	var scale_m := float(m.get("scale",0))
	var yaw := float(m.get("yaw_degrees",NAN))
	var tolerance := float(m.get("tolerance_m",0))
	var rmse := float(m.get("rmse_m",INF))
	var max_error := float(m.get("max_error_m",INF))
	var point := Vector3(float(p[0]),float(p[1]),float(p[2]))
	if not point.is_finite() or not is_finite(yaw) or not is_finite(scale_m) or scale_m<.001 or scale_m>1000 or not is_finite(rmse) or not is_finite(max_error) or tolerance<=0 or tolerance>2 or rmse<0 or rmse>tolerance or max_error>2*tolerance or int(m.get("control_count",0))<3:
		return null
	var holder := Node3D.new()
	holder.name = "RegisteredGaussian"
	holder.position = point
	holder.rotation_degrees.y = yaw
	holder.scale = Vector3.ONE*scale_m
	parent.add_child(holder)
	var count := Splats.attach(holder,env,true)
	if count==0:
		parent.remove_child(holder)
		holder.queue_free()
		return null
	holder.set_meta("points",count)
	holder.set_meta("synthetic",m.synthetic)
	print("ULTRA_REGISTRATION points=",count," rmse=",rmse," synthetic=",m.synthetic)
	return holder
