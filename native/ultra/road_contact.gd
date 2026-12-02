extends RefCounted
# Simulation tuning values, not measured tyre/road friction coefficients.
const SURFACES = {"Roads":"road_generic","RoadConcrete":"concrete","RoadPaving":"paving","RoadGravel":"gravel","RoadEarth":"earth","Sidewalks":"concrete","Kerbs":"concrete"}
const SLIP = {"road_generic":2.4,"concrete":2.3,"paving":1.9,"gravel":1.45,"earth":1.2,"unknown":2.4}
static func add_collision(mesh: MeshInstance3D) -> void:
	var before := mesh.get_children()
	mesh.create_trimesh_collision()
	var label: String = SURFACES.get(str(mesh.name),"unknown")
	for child in mesh.get_children():
		if child is StaticBody3D and not before.has(child):
			child.set_meta("niko_surface",label)

static func label(body: Node3D) -> String:
	if body==null:
		return "unknown"
	var value := str(body.get_meta("niko_surface","unknown"))
	return value if SLIP.has(value) else "unknown"

static func slip(body: Node3D) -> float:
	return float(SLIP[label(body)])
