extends SceneTree
const Car=preload("res://vehicle.gd")
const Damage=preload("res://vehicle_damage.gd")

func _initialize() -> void:
	call_deferred("run_test")

func run_test() -> void:
	var model:=Damage.new()
	model.advance(.1,1000.,1450.)
	var ok:=is_equal_approx(model.integrity,100.)
	model.advance(.1,14500.,1450.)
	var reduced:=model.integrity
	ok=ok and reduced<100. and model.impact_count==1 and model.engine_factor()<1.0 and model.steering_factor()<1.0
	model.advance(.1,14500.,1450.)
	ok=ok and is_equal_approx(model.integrity,reduced) and not model.repair(5.) and model.repair(0.)
	ok=ok and is_equal_approx(model.integrity,100.)
	var scene:=Node3D.new()
	root.add_child(scene)
	var wall:=StaticBody3D.new()
	var shape:=CollisionShape3D.new()
	var box:=BoxShape3D.new()
	box.size=Vector3(10,4,1)
	shape.shape=box
	wall.add_child(shape)
	wall.position=Vector3(0,0,0)
	scene.add_child(wall)
	var car:=Car.new()
	car.damage_enabled=true
	car.gravity_scale=0.0
	car.position=Vector3(0,0,-12)
	scene.add_child(car)
	await physics_frame
	car.linear_velocity=Vector3(0,0,15)
	for i in range(150):
		await physics_frame
	var physical:=car.damage.impact_count>0 and car.damage.integrity<100.
	var integrity:float=car.damage.integrity
	var peak:float=car.damage.peak_delta_v
	var impacts:int=car.damage.impact_count
	car.linear_velocity=Vector3.ZERO
	car.angular_velocity=Vector3.ZERO
	ok=ok and physical and car.repair_damage() and is_equal_approx(car.damage.integrity,100.)
	print("ULTRA_VEHICLE_DAMAGE physical=",physical," integrity=",integrity," peak=",peak," impacts=",impacts," pass=",ok)
	quit(0 if ok else 1)
