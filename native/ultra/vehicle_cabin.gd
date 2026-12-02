extends Node3D
# Original lightweight cockpit geometry, not an OEM interior.
const EYE=Vector3(-.38,1.15,-.38)
var wheel: Node3D
var speed_display: Label3D
var brake_display: Label3D
var speed_kmh:=0.0
var steering_visual:=0.0

static func surface(color: Color,rough: float,metal: float=0.) -> StandardMaterial3D:
	var m:=StandardMaterial3D.new()
	m.albedo_color=color
	m.roughness=rough
	m.metallic=metal
	return m

static func block(parent: Node3D,size: Vector3,pos: Vector3,mat: Material) -> MeshInstance3D:
	var mesh:=MeshInstance3D.new()
	var shape:=BoxMesh.new()
	shape.size=size
	mesh.mesh=shape
	mesh.material_override=mat
	mesh.position=pos
	parent.add_child(mesh)
	return mesh

func configure(parent: Node3D,paint: Material) -> void:
	parent.add_child(self)
	var leather:=surface(Color(.08,.065,.055),.83)
	var dash:=surface(Color(.045,.048,.052),.68)
	var metal:=surface(Color(.48,.49,.5),.3,.82)
	var glass:=surface(Color(.5,.68,.77,.13),.18)
	glass.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	glass.cull_mode=BaseMaterial3D.CULL_DISABLED
	for x in [-.38,.38]:
		block(self,Vector3(.54,.13,.52),Vector3(x,.41,-.40),leather)
		var back:=block(self,Vector3(.54,.57,.12),Vector3(x,.72,-.70),leather)
		back.rotation.x=.12
		block(self,Vector3(.25,.16,.13),Vector3(x,1.06,-.73),leather)
	block(self,Vector3(.22,.24,1.20),Vector3(0,.52,-.13),dash)
	block(self,Vector3(1.48,.20,.27),Vector3(0,.88,.57),dash)
	block(self,Vector3(.38,.16,.05),Vector3(-.38,1.01,.44),dash)
	block(self,Vector3(1.46,.40,.025),Vector3(0,1.05,.72),glass)
	block(self,Vector3(1.46,.40,.025),Vector3(0,1.05,-1.02),glass)
	for x in [-.76,.76]:
		for z in [-1.0,.72]:
			block(self,Vector3(.065,.48,.065),Vector3(x,1.05,z),paint)
	wheel=Node3D.new()
	wheel.position=Vector3(-.38,.92,.28)
	add_child(wheel)
	var ring:=MeshInstance3D.new()
	var torus:=TorusMesh.new()
	torus.inner_radius=.128
	torus.outer_radius=.167
	torus.rings=32
	torus.ring_segments=12
	ring.mesh=torus
	ring.rotation.x=PI/2.
	ring.material_override=leather
	wheel.add_child(ring)
	for angle in [0.,TAU/3.,TAU*2./3.]:
		var spoke:=block(wheel,Vector3(.027,.13,.025),Vector3(-sin(angle)*.065,cos(angle)*.065,0),metal)
		spoke.rotation.z=angle
	block(wheel,Vector3(.085,.075,.05),Vector3.ZERO,dash)
	block(self,Vector3(.055,.055,.20),Vector3(-.38,.92,.39),metal)
	speed_display=make_label(Vector3(-.38,1.035,.407),Color(.57,.93,1.),"000 km/h",.0035)
	brake_display=make_label(Vector3(.03,.94,.421),Color(1.,.28,.2),"",.003)

func make_label(pos: Vector3,color: Color,value: String,pixels: float) -> Label3D:
	var label:=Label3D.new()
	label.position=pos
	label.rotation.y=PI
	label.font_size=28
	label.pixel_size=pixels
	label.modulate=color
	label.text=value
	add_child(label)
	return label

func update_instruments(dt: float,velocity: Vector3,steering: float,braking: bool) -> void:
	if not is_finite(dt) or dt<=0. or not velocity.is_finite() or not is_finite(steering):return
	speed_kmh=velocity.length()*3.6
	speed_display.text="%03d km/h" % roundi(speed_kmh)
	brake_display.text="BRAKE" if braking else ""
	steering_visual=move_toward(steering_visual,clampf(-steering*5.5,-2.36,2.36),minf(dt,.1)*9.)
	wheel.rotation.z=steering_visual
