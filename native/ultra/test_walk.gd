extends SceneTree
const Car=preload("res://vehicle.gd")
const Walk=preload("res://walk_session.gd")
func _initialize() -> void:
	call_deferred("run_test")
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
	car.position=Vector3(0,.8,0)
	scene.add_child(car)
	var session:=Walk.new()
	scene.add_child(session)
	await physics_frame
	await physics_frame
	car.linear_velocity=Vector3(0,0,3)
	var ok:=not session.exit_car(car)
	car.linear_velocity=Vector3.ZERO
	var exited:=session.exit_car(car)
	ok=ok and exited and car.freeze
	if not exited:
		print("ULTRA_WALK exit=false pass=false")
		quit(1)
		return
	var initial:=session.walker.global_position
	for i in range(120):
		await physics_frame
		session.walker.walk_step(Vector2(0,1),false,false,1./60.,car.global_position)
	var distance:=session.walker.global_position.distance_to(initial)
	ok=ok and distance>3.5 and session.walker.is_on_floor() and not session.enter_car()
	for i in range(120):
		await physics_frame
		session.walker.walk_step(Vector2(0,-1),false,false,1./60.,car.global_position)
	var entered:=session.enter_car()
	ok=ok and entered and not car.freeze and not session.active()
	print("ULTRA_WALK exit=",exited," distance=",distance," entry=",entered," pass=",ok)
	quit(0 if ok else 1)
