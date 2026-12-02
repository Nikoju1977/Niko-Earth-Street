extends Node3D
const Walker=preload("res://walker.gd")
var walker: Walker
var car: VehicleBody3D
var was_frozen:=false

func active() -> bool:
	return is_instance_valid(walker)

func exit_car(target: VehicleBody3D) -> bool:
	if active() or not is_instance_valid(target) or target.linear_velocity.length()>1.0 or target.global_basis.y.normalized().dot(Vector3.UP)<.7:return false
	var right:=target.global_basis.x
	right.y=0.0
	right=right.normalized()
	var space:=target.get_world_3d().direct_space_state
	for side in [-1.,1.]:
		var lateral: Vector3=target.global_position+right*2.2*float(side)
		var ray:=PhysicsRayQueryParameters3D.create(lateral+Vector3.UP*2.,lateral-Vector3.UP*2.,1,[target.get_rid()])
		var hit:=space.intersect_ray(ray)
		if hit.is_empty() or Vector3(hit.normal).y<.7:continue
		var point: Vector3=hit.position+Vector3.UP*.04
		if absf(point.y-target.global_position.y)>1.4:continue
		var exclude: Array[RID]=[target.get_rid()]
		var doorway:=PhysicsRayQueryParameters3D.create(target.global_position+Vector3.UP*.55,point+Vector3.UP*1.1,3,exclude)
		if not space.intersect_ray(doorway).is_empty():continue
		var query:=PhysicsShapeQueryParameters3D.new()
		query.shape=Walker.capsule()
		query.transform=Transform3D(Basis.IDENTITY,point+Vector3.UP*Walker.HEIGHT/2.)
		query.collision_mask=3
		if not space.intersect_shape(query,1).is_empty():continue
		was_frozen=target.freeze
		target.engine_force=0.
		target.brake=42.
		target.linear_velocity=Vector3.ZERO
		target.angular_velocity=Vector3.ZERO
		target.freeze=true
		car=target
		walker=Walker.new()
		add_child(walker)
		walker.global_position=point
		walker.facing=target.global_rotation.y
		if target.has_method("pulse_door"):target.call("pulse_door",int(side))
		return true
	return false

func enter_car() -> bool:
	if not active() or not is_instance_valid(car):return false
	if walker.global_position.distance_to(car.global_position)>3.4:return false
	var exclude: Array[RID]=[car.get_rid(),walker.get_rid()]
	var ray:=PhysicsRayQueryParameters3D.create(walker.global_position+Vector3.UP*1.1,car.global_position+Vector3.UP*.55,3,exclude)
	if not car.get_world_3d().direct_space_state.intersect_ray(ray).is_empty():return false
	var target:=car
	var side: int=-1 if target.to_local(walker.global_position).x<0.0 else 1
	clear()
	if target.has_method("pulse_door"):target.call("pulse_door",side)
	return true

func clear() -> void:
	if active():
		remove_child(walker)
		walker.queue_free()
		walker=null
	if is_instance_valid(car):
		car.freeze=was_frozen
		car.brake=0.
	car=null

func _exit_tree() -> void:
	if is_instance_valid(car):car.freeze=was_frozen
