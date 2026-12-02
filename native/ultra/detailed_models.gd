extends RefCounted

# Align an imported body to the existing simulation's +Z forward direction.
# Imported static wheels are hidden; physical wheel nodes remain independent.
static func attach(car: Node3D, fallback: Node3D) -> bool:
	var path := "res://assets/models/muscle-car.glb"
	if not ResourceLoader.exists(path):
		return false
	var scene := load(path) as PackedScene
	if scene == null:
		return false
	var body := scene.instantiate() as Node3D
	if body == null:
		return false
	car.add_child(body)
	var fl := body.find_child("wheel_FL",true,false) as Node3D
	var fr := body.find_child("wheel_FR",true,false) as Node3D
	var rl := body.find_child("wheel_RL",true,false) as Node3D
	var rr := body.find_child("wheel_RR",true,false) as Node3D
	if fl == null or fr == null or rl == null or rr == null:
		body.queue_free()
		return false
	var front := car.to_local((fl.global_position+fr.global_position)/2)
	var rear := car.to_local((rl.global_position+rr.global_position)/2)
	var forward := front-rear
	var wheelbase := Vector2(forward.x,forward.z).length()
	if wheelbase < 1.5 or wheelbase > 4.5:
		body.queue_free()
		return false
	var factor := 2.8/wheelbase
	var heading := atan2(forward.x,forward.z)
	body.rotation.y = -heading
	body.scale = Vector3.ONE*factor
	var midpoint := car.to_local((fl.global_position+fr.global_position+rl.global_position+rr.global_position)/4)
	body.position += Vector3(0,0.38,0)-midpoint
	for wheel in [fl,fr,rl,rr]:
		wheel.visible = false
	fallback.visible = false
	car.set_meta("detail_visual_root",body)
	return true

static func tree_scene(index: int) -> PackedScene:
	var path := "res://assets/models/" + ("plane-tree.glb" if index%2==0 else "scots-pine.glb")
	if not ResourceLoader.exists(path):
		return null
	return load(path) as PackedScene
