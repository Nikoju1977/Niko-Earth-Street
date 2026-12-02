extends Node3D
# Cosmetic articulated panels on the procedural body only.
# No collision changes; the safe exit/entry queries remain authoritative.
const OPEN_ANGLE=deg_to_rad(58.0)
const SPEED=3.0
const HOLD=0.45
var hinges: Array[Node3D]=[]
var angles: Array[float]=[0.0,0.0]
var remaining: Array[float]=[0.0,0.0]

func configure(parent: Node3D,paint: Material) -> void:
	parent.add_child(self)
	for side in [-1,1]:
		var hinge:=Node3D.new()
		hinge.position=Vector3(float(side)*.89,.52,.65)
		add_child(hinge)
		hinges.append(hinge)
		var panel:=MeshInstance3D.new()
		var shape:=BoxMesh.new()
		shape.size=Vector3(.08,.57,1.38)
		panel.mesh=shape
		panel.material_override=paint
		panel.position.z=-.69
		hinge.add_child(panel)
		var handle:=MeshInstance3D.new()
		var grip:=BoxMesh.new()
		grip.size=Vector3(.04,.035,.18)
		handle.mesh=grip
		var chrome:=StandardMaterial3D.new()
		chrome.albedo_color=Color(.62,.64,.67)
		chrome.metallic=.9
		chrome.roughness=.24
		handle.material_override=chrome
		handle.position=Vector3(float(side)*.057,.18,-1.10)
		hinge.add_child(handle)

func trigger(side: int) -> void:
	if side!= -1 and side!=1:return
	var index:=0 if side<0 else 1
	remaining[index]=HOLD+OPEN_ANGLE/SPEED

func reset() -> void:
	for i in range(hinges.size()):
		angles[i]=0.0
		remaining[i]=0.0
		hinges[i].rotation.y=0.0

func advance(dt: float,moving: bool) -> void:
	if not is_finite(dt) or dt<=0.0:return
	dt=minf(dt,.1)
	for i in range(hinges.size()):
		if moving:remaining[i]=0.0
		else:remaining[i]=maxf(0.0,remaining[i]-dt)
		angles[i]=move_toward(angles[i],OPEN_ANGLE if remaining[i]>0.0 else 0.0,dt*SPEED)
		# The panel extends toward -Z; positive yaw opens the left door.
		hinges[i].rotation.y=angles[i] if i==0 else -angles[i]
