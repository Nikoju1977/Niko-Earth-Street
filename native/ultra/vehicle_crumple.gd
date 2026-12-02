extends RefCounted
# Bounded cosmetic deformation in vehicle coordinates. Keep original mesh
# resources intact; never change wheels, collision shapes or other cars.
const VERTEX_BUDGET=100000
var entries: Array[Dictionary]=[]
var vertex_count:=0

func capture(car: Node3D,root: Node3D) -> void:
	if root==null:return
	for node in root.find_children("*","MeshInstance3D",true,false):
		var mesh_node:=node as MeshInstance3D
		if not mesh_node.is_visible_in_tree() or mesh_node.mesh==null or mesh_node.skin!=null:continue
		var mesh: Mesh=mesh_node.mesh
		if mesh is ArrayMesh and (mesh as ArrayMesh).get_blend_shape_count()>0:continue
		var count:=0
		var supported:=true
		for i in range(mesh.get_surface_count()):
			var arrays: Array=mesh.surface_get_arrays(i)
			if arrays.size()!=Mesh.ARRAY_MAX or not arrays[Mesh.ARRAY_VERTEX] is PackedVector3Array:
				supported=false
				break
			if mesh is ArrayMesh and mesh.surface_get_primitive_type(i)!=Mesh.PRIMITIVE_TRIANGLES:
				supported=false
				break
			count+=arrays[Mesh.ARRAY_VERTEX].size()
		if not supported or count==0 or vertex_count+count>VERTEX_BUDGET:continue
		var transform: Transform3D=car.global_transform.affine_inverse()*mesh_node.global_transform
		entries.append({"node":mesh_node,"original":mesh,"transform":transform})
		vertex_count+=count

static func warp(p: Vector3,crush: Vector4) -> Vector3:
	# Positive Z is the front. Weight deformation toward outer panels.
	var front:=smoothstep(1.0,2.25,p.z)
	var rear:=smoothstep(1.0,2.25,-p.z)
	var left:=smoothstep(.35,.91,-p.x)
	var right:=smoothstep(.35,.91,p.x)
	p.z+=-front*crush.x+rear*crush.y
	p.x+=left*crush.z-right*crush.w
	return p

func update(crush: Vector4) -> void:
	for entry in entries:
		var node: MeshInstance3D=entry.node
		if not is_instance_valid(node):continue
		var original: Mesh=entry.original
		if crush==Vector4.ZERO:
			node.mesh=original
			continue
		var transform: Transform3D=entry.transform
		var inverse:=transform.affine_inverse()
		var result:=ArrayMesh.new()
		for i in range(original.get_surface_count()):
			var arrays: Array=original.surface_get_arrays(i)
			var vertices: PackedVector3Array=arrays[Mesh.ARRAY_VERTEX].duplicate()
			for j in range(vertices.size()):
				vertices[j]=inverse*warp(transform*vertices[j],crush)
			arrays[Mesh.ARRAY_VERTEX]=vertices
			# Preserve material and original shading normals/tangents. This is
			# a small visual approximation, not an engineering deformation.
			result.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
			result.surface_set_material(i,original.surface_get_material(i))
		node.mesh=result
