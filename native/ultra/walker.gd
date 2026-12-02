extends CharacterBody3D
const MAX_DISTANCE=80.0
const RADIUS=.32
const HEIGHT=1.76
var facing:=0.0
var avatar: Node3D
var legs: Array[Node3D]=[]
var gait:=0.0

static func capsule() -> CapsuleShape3D:
	var shape:=CapsuleShape3D.new()
	shape.radius=RADIUS
	shape.height=HEIGHT
	return shape

static func piece(parent: Node3D,size: Vector3,pos: Vector3,color: Color) -> MeshInstance3D:
	var mesh:=MeshInstance3D.new()
	var shape:=CapsuleMesh.new()
	shape.radius=minf(size.x,size.z)/2.
	shape.height=maxf(size.y,shape.radius*2.)
	mesh.mesh=shape
	var material:=StandardMaterial3D.new()
	material.albedo_color=color
	material.roughness=.85
	mesh.material_override=material
	mesh.position=pos
	parent.add_child(mesh)
	return mesh

func _ready() -> void:
	collision_layer=4
	collision_mask=3
	floor_snap_length=.25
	floor_max_angle=deg_to_rad(42.)
	var collision:=CollisionShape3D.new()
	collision.shape=capsule()
	collision.position.y=HEIGHT/2.
	add_child(collision)
	avatar=Node3D.new()
	add_child(avatar)
	piece(avatar,Vector3(.28,.31,.28),Vector3(0,1.56,0),Color(.44,.28,.19))
	piece(avatar,Vector3(.42,.60,.30),Vector3(0,1.12,0),Color(.12,.17,.22))
	for x in [-.14,.14]:
		var leg:=Node3D.new()
		leg.position=Vector3(x,.84,0)
		avatar.add_child(leg)
		piece(leg,Vector3(.18,.68,.18),Vector3(0,-.34,0),Color(.12,.13,.15))
		legs.append(leg)
	for x in [-.28,.28]:
		piece(avatar,Vector3(.16,.55,.16),Vector3(x,1.08,0),Color(.15,.19,.23))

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
	if direction.length_squared()>.01 and motion.length_squared()>.01:
		avatar.rotation.y=atan2(direction.x,direction.z)
		gait+=dt*speed*3.0
	else:gait=0.
	for i in range(legs.size()):
		legs[i].rotation.x=sin(gait+PI*i)*.42
