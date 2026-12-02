extends RefCounted
const LIMIT = 8
static func box(parent: Node3D,size: Vector3,pos: Vector3,color: Color) -> void:
	var mesh := MeshInstance3D.new()
	var shape := BoxMesh.new()
	shape.size=size
	mesh.mesh=shape
	mesh.position=pos
	var mat:=StandardMaterial3D.new()
	mat.albedo_color=color
	mat.roughness=.45
	mesh.material_override=mat
	parent.add_child(mesh)

static func apply(root: Node3D,path: String,size: float) -> int:
	if not FileAccess.file_exists(path):return 0
	var data: Variant=JSON.parse_string(FileAccess.get_file_as_string(path))
	if not data is Dictionary or data.get("version")!=1 or not data.get("routes") is Array:return 0
	var count:=0
	for row in data.routes:
		if count>=24:break
		if not row is Dictionary or not row.get("points") is Array or row.points.size()<2 or row.points.size()>512:continue
		var speed:=float(row.get("speed_mps",0))
		if not is_finite(speed) or speed<=0 or speed>5:continue
		var points:=PackedVector3Array()
		for q in row.points:
			if not q is Array or q.size()!=3:break
			var p:=Vector3(float(q[0]),float(q[1]),float(q[2]))
			if not p.is_finite() or p.x<0 or p.x>size or p.z<0 or p.z>size:break
			if not points.is_empty() and p.distance_to(points[-1])<.01:break
			points.append(p)
		if points.size()!=row.points.size():continue
		var path_node:=Path3D.new()
		var curve:=Curve3D.new()
		for p in points:curve.add_point(p)
		path_node.curve=curve
		root.add_child(path_node)
		var follower:=PathFollow3D.new()
		follower.loop=false
		follower.rotation_mode=PathFollow3D.ROTATION_ORIENTED
		path_node.add_child(follower)
		follower.add_to_group("niko_traffic")
		follower.set_meta("speed",speed)
		follower.visible=false
		box(follower,Vector3(1.7,.6,3.8),Vector3(0,.5,0),Color(.25,.32,.4))
		box(follower,Vector3(1.45,.45,1.8),Vector3(0,1.0,0),Color(.12,.17,.22))
		for x in [-.84,.84]:
			for z in [-1.25,1.25]:
				box(follower,Vector3(.22,.6,.6),Vector3(x,.3,z),Color(.04,.04,.04))
		count+=1
	return count

static func tick(tree: SceneTree,observer: Vector3,delta: float) -> int:
	var cars:=tree.get_nodes_in_group("niko_traffic")
	cars.sort_custom(func(a,b):return a.global_position.distance_squared_to(observer)<b.global_position.distance_squared_to(observer))
	var active:=0
	for car: PathFollow3D in cars:
		var eligible:=active<LIMIT and car.global_position.distance_squared_to(observer)<22500.
		car.visible=eligible
		if not eligible:continue
		active+=1
		# Visual-only agents: pause close to player; no traffic collision claims.
		if car.global_position.distance_to(observer)<8.:continue
		var route := car.get_parent() as Path3D
		if route == null or route.curve == null:
			continue
		var length: float = route.curve.get_baked_length()
		var next:=car.progress+float(car.get_meta("speed"))*delta
		if next>=length:
			car.visible=false
			car.progress=0.
		else:car.progress=next
	return active
