extends SceneTree
const World = preload("res://world.gd")
const Route = preload("res://village_walk.gd")
const MAIN = preload("res://main.tscn")

func _initialize() -> void:
	call_deferred("run_test")

func press(world: World, keycode: Key) -> void:
	var event := InputEventKey.new()
	event.physical_keycode=keycode
	event.pressed=true
	world._unhandled_key_input(event)

func frames(n: int) -> void:
	for i in range(n):
		await physics_frame

func walk_to(world: World, target: Vector3, radius: float) -> void:
	# Leave the real scene/physics active. Supply movement at the same controller boundary as keys.
	var walker := world.walk.walker
	for i in range(510):
		await physics_frame
		var distance := Route.meters(walker.global_position,target)
		if distance<=radius:return
		var delta := target-walker.global_position
		var rel := Basis(Vector3.UP,walker.facing).inverse()*Vector3(delta.x,0,delta.z).normalized()
		walker.walk_step(Vector2(rel.x,rel.z),false,false,1./60.,world.car.global_position,world.walk_position_allowed)

func run_test() -> void:
	var world := MAIN.instantiate() as World
	root.add_child(world)
	var route := world.village_walk
	if route==null or route.stage!=Route.Stage.DRIVE:
		print("VILLAGE_WALK route missing on verified terrain")
		quit(1)
		return
	await frames(120)
	var car := world.car
	var from := car.global_position
	press(world,KEY_F)
	await frames(3)
	var no_skip := route.stage==Route.Stage.DRIVE
	if world.walk.active():
		press(world,KEY_F)
		await frames(3)
	car.set("automatic_test",true)
	for i in range(600):
		await physics_frame
		if Route.meters(car.global_position,route.parking)<2.7:break
	car.set("automatic_test",false)
	car.linear_velocity=Vector3.ZERO
	car.angular_velocity=Vector3.ZERO
	await frames(2)
	var drove := Route.meters(car.global_position,from)
	var reached := route.stage==Route.Stage.PARK
	press(world,KEY_F)
	await frames(3)
	var exited := world.walk.active() and route.stage==Route.Stage.WALK
	var waypoint := false
	var returned := false
	if exited:
		await walk_to(world,route.lookout,2.4)
		await frames(3)
		waypoint=route.stage==Route.Stage.RETURN
		await walk_to(world,car.global_position,2.35)
		press(world,KEY_F)
		await frames(3)
		returned = route.stage==Route.Stage.DONE and not world.walk.active()
	press(world,KEY_R)
	await frames(3)
	var reset := route.stage==Route.Stage.DRIVE and Route.meters(car.global_position,world.spawn)<1.0
	var ok := no_skip and drove>15.0 and reached and exited and waypoint and returned and reset
	print("VILLAGE_WALK drove_m=%.2f no_skip=%s park=%s exit=%s waypoint=%s returned=%s reset=%s pass=%s" % [drove,no_skip,reached,exited,waypoint,returned,reset,ok])
	quit(0 if ok else 1)
