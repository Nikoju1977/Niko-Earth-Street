extends SceneTree
const Car=preload("res://vehicle.gd")
const Walk=preload("res://walk_session.gd")
func _initialize() -> void:
	call_deferred("run_test")
func barrier(parent: Node3D,x: float) -> StaticBody3D:
	var body:=StaticBody3D.new()
	var collision:=CollisionShape3D.new()
	var shape:=BoxShape3D.new()
	shape.size=Vector3(.25,3,6)
	collision.shape=shape
	body.add_child(collision)
	body.position=Vector3(x,1.5,0)
	parent.add_child(body)
	return body

func run_test() -> void:
	var scene:=Node3D.new()
	root.add_child(scene)
	var floor:=StaticBody3D.new()
	var shape:=CollisionShape3D.new()
	var box:=BoxShape3D.new()
	box.size=Vector3(100,.4,100)
	shape.shape=box
	floor.add_child(shape)
	floor.position.y=-.2
	scene.add_child(floor)
	var car:=Car.new()
	car.gravity_scale=0.0
	car.door_preview_enabled=true
	car.cabin_preview_enabled=true
	car.position=Vector3(0,.8,0)
	scene.add_child(car)
	var session:=Walk.new()
	scene.add_child(session)
	await physics_frame
	await physics_frame
	car.linear_velocity=Vector3(0,0,3)
	var ok:=not session.exit_car(car)
	ok=ok and car.has_preview_cabin()
	if car.cabin==null:
		quit(1)
		return
	car.cabin.update_instruments(.1,Vector3(0,0,10),.3,true)
	ok=ok and is_equal_approx(car.cabin.speed_kmh,36.) and car.cabin.speed_display.text=="036 km/h" and car.cabin.brake_display.text=="BRAKE" and car.cabin.wheel.rotation.z<0.0
	for i in range(10):car.cabin.update_instruments(.1,Vector3.ZERO,0.,false)
	ok=ok and car.cabin.speed_display.text=="000 km/h" and car.cabin.brake_display.text.is_empty() and is_zero_approx(car.cabin.wheel.rotation.z)
	car.linear_velocity=Vector3.ZERO
	var left:=barrier(scene,-1.5)
	var right:=barrier(scene,1.5)
	await physics_frame
	await physics_frame
	ok=ok and not session.exit_car(car) and not car.freeze
	left.queue_free()
	right.queue_free()
	await physics_frame
	await physics_frame
	var exited:=session.exit_car(car)
	ok=ok and exited and car.freeze
	if not exited:
		print("ULTRA_WALK exit=false pass=false")
		quit(1)
		return
	if car.doors==null or not car.visual.visible:
		print("ULTRA_WALK door preview missing")
		quit(1)
		return
	car.doors.advance(.1,false)
	ok=ok and car.doors.hinges.size()==2 and car.doors.angles[0]>.25 and is_zero_approx(car.doors.angles[1])
	ok=ok and car.doors.hinges[0].rotation.y>0.0
	for i in range(20):car.doors.advance(.1,false)
	ok=ok and is_zero_approx(car.doors.angles[0])
	var initial:=session.walker.global_position
	for i in range(120):
		await physics_frame
		session.walker.walk_step(Vector2(0,1),false,false,1./60.,car.global_position)
	var distance:=session.walker.global_position.distance_to(initial)
	ok=ok and distance>3.5 and session.walker.is_on_floor() and not session.enter_car()
	for i in range(120):
		await physics_frame
		session.walker.walk_step(Vector2(0,-1),false,false,1./60.,car.global_position)
	var wall:=barrier(scene,-1.5 if session.walker.global_position.x<0.0 else 1.5)
	await physics_frame
	await physics_frame
	ok=ok and not session.enter_car() and car.freeze
	wall.queue_free()
	await physics_frame
	await physics_frame
	var entered:=session.enter_car()
	ok=ok and entered and not car.freeze and not session.active()
	car.doors.advance(.1,false)
	ok=ok and car.doors.angles[0]>.25
	for i in range(5):car.doors.advance(.1,true)
	ok=ok and is_zero_approx(car.doors.angles[0])
	car.pulse_door(1)
	car.doors.advance(.1,false)
	ok=ok and car.doors.hinges[1].rotation.y<0.0
	car.close_doors()
	ok=ok and is_zero_approx(car.doors.angles[1])
	print("ULTRA_WALK exit=",exited," distance=",distance," entry=",entered," pass=",ok)
	quit(0 if ok else 1)
