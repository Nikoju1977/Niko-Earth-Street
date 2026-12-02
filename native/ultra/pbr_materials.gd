extends RefCounted
# Shared triplanar PBR resources; scale is in world metres, independent of UVs.
const ROOT = "res://assets/pbr/"
const SURFACES = {"Terrain":"path","Roads":"asphalt","BuildingWalls":"plaster","RoadConcrete":"concrete","RoadPaving":"paving","RoadGravel":"gravel","RoadEarth":"earth","Sidewalks":"concrete","Kerbs":"concrete"}
# Approximate physical tile repeats (world metres); not measured at each road.
const UV_SCALE = {"asphalt":0.5,"concrete":0.5,"paving":0.43,"gravel":0.435,"earth":0.476,"path":0.33,"plaster":0.33}
static var cache: Dictionary = {}

static func get_material(label: String) -> StandardMaterial3D:
	if cache.has(label):
		return cache[label]
	var albedo := texture(label,"color")
	var normal := texture(label,"normal")
	var rough := texture(label,"roughness")
	if albedo == null or normal == null or rough == null:
		return null
	var mat := StandardMaterial3D.new()
	mat.albedo_texture = albedo
	mat.normal_enabled = true
	mat.normal_texture = normal
	mat.roughness = 1.0
	mat.roughness_texture = rough
	mat.roughness_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_RED
	mat.metallic = 0.0
	mat.uv1_triplanar = true
	mat.uv1_world_triplanar = true
	mat.uv1_scale = Vector3.ONE * float(UV_SCALE.get(label,0.33))
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	mat.texture_repeat = true
	cache[label] = mat
	return mat

static func texture(label: String, kind: String) -> Texture2D:
	var path := ROOT + label + "-" + kind + ".jpg"
	if not ResourceLoader.exists(path):
		return null
	return load(path) as Texture2D

static func apply(root: Node) -> int:
	var count := 0
	if root is MeshInstance3D and SURFACES.has(str(root.name)):
		var mat := get_material(SURFACES[str(root.name)])
		if mat != null:
			root.material_override = mat
			count += 1
	for child in root.get_children():
		count += apply(child)
	return count
