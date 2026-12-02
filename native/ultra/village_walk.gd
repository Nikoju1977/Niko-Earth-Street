extends Node3D
## Optional micro-route for one verified public map, not a GPS or pathfinding service.
enum Stage { OFF, DRIVE, PARK, WALK, RETURN, DONE }

const PARK_FORWARD := 21.0
const PARK_RADIUS := 5.0
const WALK_RADIUS := 2.8
const STOP_SPEED := 0.8
var stage: Stage = Stage.OFF
var parking := Vector3.ZERO
var lookout := Vector3.ZERO
var marker: MeshInstance3D
var direction := Vector3.FORWARD

static func supports(manifest: Variant) -> bool:
	if not manifest is Dictionary or manifest.get("synthetic", true) or manifest.get("spawn_preference") != "center":
		return false
	var center: Variant = manifest.get("center_wgs84")
	var extent: Variant = manifest.get("extent_m")
	if not center is Dictionary or not extent is Array or extent.size() != 2:
		return false
	return absf(float(center.get("lat",0.0))-47.557725)<0.000001 and absf(float(center.get("lon",0.0))+1.402069)<0.000001 and int(extent[0])==2000 and int(extent[1])==2000

static func meters(a: Vector3, b: Vector3) -> float:
	return Vector2(a.x-b.x,a.z-b.z).length()

func begin(start: Vector3, yaw: float) -> void:
	direction = Vector3(sin(yaw),0,cos(yaw))
	var right := Vector3(direction.z,0,-direction.x)
	parking = start+direction*PARK_FORWARD
	lookout = parking+direction*8.0-right*4.5
	stage = Stage.DRIVE
	if marker==null:
		marker=MeshInstance3D.new()
		var shape := CylinderMesh.new()
		shape.top_radius=.3
		shape.bottom_radius=.55
		shape.height=2.2
		marker.mesh=shape
		var material := StandardMaterial3D.new()
		material.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
		material.albedo_color=Color("#28efcb")
		marker.material_override=material
		add_child(marker)
	marker.position=parking+Vector3.UP*.7
	marker.show()

func tick(driver: Vector3, walking: bool, walker_point: Vector3) -> void:
	match stage:
		Stage.DRIVE, Stage.PARK:
			if not walking:
				stage=Stage.PARK if meters(driver,parking)<=PARK_RADIUS else Stage.DRIVE
		Stage.WALK:
			if walking and meters(walker_point,lookout)<=WALK_RADIUS:
				stage=Stage.RETURN
	if marker!=null:
		marker.visible=stage!=Stage.OFF and stage!=Stage.DONE
		marker.position=(lookout if stage==Stage.WALK else driver if stage==Stage.RETURN else parking)+Vector3.UP*.7

func switched(driver: Vector3, speed: float, walking: bool) -> void:
	if walking and stage in [Stage.DRIVE,Stage.PARK] and speed<=STOP_SPEED and meters(driver,parking)<=PARK_RADIUS:
		stage=Stage.WALK
	elif not walking and stage==Stage.RETURN:
		stage=Stage.DONE
	elif not walking and stage==Stage.WALK:
		stage=Stage.PARK

func caption(driver: Vector3, walker_point: Vector3) -> String:
	match stage:
		Stage.DRIVE:
			return "BALADE DU BOURG  1/4 · Rejoins le repère turquoise : %.0f m" % meters(driver,parking)
		Stage.PARK:
			return "BALADE DU BOURG  2/4 · Arrête-toi, puis F pour descendre"
		Stage.WALK:
			return "BALADE DU BOURG  3/4 · Rejoins le repère à pied : %.0f m" % meters(walker_point,lookout)
		Stage.RETURN:
			return "BALADE DU BOURG  4/4 · Retour à la voiture : %.0f m · F pour remonter" % meters(walker_point,driver)
		Stage.DONE:
			return "BALADE TERMINÉE · Explore librement ou R pour recommencer"
	return ""
