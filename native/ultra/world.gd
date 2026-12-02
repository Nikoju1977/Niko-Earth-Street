extends Node3D
const Car = preload("res://vehicle.gd")
const Walk = preload("res://walk_session.gd")
const VillageWalk = preload("res://village_walk.gd")
var village_walk: VillageWalk
var village_supported := false
var walk: Walk
var walk_requested:=false
var walk_notice:=0.0
var walk_camera_position:=Vector3.ZERO
var walk_camera_focus:=Vector3.ZERO
const Garage = preload("res://garage_ui.gd")
var garage: Garage
var garage_notice := 0.0
const Contact = preload("res://road_contact.gd")
const Furniture = preload("res://mapped_furniture.gd")
const Vegetation = preload("res://mapped_vegetation.gd")
const Traffic = preload("res://mapped_traffic.gd")
var traffic_active := 0
var traffic_collisions := false
var vehicle_damage := false
var lamp_timer := 0.0
const Scan = preload("res://scan_scene.gd")
const Splats = preload("res://splat_bridge.gd")
const Registration = preload("res://geo_splat_scene.gd")
const Quality = preload("res://photo_quality.gd")
const PhotoStream = preload("res://photo_streamer.gd")
var photo_stream: PhotoStream
var want_photo_stream := false
var want_photo_pack := false
var photo_tick := 0.0
var photo_quality := Quality.new()
var quality_index := 1
var photo_bounds := AABB()
var photo_bounds_valid := false
var registered: Node3D
var smoke_registered := false
var want_registered := false
var splat_points := 0
var smoke_splat := false
var capture_done := false
var world_environment: WorldEnvironment
var scan: Scan
var smoke_scan := false
const Models = preload("res://detailed_models.gd")
var smoke_assets := false
var detailed_trees := 0
const Streamer = preload("res://sector_streamer.gd")
const PBR = preload("res://pbr_materials.gd")
var pbr_applied := 0
var smoke_pbr := false
var stream: Streamer
var smoke_pack := false
var smoke_geo_trees := false
var car: VehicleBody3D
var cam: Camera3D
var hud: Label
var sun: DirectionalLight3D
var environment: Environment
var cockpit := false
var night := false
var surveyed := false
var survey_attribution := ""
var smoke := false
var smoke_survey := false
var elapsed := 0.0
var initial := Vector3.ZERO
var spawn_yaw := 0.0
var smoke_real_sector := false
var spawn := Vector3(0,0.8,-150)
var rng := RandomNumberGenerator.new()

func _ready() -> void:
	traffic_collisions = "--traffic-collisions" in OS.get_cmdline_user_args()
	vehicle_damage = "--vehicle-damage" in OS.get_cmdline_user_args()
	smoke_registered = "--smoke-registered" in OS.get_cmdline_user_args()
	want_registered = smoke_registered or "--registered" in OS.get_cmdline_user_args()
	want_photo_pack = "--photo-pack" in OS.get_cmdline_user_args()
	want_photo_stream = "--photo-stream" in OS.get_cmdline_user_args() or want_photo_pack
	smoke_splat = "--smoke-splat" in OS.get_cmdline_user_args()
	smoke_scan = "--smoke-scan" in OS.get_cmdline_user_args() or smoke_splat
	smoke_assets = "--smoke-assets" in OS.get_cmdline_user_args()
	smoke_pbr = "--smoke-pbr" in OS.get_cmdline_user_args()
	smoke_geo_trees = "--smoke-geo-trees" in OS.get_cmdline_user_args()
	smoke_pack = "--smoke-pack" in OS.get_cmdline_user_args() or smoke_geo_trees
	smoke_real_sector = "--smoke-real-sector" in OS.get_cmdline_user_args()
	smoke_survey = "--smoke-survey" in OS.get_cmdline_user_args() or smoke_pbr or smoke_real_sector or smoke_registered
	smoke = "--smoke" in OS.get_cmdline_user_args() or smoke_survey or smoke_pack or smoke_assets or smoke_scan
	rng.seed = 12345
	lighting()
	if smoke_scan or (not smoke and ("--scan" in OS.get_cmdline_user_args() or "--splat" in OS.get_cmdline_user_args())):
		var scan_candidate := Scan.new()
		add_child(scan_candidate)
		if scan_candidate.configure():
			scan = scan_candidate
			spawn = scan.spawn
			surveyed = true
			if smoke_splat or "--splat" in OS.get_cmdline_user_args():
				splat_points = Splats.attach(scan,world_environment)
				if splat_points == 0:
					push_error("ULTRA_SPLAT missing or incompatible resource")
					get_tree().quit(1)
					return
				scan.visual_root.visible = false
		else:
			remove_child(scan_candidate)
			scan_candidate.queue_free()
			push_error("ULTRA_SCAN invalid bundle")
			get_tree().quit(1)
			return
	if not surveyed and not want_registered and (not want_photo_stream or want_photo_pack) and (not smoke or smoke_pack):
		var candidate := Streamer.new()
		add_child(candidate)
		if candidate.configure():
			stream = candidate
			spawn = candidate.spawn
			spawn_yaw = candidate.spawn_yaw
			surveyed = true
			if smoke_pack:
				spawn.z = candidate.size_m/2-8
		else:
			candidate.queue_free()
	if not surveyed and (not smoke or smoke_survey or want_registered or want_photo_stream):
		surveyed = import_scene()
	if smoke_pack and stream == null:
		push_error("ULTRA_PACK failed import")
		get_tree().quit(1)
	if smoke_survey and not surveyed:
		push_error("ULTRA_SURVEY failed import")
		get_tree().quit(1)
		return
	if want_registered:
		if surveyed:
			registered = Registration.attach(self,world_environment)
		if registered == null:
			push_error("ULTRA_REGISTRATION missing or invalid alignment")
			get_tree().quit(1)
			return
	if want_photo_stream:
		if not surveyed or want_registered or (want_photo_pack and stream==null):
			push_error("ULTRA_PHOTO_STREAM requires matching survey/pack and exclusive mode")
			get_tree().quit(1)
			return
		photo_stream = PhotoStream.new()
		add_child(photo_stream)
		if not photo_stream.configure(world_environment,stream if want_photo_pack else null):
			push_error("ULTRA_PHOTO_STREAM invalid index")
			get_tree().quit(1)
			return
	if registered != null:
		var photo_node := registered.get_node_or_null("NikoGaussianCapture") as Node3D
		if photo_node != null:
			var gaussian: Resource = photo_node.get("gaussian")
			if gaussian != null:
				var local_bounds: AABB = gaussian.get("aabb")
				photo_bounds = photo_node.global_transform * local_bounds
				photo_bounds_valid = true
	if not surveyed:
		test_world()
	car = Car.new()
	car.position = spawn
	car.rotation.y = spawn_yaw
	car.set("automatic_test",smoke)
	car.set("damage_enabled",vehicle_damage)
	add_child(car)
	initial = car.position
	cam = Camera3D.new()
	cam.fov = 70
	cam.far = 2500
	add_child(cam)
	cam.current = true
	var layer := CanvasLayer.new()
	add_child(layer)
	hud = Label.new()
	hud.position = Vector2(18,18)
	hud.add_theme_color_override("font_shadow_color",Color.BLACK)
	hud.add_theme_constant_override("shadow_offset_x",2)
	hud.add_theme_constant_override("shadow_offset_y",2)
	layer.add_child(hud)
	if not smoke:
		garage=Garage.new()
		add_child(garage)
		walk=Walk.new()
		add_child(walk)
		if village_supported:
			village_walk=VillageWalk.new()
			add_child(village_walk)
			village_walk.begin(spawn,spawn_yaw)

func lighting() -> void:
	environment = Environment.new()
	var sky := Sky.new()
	sky.sky_material = ProceduralSkyMaterial.new()
	environment.sky = sky
	environment.background_mode = Environment.BG_SKY
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	environment.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	if RenderingServer.get_current_rendering_method() == "forward_plus":
		environment.sdfgi_enabled = true
		environment.ssao_enabled = true
		environment.ssr_enabled = true
		environment.volumetric_fog_enabled = true
		environment.volumetric_fog_density = 0.002
	world_environment = WorldEnvironment.new()
	world_environment.environment = environment
	add_child(world_environment)
	sun = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-35,-40,0)
	sun.shadow_enabled = true
	sun.light_energy = 1.2
	add_child(sun)

func solid(size: Vector3, p: Vector3, color: Color, collision: bool = true) -> void:
	var mesh := MeshInstance3D.new()
	var shape := BoxMesh.new()
	shape.size = size
	mesh.mesh = shape
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.92
	mesh.material_override = mat
	mesh.position = p
	add_child(mesh)
	if collision:
		mesh.create_trimesh_collision()

func test_world() -> void:
	solid(Vector3(500,1,1000),Vector3(0,-0.55,0),Color(0.19,0.27,0.13))
	solid(Vector3(8,0.1,900),Vector3.ZERO,Color(0.065,0.07,0.075))
	for i in range(-90,90):
		solid(Vector3(0.13,0.008,2.6),Vector3(0,0.056,i*5),Color(0.86,0.86,0.79),false)
	for side in [-1,1]:
		solid(Vector3(0.16,0.008,900),Vector3(side*3.65,0.056,0),Color(0.9,0.9,0.83),false)
		for i in range(12):
			var z := float(i*34-180)
			var x := float(side)*rng.randf_range(14.0,25.0)
			var h := rng.randf_range(3.0,6.0)
			solid(Vector3(7,h,10),Vector3(x,h/2,z),Color(0.48,0.45,0.39))
			solid(Vector3(7.5,0.5,10.5),Vector3(x,h+0.25,z),Color(0.23,0.17,0.14))
	for i in range(90):
		var x := rng.randf_range(30,220)*(-1 if i%2==0 else 1)
		var z := rng.randf_range(-420,420)
		var imported := Models.tree_scene(i)
		if imported != null:
			var model := imported.instantiate() as Node3D
			if model != null:
				model.position = Vector3(x,0,z)
				model.scale = Vector3.ONE*rng.randf_range(0.35,0.65)
				model.rotation.y = rng.randf_range(0,TAU)
				add_child(model)
				detailed_trees += 1
				continue
		var tree := MeshInstance3D.new()
		var cone := CylinderMesh.new()
		cone.top_radius = 0
		cone.bottom_radius = rng.randf_range(1.5,3.5)
		cone.height = rng.randf_range(5,9)
		tree.mesh = cone
		tree.position = Vector3(x,cone.height/2,z)
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color(0.12,0.22,0.09)
		tree.material_override = mat
		add_child(tree)

func import_scene() -> bool:
	if not ResourceLoader.exists("res://assets/survey.glb"):
		return false
	var packed := load("res://assets/survey.glb") as PackedScene
	if not packed:
		return false
	var root := packed.instantiate() as Node3D
	if not root:
		return false
	add_child(root)
	pbr_applied = PBR.apply(root)
	
	var count := add_colliders(root)
	if count == 0:
		root.queue_free()
		return false
	Furniture.apply(root,"res://assets/furniture.json",2000.)
	Traffic.apply(root,"res://assets/traffic.json",2000.)
	var marker := root.find_child("VehicleSpawn",true,false) as Node3D
	if marker:
		spawn = marker.global_position
		spawn_yaw = marker.global_rotation.y
		detailed_trees += Vegetation.apply(root,"res://assets/vegetation.json",2000.)
		var manifest_path := "res://assets/survey.source.json"
		if FileAccess.file_exists(manifest_path):
			var manifest: Variant = JSON.parse_string(FileAccess.get_file_as_string(manifest_path))
			village_supported = VillageWalk.supports(manifest)
			if manifest is Dictionary and not manifest.get("synthetic", true) and manifest.get("map_features",{}).get("license","") == "ODbL-1.0":
				survey_attribution = "© contributeurs OpenStreetMap · openstreetmap.org/copyright"
	else:
		remove_child(root)
		root.queue_free()
		return false
	return true

func add_colliders(node: Node) -> int:
	var total := 0
	if node is MeshInstance3D and node.mesh and not str(node.name).begins_with("Facade") and not str(node.name).begins_with("RoadMarkings"):
		Contact.add_collision(node)
		total += 1
	for child in node.get_children():
		total += add_colliders(child)
	return total

func _unhandled_key_input(event: InputEvent) -> void:
	if not event is InputEventKey or not event.pressed or event.echo:
		return
	match event.physical_keycode:
		KEY_F:
			if walk!=null:walk_requested=true
		KEY_G:
			if walk!=null and walk.active():return
			if garage!=null and not garage.show_garage(car,cam):garage_notice=3.0
		KEY_C: cockpit = not cockpit
		KEY_F6:
			quality_index = (quality_index+1)%3
			photo_quality.set_profile(Quality.NAMES[quality_index])
		KEY_N:
			night = not night
			sun.light_energy = 0.08 if night else 1.2
			sun.rotation_degrees.x = 18 if night else -35
		KEY_R:
			if walk!=null:walk.clear()
			reset_car()
			if village_walk!=null:village_walk.begin(spawn,spawn_yaw)
		KEY_P:
			if vehicle_damage and (walk==null or not walk.active()):car.call("repair_damage")

func reset_car() -> void:
	car.position = spawn
	car.rotation = Vector3(0,spawn_yaw,0)
	car.linear_velocity = Vector3.ZERO
	car.angular_velocity = Vector3.ZERO

func _physics_process(delta: float) -> void:
	if car == null:
		return
	if walk!=null and walk_requested:
		walk_requested=false
		var speed_before_switch := car.linear_velocity.length()
		var switched:=walk.enter_car() if walk.active() else walk.exit_car(car)
		if not switched:walk_notice=3.0
		elif village_walk!=null:village_walk.switched(car.global_position,speed_before_switch,walk.active())
	if walk!=null and walk.active():
		var input:=Vector2(float(Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT))-float(Input.is_physical_key_pressed(KEY_Q) or Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT)),float(Input.is_physical_key_pressed(KEY_Z) or Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP))-float(Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN)))
		walk.walker.walk_step(input,Input.is_physical_key_pressed(KEY_SHIFT),Input.is_physical_key_pressed(KEY_SPACE),delta,car.global_position,walk_position_allowed)
		if walk.walker.global_position.y<car.global_position.y-12.:walk.clear()
		else:update_walk_camera()
	if traffic_collisions:
		car.collision_mask = car.collision_mask | 2
	if village_walk!=null:
		village_walk.tick(car.global_position,walk.active(),walk.walker.global_position if walk.active() else car.global_position)
	traffic_active=Traffic.tick(get_tree(),walk.walker.global_position if walk!=null and walk.active() else car.global_position,delta,night,traffic_collisions)
	elapsed += delta
	if stream != null:
		stream.tick(car.position)
		if not stream.safe_ahead(car.position,car.linear_velocity):
			car.linear_velocity *= maxf(0.0,1.0-delta*8.0)
	if car.position.y < -10:
		if smoke:
			push_error("ULTRA_SMOKE fell below ground")
			get_tree().quit(1)
			return
		if walk!=null:walk.clear()
		reset_car()
	if smoke and elapsed > 7.0:
		var distance := car.position.distance_to(initial)
		var passed := distance > 2.0 and car.position.y > spawn.y-10.0 and car.position.is_finite()
		if smoke_registered:
			passed = passed and registered != null and int(registered.get_meta("points",0))==100 and registered.position.distance_to(Vector3(105,4,65))<.01 and absf(registered.scale.x-1.5)<.01
			print("ULTRA_REGISTERED_DRIVE pass=",passed)
		if smoke_real_sector:
			var forward := Vector3(sin(spawn_yaw),0,cos(spawn_yaw))
			var delta_pos := car.position-initial
			var progress := delta_pos.dot(forward)
			passed = passed and progress > 5.0
			print("ULTRA_REAL_DRIVE progress=",progress," pass=",passed)
		if smoke_splat:
			passed = passed and splat_points == 100
			print("ULTRA_SPLAT points=",splat_points," pass=",passed)
		if smoke_scan:
			passed = passed and scan != null and scan.visual_meshes > 0 and scan.collision_meshes > 0
			print("ULTRA_SCAN visual=",scan.visual_meshes," proxy=",scan.collision_meshes," pass=",passed)
		if smoke_assets:
			passed = passed and bool(car.get("detailed_model")) and detailed_trees > 0
			print("ULTRA_MODELS car=",car.get("detailed_model")," trees=",detailed_trees," pass=",passed)
		if smoke_pbr:
			passed = passed and pbr_applied >= 3
			print("ULTRA_PBR applied=",pbr_applied," pass=",passed)
		if smoke_pack:
			passed = passed and stream != null and stream.key_at(car.position).y == 1
			print("ULTRA_PACK crossed=",passed," loaded=",stream.loaded.size() if stream != null else 0)
		if smoke_geo_trees:
			var mapped_count := get_tree().get_nodes_in_group("mapped_tree").size()
			passed = passed and mapped_count >= 2 and bool(car.get("detailed_model"))
			print("ULTRA_GEO_TREES count=",mapped_count," pass=",passed)
		print("ULTRA_SMOKE distance=",distance," pass=",passed," surveyed=",surveyed)
		get_tree().quit(0 if passed else 1)

func _process(delta: float) -> void:
	if car == null:
		return
	if (smoke_splat or smoke_registered) and elapsed > 2.0 and not capture_done and OS.has_environment("ULTRA_SPLAT_CAPTURE"):
		capture_done = true
		capture_frame()
	if walk!=null and walk.active():
		cam.global_position=walk_camera_position
		if walk_camera_position.distance_squared_to(walk_camera_focus)>.001:
			cam.look_at(walk_camera_focus,Vector3.UP)
	else:
		var target := car.global_position + car.global_basis * (Vector3(0,1.15,0.4) if cockpit else Vector3(0,3,-7))
		cam.global_position = cam.global_position.lerp(target,1.0-exp(-delta*9))
		cam.look_at(car.global_position+car.global_basis*Vector3(0,0.9,10),Vector3.UP)
	lamp_timer+=delta
	if lamp_timer>=0.5:
		lamp_timer=0.0
		Furniture.update_lights(get_tree(),cam.global_position,night)
	if photo_stream != null:
		photo_quality.observe(delta)
		photo_tick += delta
		if photo_tick>=0.5:
			photo_tick=0.0
			photo_stream.tick(cam.global_position,photo_quality.level)
	if registered != null and not smoke:
		photo_quality.observe(delta)
		var distance := Quality.distance_to_bounds(cam.global_position,photo_bounds) if photo_bounds_valid else cam.global_position.distance_to(registered.global_position)
		registered.visible = photo_quality.update_distance(distance)
	hud.text = "NIKO / ULTRA REALITY   %03d km/h\n%s\nZQSD / WASD / flèches · ESPACE frein · C caméra · N nuit · R reset" % [int(car.linear_velocity.length()*3.6),("FUSION SYNTHÉTIQUE" if registered.get_meta("synthetic") else "CAPTURE RECALÉE · points de contrôle déclarés") if registered != null else ("SCAN SYNTHÉTIQUE" if scan.synthetic else "SCAN IMPORTÉ · provenance déclarée") if scan != null else ("PACK SYNTHÉTIQUE" if stream.synthetic else "PACK GÉOGRAPHIQUE · détails estimés") if stream != null else "SCÈNE IMPORTÉE — origine à vérifier" if surveyed else "ZONE DE TEST PROCÉDURALE — PAS UNE CARTE RÉELLE"]

	if registered != null and not smoke:
		hud.text += "\nF6 photo : %s · niveau %s · %.0f FPS · %s" % [photo_quality.profile,Quality.NAMES[photo_quality.level],photo_quality.fps,"visible" if registered.visible else "hors portée"]

	if photo_stream != null:
		hud.text += "\n%s · F6 %s · %d captures · %d gaussiennes" % ["STREAM SYNTHÉTIQUE" if photo_stream.synthetic else "STREAM PHOTO RECALÉ",Quality.NAMES[photo_quality.level],photo_stream.loaded.size(),photo_stream.total_points]

	if village_walk!=null:
		hud.text += "\n"+village_walk.caption(car.global_position,walk.walker.global_position if walk.active() else car.global_position)
	if not survey_attribution.is_empty():
		hud.text += "\n"+survey_attribution
	hud.text += "\nSol : %s · Trafic simulé : %d" % [str(car.get("road_surface")),traffic_active]
	if walk!=null:
		walk_notice=maxf(0.,walk_notice-delta)
		if walk.active():
			hud.text += "\nWORLD WALK · ZQSD / flèches · Maj courir · Espace sauter · F remonter · 80 m max"
		else:hud.text += "\nF sortir du véhicule à l’arrêt"
		if walk_notice>0.:hud.text += "\nTransition impossible : arrêtez-vous ou rapprochez-vous du véhicule."
	if garage!=null:
		hud.text += " · G garage"
		garage_notice=maxf(0.0,garage_notice-delta)
		if garage_notice>0.0:hud.text += "\nArrêtez le véhicule pour ouvrir le garage."
	if traffic_collisions:
		hud.text += " · collisions expérimentales"
	if vehicle_damage:
		var condition: Variant=car.get("damage")
		hud.text += "\nIntégrité : %.0f %% · impacts : %d · P réparation à l’arrêt" % [condition.integrity,condition.impact_count]

func capture_frame() -> void:
	await RenderingServer.frame_post_draw
	var image := get_viewport().get_texture().get_image()
	if image == null or image.is_empty():
		push_error("ULTRA_CAPTURE empty")
		return
	var result := image.save_png(OS.get_environment("ULTRA_SPLAT_CAPTURE"))
	print("ULTRA_CAPTURE result=",result," size=",image.get_size())

func walk_position_allowed(p: Vector3) -> bool:
	return stream==null or stream.loaded.has(stream.key_at(p))

# All direct-space queries run during the physics step, including camera occlusion.
func update_walk_camera() -> void:
	var player:=walk.walker
	walk_camera_focus=player.global_position+Vector3.UP*1.35
	var desired:=walk_camera_focus+Basis(Vector3.UP,player.facing)*Vector3(0,1.2,-4.5)
	var exclude: Array[RID]=[player.get_rid()]
	var ray:=PhysicsRayQueryParameters3D.create(walk_camera_focus,desired,3,exclude)
	var hit:=get_world_3d().direct_space_state.intersect_ray(ray)
	if not hit.is_empty():desired=Vector3(hit.position)+Vector3(hit.normal)*.2
	walk_camera_position=desired
