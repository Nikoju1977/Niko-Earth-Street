extends CharacterBody3D
const MAX_DISTANCE=80.0
const RADIUS=.32
const HEIGHT=1.76
var facing:=0.0
const Rig=preload("res://avatar_rig.gd")
var avatar: Rig

static func capsule() -> CapsuleShape3D:
	var shape:=CapsuleShape3D.new()
	shape.radius=RADIUS
	shape.height=HEIGHT
	return shape

func _ready() -> void:
	collision_layer=4
	collision_mask=3
	floor_snap_length=.25
	floor_max_angle=deg_to_rad(42.)
	var collision:=CollisionShape3D.new()
	collision.shape=capsule()
	collision.position.y=HEIGHT/2.
	add_child(collision)
	avatar=Rig.new()
	add_child(avatar)

func walk_step(input: Vector2,run: bool,jump: bool,dt: float,center: Vector3,allowed: Callable=Callable()) -> void:
	if not is_finite(dt) or dt<=0.0:return
	var move:=input.limit_length(1.)
	var basis:=Basis(Vector3.UP,facing)
	var direction:=basis*Vector3(move.x,0,move.y)
	var speed:=4.8 if run else 2.4
	var motion:=direction*speed
	var future:=global_position+motion*dt
	var radius:=Vector2(future.x-center.x,future.z-center.z).length()
	if radius>MAX_DISTANCE or (allowed.is_valid() and not bool(allowed.call(future))):
		motion=Vector3.ZERO
	velocity.x=motion.x
	velocity.z=motion.z
	if not is_on_floor():velocity.y-=9.81*dt
	elif jump:velocity.y=4.0
	else:velocity.y=0.0
	move_and_slide()
	var actual:=get_real_velocity()
	var horizontal:=Vector2(actual.x,actual.z).length()
	if horizontal>.15:
		avatar.rotation.y=lerp_angle(avatar.rotation.y,atan2(actual.x,actual.z),minf(dt*10.,1.))
	avatar.animate(dt,horizontal,is_on_floor(),velocity.y)
