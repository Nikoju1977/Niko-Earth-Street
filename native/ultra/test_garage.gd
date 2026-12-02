extends SceneTree
const Car=preload("res://vehicle.gd")
const Garage=preload("res://garage_ui.gd")
func _initialize() -> void:
	call_deferred("run_test")
func run_test() -> void:
	var scene:=Node3D.new()
	root.add_child(scene)
	var car:=Car.new()
	car.damage_enabled=true
	car.gravity_scale=0.0
	scene.add_child(car)
	var view:=Camera3D.new()
	scene.add_child(view)
	view.position=Vector3(0,4,-8)
	var before:=view.global_transform
	var garage:=Garage.new()
	scene.add_child(garage)
	car.linear_velocity=Vector3(0,0,3)
	var ok:=not garage.show_garage(car,view) and not paused
	car.linear_velocity=Vector3.ZERO
	car.damage.advance(.1,14500.,1450.,Vector3(0,0,-1))
	ok=ok and garage.show_garage(car,view) and paused and garage.panel.visible
	ok=ok and view.global_position.distance_to(before.origin)>1.0
	garage.select_paint(1)
	ok=ok and car.paint_material.albedo_color.is_equal_approx(Garage.PALETTE[1])
	garage.repair()
	ok=ok and is_equal_approx(car.damage.integrity,100.) and car.damage.crush==Vector4.ZERO
	garage.close_garage()
	ok=ok and not paused and not garage.panel.visible and view.global_transform.is_equal_approx(before)
	print("ULTRA_GARAGE paint_repair_resume=",ok," pass=",ok)
	quit(0 if ok else 1)
