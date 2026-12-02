extends SceneTree
const PBR = preload("res://pbr_materials.gd")
func _initialize() -> void:
	call_deferred("run_test")
func run_test() -> void:
	var scene := Node3D.new()
	root.add_child(scene)
	var used: Dictionary = {}
	var ok := true
	for name in PBR.SURFACES:
		var mesh := MeshInstance3D.new()
		mesh.name=name
		mesh.mesh=BoxMesh.new()
		scene.add_child(mesh)
	var applied := PBR.apply(scene)
	ok = applied==9
	for mesh: MeshInstance3D in scene.get_children():
		var label: String = PBR.SURFACES[str(mesh.name)]
		var material := mesh.material_override as StandardMaterial3D
		if material==null:
			ok=false
			continue
		ok = ok and material.albedo_texture!=null and material.normal_enabled and material.normal_texture!=null and material.roughness_texture!=null
		ok = ok and material.albedo_texture.resource_path.ends_with(label+"-color.jpg")
		ok = ok and material.normal_texture.resource_path.ends_with(label+"-normal.jpg")
		ok = ok and material.roughness_texture.resource_path.ends_with(label+"-roughness.jpg")
		ok = ok and material==PBR.get_material(label) and material.uv1_world_triplanar
		used[material.get_instance_id()]=true
	ok = ok and used.size()==7
	print("ULTRA_ROAD_PBR materials=",applied," pass=",ok)
	quit(0 if ok else 1)
