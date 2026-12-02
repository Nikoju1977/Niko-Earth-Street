extends RefCounted
const LIMIT = 8
const GAP = 6.0
const BRAKE = 4.0
const ACCEL = 2.0
const CORRIDOR = 2.0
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
		follower.set_meta("current_speed",0.0)
		follower.visible=false
		box(follower,Vector3(1.7,.6,3.8),Vector3(0,.5,0),Color(.25,.32,.4))
		box(follower,Vector3(1.45,.45,1.8),Vector3(0,1.0,0),Color(.12,.17,.22))
		for x in [-.84,.84]:
			for z in [-1.25,1.25]:
				box(follower,Vector3(.22,.6,.6),Vector3(x,.3,z),Color(.04,.04,.04))
		count+=1
	return count

# Project obstacles onto the local lane tangent.
static func clearance(position: Vector3,forward: Vector3,obstacles: Array) -> float:
	var nearest: float = INF
	for obstacle: Vector3 in obstacles:
		var rel := obstacle-position
		if absf(rel.y)>2.0:continue
		rel.y=0.0
		var ahead := rel.dot(forward)
		if ahead>=0.0 and (rel-forward*ahead).length()<CORRIDOR:
			nearest=minf(nearest,ahead)
	return maxf(0.0,nearest-GAP)

static func tick(tree: SceneTree,observer: Vector3,delta: float) -> int:
	if not observer.is_finite() or not is_finite(delta) or delta<=0.0:return 0
	var dt := minf(delta,.1)
	var cars:=tree.get_nodes_in_group("niko_traffic")
	cars.sort_custom(func(a,b):return a.global_position.distance_squared_to(observer)<b.global_position.distance_squared_to(observer))
	var active: Array[PathFollow3D]=[]
	for car: PathFollow3D in cars:
		var eligible:=active.size()<LIMIT and car.global_position.distance_squared_to(observer)<22500.
		car.visible=eligible
		if eligible:
			active.append(car)
		else:
			car.set_meta("current_speed",0.0)
	var positions: Dictionary={}
	for car in active:positions[car]=car.global_position
	for car in active:
		var route := car.get_parent() as Path3D
		if route==null or route.curve==null:continue
		var length: float=route.curve.get_baked_length()
		var p: Vector3=positions[car]
		var obstacles: Array=[observer]
		for other in active:
			if other!=car:obstacles.append(positions[other])
		if car.progress>=length-.01:
			var start := route.to_global(route.curve.sample_baked(0.0))
			var clear := true
			for obstacle: Vector3 in obstacles:
				if start.distance_to(obstacle)<GAP:clear=false
			car.visible=false
			car.set_meta("current_speed",0.0)
			if clear:car.progress=0.0
			continue
		var ahead_point := route.to_global(route.curve.sample_baked(minf(length,car.progress+1.0)))
		var forward := ahead_point-p
		forward.y=0.0
		if forward.length_squared()<.0001:continue
		forward=forward.normalized()
		var gap := clearance(p,forward,obstacles)
		var target := minf(float(car.get_meta("speed")),sqrt(2.0*BRAKE*gap))
		if p.distance_to(observer)<8.0:target=0.0
		var speed := float(car.get_meta("current_speed",0.0))
		speed=move_toward(speed,target,(BRAKE if target<speed else ACCEL)*dt)
		var travel := minf(speed*dt,gap)
		if travel<speed*dt:speed=travel/dt
		if p.distance_to(observer)<8.0:
			travel=0.0
			speed=0.0
		car.set_meta("current_speed",speed)
		car.progress=minf(length,car.progress+travel)
	return active.size()
