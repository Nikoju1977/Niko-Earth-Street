extends SceneTree
const Car = preload("res://vehicle.gd")
const Contact = preload("res://road_contact.gd")
func _initialize() -> void:
	call_deferred("run_test")
func pad(parent: Node3D, label: String, x: float) -> void:
	var mesh := MeshInstance3D.new()
	mesh.name=label
	var shape := BoxMesh.new()
	shape.size=Vector3(20,.4,20)
	mesh.mesh=shape
	mesh.position=Vector3(x,-.2,0)
	parent.add_child(mesh)
	Contact.add_collision(mesh)
func run_test() -> void:
	var scene := Node3D.new()
	root.add_child(scene)
	pad(scene,"Roads",0)
	pad(scene,"RoadGravel",30)
	var a := Car.new()
	a.position=Vector3(0,.8,0)
	scene.add_child(a)
	var b := Car.new()
	b.position=Vector3(30,.8,0)
	scene.add_child(b)
	for i in range(180):
		await physics_frame
	var ok := a.road_surface=="road_generic" and b.road_surface=="gravel"
	var road_wheels := 0
	var gravel_wheels := 0
	for wheel in a.wheels:
		if wheel.is_in_contact() and absf(wheel.wheel_friction_slip-2.4)<.05:
			road_wheels+=1
	for wheel in b.wheels:
		if wheel.is_in_contact() and absf(wheel.wheel_friction_slip-1.45)<.05:
			gravel_wheels+=1
	ok = ok and road_wheels>=2 and gravel_wheels>=2
	print("ULTRA_SURFACE_CONTACT road=",road_wheels," gravel=",gravel_wheels," pass=",ok)
	quit(0 if ok else 1)
