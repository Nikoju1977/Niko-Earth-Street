extends RefCounted
const MAX_LIGHTS = 12
static var metal: StandardMaterial3D
static var glass: StandardMaterial3D
static var dark: StandardMaterial3D
static func materials() -> void:
	if metal!=null:return
	metal=StandardMaterial3D.new()
	metal.albedo_color=Color(.19,.21,.23)
	metal.metallic=.6
	metal.roughness=.45
	glass=StandardMaterial3D.new()
	glass.albedo_color=Color(.75,.7,.56)
	dark=StandardMaterial3D.new()
	dark.albedo_color=Color(.035,.035,.04)

static func box(parent: Node3D, size: Vector3, pos: Vector3, mat: Material) -> void:
	var mesh := MeshInstance3D.new()
	var shape := BoxMesh.new()
	shape.size=size
	mesh.mesh=shape
	mesh.position=pos
	mesh.material_override=mat
	parent.add_child(mesh)

static func apply(root: Node3D,path: String,size: float) -> int:
	if not FileAccess.file_exists(path):return 0
	var data: Variant=JSON.parse_string(FileAccess.get_file_as_string(path))
	if not data is Dictionary or data.get("version")!=1 or not data.get("objects") is Array:return 0
	materials()
	var count:=0
	var seen: Dictionary={}
	for row in data.objects:
		if count>=128:break
		if not row is Dictionary or not row.get("kind") in ["lamp","signal"]:continue
		var id:=str(row.get("osm_id",""))
		var p:=Vector3(float(row.get("x",NAN)),float(row.get("y",NAN)),float(row.get("z",NAN)))
		var h:=float(row.get("height_m",0))
		if seen.has(id) or not p.is_finite() or not is_finite(h) or h<2 or h>15 or p.x<0 or p.x>size or p.z<0 or p.z>size:continue
		seen[id]=true
		var holder:=Node3D.new()
		holder.position=p
		root.add_child(holder)
		holder.add_to_group("mapped_furniture")
		holder.set_meta("kind",row.kind)
		box(holder,Vector3(.14,h,.14),Vector3(0,h/2,0),metal)
		if row.kind=="lamp":
			box(holder,Vector3(.7,.12,.25),Vector3(.25,h,0),metal)
			box(holder,Vector3(.32,.08,.2),Vector3(.48,h-.08,0),glass)
			var light:=OmniLight3D.new()
			light.position=Vector3(.48,h-.2,0)
			light.light_color=Color(1,.86,.65)
			light.light_energy=2.2
			light.omni_range=14.
			light.shadow_enabled=false
			light.visible=false
			holder.add_child(light)
			light.add_to_group("mapped_lamp_light")
		else:
			# Signal position only; no invented direction or active signal phase.
			box(holder,Vector3(.3,.85,.25),Vector3(0,h-.3,0),dark)
			for i in range(3):
				box(holder,Vector3(.16,.16,.03),Vector3(0,h-.04-i*.24,.14),metal)
		count+=1
	return count

static func update_lights(tree: SceneTree,observer: Vector3,night: bool) -> int:
	var lights:=tree.get_nodes_in_group("mapped_lamp_light")
	lights.sort_custom(func(a,b):return a.global_position.distance_squared_to(observer)<b.global_position.distance_squared_to(observer))
	var active:=0
	for light: OmniLight3D in lights:
		var enabled:=night and active<MAX_LIGHTS and light.global_position.distance_squared_to(observer)<10000.
		light.visible=enabled
		if enabled:active+=1
	return active
