extends RefCounted
# Optional kinematic obstacles on a dedicated layer, not a crash/damage model.
const LAYER = 2
static func attach(agent: Node3D) -> void:
	var body := AnimatableBody3D.new()
	body.name="TrafficObstacle"
	body.sync_to_physics=false
	body.collision_layer=0
	body.collision_mask=0
	body.set_meta("niko_surface","unknown")
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size=Vector3(1.7,1.15,3.8)
	shape.shape=box
	shape.position.y=.6
	body.add_child(shape)
	agent.add_child(body)

static func enabled(agent: Node3D) -> bool:
	var body := agent.get_node_or_null("TrafficObstacle") as AnimatableBody3D
	return body!=null and body.collision_layer==LAYER

static func set_active(agent: Node3D,wanted: bool,observer: Vector3) -> void:
	var body := agent.get_node_or_null("TrafficObstacle") as AnimatableBody3D
	if body==null:return
	# Do not materialize a new obstacle in the player's immediate vicinity.
	var can_enable := body.collision_layer==LAYER or agent.global_position.distance_to(observer)>8.0
	body.collision_layer=LAYER if wanted and can_enable else 0
