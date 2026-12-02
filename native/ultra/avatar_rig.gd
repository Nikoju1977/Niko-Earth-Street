extends Node3D
# Lightweight articulated fallback, with optional authored skinned GLB.
const MODEL="res://assets/avatar.glb"
const Style=preload("res://avatar_reference_style.gd")
const CLIPS=["idle","walk","run","jump","fall"]
var hips: Node3D
var thighs: Array[Node3D]=[]
var knees: Array[Node3D]=[]
var shoulders: Array[Node3D]=[]
var elbows: Array[Node3D]=[]
var fallback: Node3D
var animation_player: AnimationPlayer
var imported:=false
var allow_import:=true
var phase:=0.0
var blend:=0.0
var gait_mix:=0.0
var playback_rate:=1.0
var current_clip: StringName=&""

static func pivot(parent: Node3D,pos: Vector3) -> Node3D:
	var node:=Node3D.new()
	node.position=pos
	parent.add_child(node)
	return node

static func piece(parent: Node3D,radius: float,height: float,pos: Vector3,color: Color) -> MeshInstance3D:
	var mesh:=MeshInstance3D.new()
	var shape:=CapsuleMesh.new()
	shape.radius=radius
	shape.height=maxf(height,radius*2.)
	mesh.mesh=shape
	var material:=StandardMaterial3D.new()
	material.albedo_color=color
	material.roughness=.85
	mesh.material_override=material
	mesh.position=pos
	parent.add_child(mesh)
	return mesh

func _ready() -> void:
	fallback=pivot(self,Vector3.ZERO)
	hips=pivot(fallback,Vector3(0,.88,0))
	var skin:=Style.SKIN
	var jacket:=Style.COAT
	var pants:=Style.DENIM
	piece(hips,.17,.30,Vector3.ZERO,pants)
	piece(hips,.19,.53,Vector3(0,.30,0),jacket)
	Style.head_and_jacket(hips)
	for sign in [-1.,1.]:
		var thigh:=pivot(hips,Vector3(sign*.12,-.05,0))
		piece(thigh,.095,.43,Vector3(0,-.20,0),pants)
		var knee:=pivot(thigh,Vector3(0,-.40,0))
		piece(knee,.078,.36,Vector3(0,-.17,0),pants)
		Style.footwear(knee)
		thighs.append(thigh)
		knees.append(knee)
		var shoulder:=pivot(hips,Vector3(sign*.23,.47,0))
		piece(shoulder,.075,.29,Vector3(0,-.13,0),jacket)
		var elbow:=pivot(shoulder,Vector3(0,-.27,0))
		piece(elbow,.06,.24,Vector3(0,-.105,0),jacket)
		piece(elbow,.055,.12,Vector3(0,-.255,0),skin)
		shoulders.append(shoulder)
		elbows.append(elbow)
	if allow_import:try_import()

func try_import() -> bool:
	if not ResourceLoader.exists(MODEL):return false
	var source_path: String=MODEL.get_basename()+".source.json"
	if not FileAccess.file_exists(source_path):return false
	var meta: Variant=JSON.parse_string(FileAccess.get_file_as_string(source_path))
	if not meta is Dictionary or meta.get("version")!=1 or meta.get("synthetic",true)!=false:return false
	if meta.get("license") not in ["CC0-1.0","CC-BY-4.0","original-authorized"]:return false
	if str(meta.get("source","")).strip_edges().is_empty():return false
	if meta.get("license")=="CC-BY-4.0" and str(meta.get("attribution","")).strip_edges().is_empty():return false
	# Source file may not be retained in exported PCK; verify in editor/build QA.
	if FileAccess.file_exists(MODEL) and FileAccess.get_sha256(MODEL)!=str(meta.get("sha256","")):return false
	var scene:=load(MODEL) as PackedScene
	if scene==null:return false
	var model:=scene.instantiate() as Node3D
	if model==null:return false
	add_child(model)
	var rigs:=model.find_children("*","Skeleton3D",true,false)
	var players:=model.find_children("*","AnimationPlayer",true,false)
	if rigs.is_empty() or players.size()!=1:
		model.free()
		return false
	var player:=players[0] as AnimationPlayer
	for clip in CLIPS:
		if not player.has_animation(clip):
			model.free()
			return false
	animation_player=player
	for clip in ["idle","walk","run"]:
		animation_player.get_animation(clip).loop_mode=Animation.LOOP_LINEAR
	imported=true
	fallback.hide()
	return true

# Separate enter/leave thresholds avoid flickering at walking/running boundaries.
static func locomotion_clip(previous: StringName,speed: float,grounded: bool,vertical_speed: float) -> StringName:
	if not grounded:return &"jump" if vertical_speed>0.0 else &"fall"
	if speed<=.10 or (previous==&"idle" and speed<.20):return &"idle"
	if speed>=3.4 or (previous==&"run" and speed>3.0):return &"run"
	return &"walk"

static func target_rate(clip: StringName,speed: float) -> float:
	if clip==&"walk":return clampf(speed/2.4,.4,1.5)
	if clip==&"run":return clampf(speed/4.8,.6,1.35)
	return 1.0

func animate(dt: float,speed: float,grounded: bool,vertical_speed: float) -> void:
	if not is_finite(dt) or dt<=0.0 or not is_finite(speed) or not is_finite(vertical_speed):return
	dt=minf(dt,.1)
	speed=maxf(speed,0.)
	var clip:=locomotion_clip(current_clip,speed,grounded,vertical_speed)
	var running:=clip==&"run"
	var stride:=clampf(speed/2.4,0.,1.)
	blend=move_toward(blend,stride,dt*5.)
	gait_mix=move_toward(gait_mix,1.0 if running else 0.0,dt*4.)
	var rate_target:=target_rate(clip,speed)
	playback_rate=move_toward(playback_rate,rate_target,dt*4.)
	if imported:
		if current_clip!=clip:
			animation_player.play(clip,.18 if grounded else .10)
			current_clip=clip
		animation_player.speed_scale=playback_rate if grounded else 1.0
		return
	phase=fposmod(phase+dt*TAU*lerpf(1.25,1.85,gait_mix)*playback_rate*blend,TAU)
	var amplitude: float=lerpf(.38,.64,gait_mix)
	hips.position.y=.88+absf(sin(phase))*.035*blend if grounded else .88
	for i in range(2):
		var wave:=sin(phase+PI*i)
		var thigh_angle:=wave*amplitude*blend
		var knee_angle:=maxf(0.,-wave)*.65*blend
		var arm_angle:=-wave*amplitude*.85*blend
		if not grounded:
			thigh_angle=-.28
			knee_angle=.48
			arm_angle=-.30
		var rate:=minf(dt*12.,1.)
		thighs[i].rotation.x=lerpf(thighs[i].rotation.x,thigh_angle,rate)
		knees[i].rotation.x=lerpf(knees[i].rotation.x,knee_angle,rate)
		shoulders[i].rotation.x=lerpf(shoulders[i].rotation.x,arm_angle,rate)
		elbows[i].rotation.x=lerpf(elbows[i].rotation.x,-.16-.35*blend,rate)
	current_clip=clip

# Optional authored clip; the locomotion contract still requires five clips.
func play_driver_pose() -> bool:
	if not imported or not animation_player.has_animation(&"drive"):return false
	animation_player.get_animation(&"drive").loop_mode=Animation.LOOP_LINEAR
	animation_player.speed_scale=1.0
	animation_player.play(&"drive",.12)
	current_clip=&"drive"
	return true
