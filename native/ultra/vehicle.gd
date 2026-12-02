extends VehicleBody3D
const Models = preload("res://detailed_models.gd")
const Contact = preload("res://road_contact.gd")
const Damage = preload("res://vehicle_damage.gd")
var damage_enabled := false
var damage := Damage.new()
const Crumple = preload("res://vehicle_crumple.gd")
var crumple := Crumple.new()
var previous_crush := Vector4.ZERO
var paint_material: StandardMaterial3D
var custom_paint: Array[StandardMaterial3D]=[]
var road_surface := "unknown"
var detailed_model := false
var automatic_test := false
var visual: Node3D
const Doors=preload("res://vehicle_doors.gd")
var doors: Doors
var door_preview_enabled:=false
const Cabin=preload("res://vehicle_cabin.gd")
var cabin: Cabin
var cabin_preview_enabled:=false
var wheels: Array[VehicleWheel3D] = []

func material(color: Color, roughness: float, metallic: float = 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = roughness
	m.metallic = metallic
	return m

func box(parent: Node3D, size: Vector3, pos: Vector3, mat: Material) -> void:
	var mesh := MeshInstance3D.new()
	var shape := BoxMesh.new()
	shape.size = size
	mesh.mesh = shape
	mesh.material_override = mat
	mesh.position = pos
	parent.add_child(mesh)

func _ready() -> void:
	mass = 1450.0
	if damage_enabled:
		max_contacts_reported=16
		contact_monitor=true
	continuous_cd = true
	var collider := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(1.82, 0.64, 4.5)
	collider.shape = shape
	collider.position.y = 0.48
	add_child(collider)
	visual = Node3D.new()
	add_child(visual)
	var paint := material(Color(0.025,0.028,0.034),0.25,0.65)
	paint_material=paint
	var glass := material(Color(0.08,0.15,0.2),0.16,0.25)
	var chrome := material(Color(0.66,0.68,0.7),0.22,0.9)
	var rubber := material(Color(0.025,0.025,0.025),0.95)
	if cabin_preview_enabled:
		door_preview_enabled=true
	if door_preview_enabled:
		# Recess the central sill and split the outside into front/rear body sections.
		if cabin_preview_enabled:
			box(visual,Vector3(1.67,.23,4.55),Vector3(0,.285,0),paint)
			box(visual,Vector3(1.67,.40,1.625),Vector3(0,.60,1.4625),paint)
			box(visual,Vector3(1.67,.40,1.545),Vector3(0,.60,-1.5025),paint)
		else:box(visual,Vector3(1.67,.63,4.55),Vector3(0,.49,0),paint)
		for side in [-1.,1.]:
			box(visual,Vector3(.095,.63,1.625),Vector3(side*.8825,.49,1.4625),paint)
			box(visual,Vector3(.095,.63,1.545),Vector3(side*.8825,.49,-1.5025),paint)
		doors=Doors.new()
		doors.configure(visual,paint)
	else:
		box(visual,Vector3(1.86,0.63,4.55),Vector3(0,0.49,0),paint)
	if cabin_preview_enabled:
		cabin=Cabin.new()
		cabin.configure(visual,paint)
	else:box(visual,Vector3(1.57,0.52,1.8),Vector3(0,1.05,-0.15),glass)
	box(visual,Vector3(1.62,0.08,1.65),Vector3(0,1.33,-0.15),paint)
	for z in [-2.26,2.26]:
		box(visual,Vector3(1.78,0.12,0.12),Vector3(0,0.43,z),chrome)
	for x in [-0.86,0.86]:
		for z in [-1.4,1.4]:
			var w := VehicleWheel3D.new()
			w.position = Vector3(x,0.38,z)
			w.wheel_radius = 0.34
			w.wheel_rest_length = 0.22
			w.suspension_travel = 0.2
			w.suspension_stiffness = 28.0
			w.suspension_max_force = 10000.0
			w.damping_compression = 4.4
			w.damping_relaxation = 5.2
			w.wheel_friction_slip = 2.4
			w.use_as_steering = z > 0
			w.use_as_traction = z < 0
			add_child(w)
			wheels.append(w)
			var tire := MeshInstance3D.new()
			var cylinder := CylinderMesh.new()
			cylinder.top_radius = 0.34
			cylinder.bottom_radius = 0.34
			cylinder.height = 0.25
			tire.mesh = cylinder
			tire.rotation.z = PI/2.0
			tire.material_override = rubber
			w.add_child(tire)
			var hub := MeshInstance3D.new()
			var rim := CylinderMesh.new()
			rim.top_radius = 0.21
			rim.bottom_radius = 0.21
			rim.height = 0.26
			hub.mesh = rim
			hub.rotation.z = PI/2.0
			hub.material_override = chrome
			w.add_child(hub)
	detailed_model = Models.attach(self,visual)
	if not detailed_model and ResourceLoader.exists("res://assets/car.glb"):
		var packed := load("res://assets/car.glb") as PackedScene
		if packed:
			visual.visible = false
			var imported:=packed.instantiate() as Node3D
			if imported!=null:
				add_child(imported)
				set_meta("detail_visual_root",imported)
			else:visual.visible=true
	if damage_enabled:
		crumple.capture(self,get_meta("detail_visual_root",visual) as Node3D)

func _physics_process(delta: float) -> void:
	if freeze:
		engine_force=0.0
		steering=0.0
		brake=42.0
		return
	update_surface(delta)
	var throttle := float(Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_Z) or Input.is_physical_key_pressed(KEY_UP))
	var reverse := float(Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN))
	var left := float(Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_Q) or Input.is_physical_key_pressed(KEY_LEFT))
	var right := float(Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT))
	if automatic_test:
		throttle = 1.0
	var speed := linear_velocity.length()
	steering = move_toward(steering,(left-right)*0.43/(1.0+speed*0.035)*(damage.steering_factor() if damage_enabled else 1.0),delta*2.5)
	engine_force = 0.0 if speed > 52.0 else (throttle-reverse)*1050.0*(damage.engine_factor() if damage_enabled else 1.0)
	brake = 42.0 if Input.is_physical_key_pressed(KEY_SPACE) else 0.0

func update_surface(delta: float) -> void:
	var counts: Dictionary = {}
	for wheel in wheels:
		if not wheel.is_in_contact():
			continue
		var body := wheel.get_contact_body()
		var surface := Contact.label(body)
		wheel.wheel_friction_slip = move_toward(wheel.wheel_friction_slip,Contact.slip(body),delta*8.0)
		counts[surface] = int(counts.get(surface,0))+1
	road_surface = "unknown"
	var best := 0
	for surface in counts:
		if int(counts[surface])>best:
			best=int(counts[surface])
			road_surface=surface

func _integrate_forces(state: PhysicsDirectBodyState3D) -> void:
	if not damage_enabled:return
	var impulse := Vector3.ZERO
	for i in range(state.get_contact_count()):
		var contact := state.get_contact_impulse(i)
		if contact.is_finite():
			impulse+=Vector3(contact.x,0.0,contact.z)
	damage.advance(state.step,impulse.length(),mass,state.transform.basis.inverse()*impulse)

func repair_damage() -> bool:
	if not damage_enabled or not damage.repair(linear_velocity.length()):return false
	crumple.update(damage.crush)
	previous_crush=damage.crush
	return true

func _process(_delta: float) -> void:
	if doors!=null:doors.advance(_delta,linear_velocity.length()>1.0)
	if cabin!=null and visual.visible:cabin.update_instruments(_delta,linear_velocity,steering,brake>0.0)
	if damage_enabled and previous_crush!=damage.crush:
		crumple.update(damage.crush)
		previous_crush=damage.crush

func set_paint(color: Color) -> bool:
	if linear_velocity.length()>1.0 or not (is_finite(color.r) and is_finite(color.g) and is_finite(color.b) and is_finite(color.a)):return false
	if visual.visible and paint_material!=null:
		paint_material.albedo_color=color
		return true
	var body:=get_meta("detail_visual_root",null) as Node3D
	if body==null:return false
	if custom_paint.is_empty():
		for node in body.find_children("*","MeshInstance3D",true,false):
			var mesh_node:=node as MeshInstance3D
			if not mesh_node.is_visible_in_tree() or mesh_node.mesh==null:continue
			for i in range(mesh_node.mesh.get_surface_count()):
				var original:=mesh_node.get_active_material(i) as StandardMaterial3D
				if original==null or not original.resource_name.to_lower().contains("paint"):continue
				var copy:=original.duplicate() as StandardMaterial3D
				mesh_node.set_surface_override_material(i,copy)
				custom_paint.append(copy)
	for mat in custom_paint:mat.albedo_color=color
	return not custom_paint.is_empty()

func pulse_door(side: int) -> void:
	if doors==null or not visual.visible or linear_velocity.length()>1.0:return
	doors.trigger(side)

func close_doors() -> void:
	if doors!=null:doors.reset()

func has_preview_cabin() -> bool:
	return cabin!=null and visual.visible

func cockpit_eye() -> Vector3:
	return Cabin.EYE if has_preview_cabin() else Vector3(0,1.15,.4)
