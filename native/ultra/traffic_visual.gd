extends RefCounted
# Traffic is visual-only. Share source mesh/material resources, and cap detailed
# instances using the global active-agent budget.
const PATH = "res://assets/models/muscle-car.glb"
static var cached: PackedScene
static func attach(agent: Node3D,fallback: Node3D) -> bool:
	if not ResourceLoader.exists(PATH):return false
	if cached==null:cached=load(PATH) as PackedScene
	if cached==null:return false
	var body:=cached.instantiate() as Node3D
	if body==null:return false
	agent.add_child(body)
	var fl:=body.find_child("wheel_FL",true,false) as Node3D
	var fr:=body.find_child("wheel_FR",true,false) as Node3D
	var rl:=body.find_child("wheel_RL",true,false) as Node3D
	var rr:=body.find_child("wheel_RR",true,false) as Node3D
	if fl==null or fr==null or rl==null or rr==null:
		body.free()
		return false
	var front:=agent.to_local((fl.global_position+fr.global_position)/2)
	var rear:=agent.to_local((rl.global_position+rr.global_position)/2)
	var forward:=front-rear
	var wheelbase:=Vector2(forward.x,forward.z).length()
	if wheelbase<1.5 or wheelbase>4.5:
		body.free()
		return false
	# PathFollow3D uses -Z forward by default.
	body.rotation.y=PI-atan2(forward.x,forward.z)
	body.scale=Vector3.ONE*(2.45/wheelbase)
	var midpoint:=agent.to_local((fl.global_position+fr.global_position+rl.global_position+rr.global_position)/4)
	body.position+=Vector3(0,.29,0)-midpoint
	fallback.visible=false
	agent.set_meta("detail_body",body)
	return true

static func release(agent: Node3D,fallback: Node3D) -> void:
	var body: Variant=agent.get_meta("detail_body",null)
	if is_instance_valid(body):
		agent.remove_child(body)
		body.queue_free()
	agent.remove_meta("detail_body")
	fallback.visible=true

static func lamp(parent: Node3D,pos: Vector3,color: Color) -> StandardMaterial3D:
	var mesh:=MeshInstance3D.new()
	var shape:=BoxMesh.new()
	shape.size=Vector3(.22,.10,.045)
	mesh.mesh=shape
	mesh.position=pos
	var mat:=StandardMaterial3D.new()
	mat.albedo_color=color
	mat.emission_enabled=true
	mat.emission=color
	mat.emission_energy_multiplier=0.
	mesh.material_override=mat
	parent.add_child(mesh)
	return mat

static func lights(agent: Node3D) -> void:
	var front:Array[StandardMaterial3D]=[]
	var back:Array[StandardMaterial3D]=[]
	for x in [-.63,.63]:
		front.append(lamp(agent,Vector3(x,.52,-1.89),Color(1.,.94,.76)))
		back.append(lamp(agent,Vector3(x,.52,1.89),Color(.8,.025,.015)))
	agent.set_meta("head_materials",front)
	agent.set_meta("tail_materials",back)

static func update_lights(agent: Node3D,night: bool,braking: bool) -> void:
	for mat: StandardMaterial3D in agent.get_meta("head_materials",[]):
		mat.emission_energy_multiplier=2.0 if night else 0.0
	for mat: StandardMaterial3D in agent.get_meta("tail_materials",[]):
		mat.emission_energy_multiplier=3.0 if braking else (0.6 if night else 0.0)
