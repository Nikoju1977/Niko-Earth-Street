extends SceneTree
const Crumple=preload("res://vehicle_crumple.gd")
const Damage=preload("res://vehicle_damage.gd")
func _initialize() -> void:
	call_deferred("run_test")
func run_test() -> void:
	var car:=Node3D.new()
	root.add_child(car)
	var body:=Node3D.new()
	car.add_child(body)
	var mesh:=MeshInstance3D.new()
	var original:=BoxMesh.new()
	original.size=Vector3(1.82,.64,4.5)
	mesh.mesh=original
	body.add_child(mesh)
	var deformation:=Crumple.new()
	deformation.capture(car,body)
	var damage:=Damage.new()
	damage.advance(.1,14500.,1450.,Vector3(0,0,-1))
	var ok:=deformation.vertex_count>0 and damage.crush.x>0. and is_zero_approx(damage.crush.y)
	deformation.update(damage.crush)
	var shortened:=mesh.mesh.get_aabb().size.z
	ok=ok and mesh.mesh!=original and shortened<4.49 and shortened>4.1
	ok=ok and is_equal_approx(original.get_aabb().size.z,4.5)
	ok=ok and damage.repair(0.)
	deformation.update(damage.crush)
	ok=ok and mesh.mesh==original and damage.crush==Vector4.ZERO
	print("ULTRA_CRUMPLE shortened=",shortened," restored=",mesh.mesh==original," pass=",ok)
	quit(0 if ok else 1)
