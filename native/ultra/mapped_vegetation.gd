extends RefCounted
const Models = preload("res://detailed_models.gd")

static func mesh_bounds(node: Node, root: Node3D, boxes: Array[AABB]) -> void:
	if node is MeshInstance3D and node.mesh:
		var mesh_node := node as MeshInstance3D
		var relative: Transform3D = root.global_transform.affine_inverse() * mesh_node.global_transform
		boxes.append(relative * mesh_node.get_aabb())
	for child in node.get_children():
		mesh_bounds(child,root,boxes)

static func apply(root: Node3D, path: String, size_m: float) -> int:
	if not FileAccess.file_exists(path):
		return 0
	var data: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if not data is Dictionary or data.get("version") != 1:
		return 0
	var count := 0
	for row in data.get("trees",[]):
		if count >= 128:
			break
		var point := Vector3(float(row.x),float(row.y),float(row.z))
		var height := float(row.height_m)
		if not point.is_finite() or not is_finite(height) or height < 1 or height > 60:
			continue
		if point.x < 0 or point.z < 0 or point.x > size_m or point.z > size_m:
			continue
		var scene := Models.tree_scene(1 if row.model == "conifer" else 0)
		if scene == null:
			continue
		var tree := scene.instantiate() as Node3D
		if tree == null:
			continue
		var holder := Node3D.new()
		holder.name = "MappedTree_%s" % str(row.osm_id)
		root.add_child(holder)
		holder.add_child(tree)
		var boxes: Array[AABB] = []
		mesh_bounds(tree,tree,boxes)
		if boxes.is_empty():
			holder.queue_free()
			continue
		var bounds := boxes[0]
		for box in boxes:
			bounds = bounds.merge(box)
		if bounds.size.y < 0.1:
			holder.queue_free()
			continue
		var scale_factor := height/bounds.size.y
		tree.scale *= scale_factor
		tree.position -= Vector3(bounds.get_center().x,bounds.position.y,bounds.get_center().z)*scale_factor
		holder.position = point
		holder.rotation.y = float(int(row.osm_id)%360)*PI/180.0
		holder.add_to_group("mapped_tree")
		count += 1
	return count
