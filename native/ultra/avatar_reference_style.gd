extends RefCounted
# Original procedural geometry based on the visible outfit of a supplied
# reference. No photo, face texture or biometric reconstruction is stored.
const SKIN=Color(.66,.48,.39)
const COAT=Color(.045,.065,.105)
const DENIM=Color(.065,.115,.18)
const SHIRT=Color(.66,.72,.79)
const FRAME=Color(.48,.49,.48)
const SHOE=Color(.025,.027,.035)
const SOLE=Color(.77,.71,.60)

static func mesh(parent: Node3D,label: String,shape: Mesh,pos: Vector3,scale_: Vector3,color: Color,metal: float=0.) -> MeshInstance3D:
	var node:=MeshInstance3D.new()
	node.name=label
	node.mesh=shape
	node.position=pos
	node.scale=scale_
	var mat:=StandardMaterial3D.new()
	mat.albedo_color=color
	mat.roughness=.7
	mat.metallic=metal
	node.material_override=mat
	parent.add_child(node)
	return node

static func ellipsoid(parent: Node3D,label: String,pos: Vector3,size: Vector3,color: Color) -> MeshInstance3D:
	var shape:=SphereMesh.new()
	shape.radius=.5
	shape.height=1.
	shape.radial_segments=24
	shape.rings=12
	return mesh(parent,label,shape,pos,size,color)

static func bar(parent: Node3D,label: String,pos: Vector3,size: Vector3,color: Color,metal: float=0.) -> MeshInstance3D:
	var shape:=BoxMesh.new()
	shape.size=size
	return mesh(parent,label,shape,pos,Vector3.ONE,color,metal)

static func head_and_jacket(hips: Node3D) -> void:
	var head:=Node3D.new()
	head.name="ReferenceHead"
	head.position=Vector3(0,.68,0)
	hips.add_child(head)
	ellipsoid(head,"ShavedHead",Vector3(0,0,0),Vector3(.158,.236,.192),SKIN)
	ellipsoid(head,"Jaw",Vector3(0,-.061,.014),Vector3(.130,.122,.152),SKIN)
	ellipsoid(head,"Nose",Vector3(0,-.008,.099),Vector3(.029,.044,.040),SKIN)
	ellipsoid(head,"Neck",Vector3(0,-.127,0),Vector3(.087,.105,.087),SKIN)
	for sign in [-1.,1.]:
		var suffix: String="L" if sign<0. else "R"
		ellipsoid(head,"Ear"+suffix,Vector3(sign*.081,-.007,0),Vector3(.025,.050,.038),SKIN)
		ellipsoid(head,"Eye"+suffix,Vector3(sign*.033,.013,.087),Vector3(.025,.011,.007),Color(.82,.80,.77))
		ellipsoid(head,"Iris"+suffix,Vector3(sign*.033,.013,.091),Vector3(.009,.009,.006),Color(.16,.14,.12))
		var glasses:=Node3D.new()
		glasses.name="Glasses"+suffix
		glasses.position=Vector3(sign*.034,.012,.102)
		head.add_child(glasses)
		for y in [-.016,.016]:
			bar(glasses,"RimHorizontal",Vector3(0,y,0),Vector3(.057,.0024,.003),FRAME,.55)
		for x in [-.0285,.0285]:
			bar(glasses,"RimVertical",Vector3(x,0,0),Vector3(.0024,.034,.003),FRAME,.55)
		bar(head,"Temple"+suffix,Vector3(sign*.067,.014,.042),Vector3(.0025,.003,.115),FRAME,.55)
	bar(head,"GlassesBridge",Vector3(0,.015,.103),Vector3(.013,.0025,.003),FRAME,.55)
	bar(head,"Mouth",Vector3(0,-.061,.087),Vector3(.032,.003,.003),Color(.37,.23,.22))
	# High collar and glimpse of light shirt; restrained coat details.
	bar(hips,"ShirtOpening",Vector3(0,.465,.156),Vector3(.10,.18,.018),SHIRT)
	for sign in [-1.,1.]:
		var lapel:=bar(hips,"CoatCollar",Vector3(sign*.085,.475,.156),Vector3(.074,.21,.022),COAT)
		lapel.rotation.z=sign*.23
		bar(hips,"Pocket",Vector3(sign*.105,.125,.165),Vector3(.087,.009,.015),Color(.025,.04,.067))
	bar(hips,"CoatSeam",Vector3(0,.20,.176),Vector3(.008,.33,.007),Color(.022,.035,.057))
	for y in [.08,.17,.26,.35]:
		ellipsoid(hips,"CoatButton",Vector3(.026,y,.181),Vector3(.014,.014,.007),Color(.13,.14,.16))

static func footwear(knee: Node3D) -> void:
	var foot:=ellipsoid(knee,"HighTopSneaker",Vector3(0,-.34,.045),Vector3(.165,.165,.253),SHOE)
	bar(knee,"CreamSole",Vector3(0,-.405,.047),Vector3(.165,.026,.253),SOLE)
	ellipsoid(knee,"CreamToe",Vector3(0,-.353,.15),Vector3(.149,.067,.067),SOLE)
	for i in range(4):
		var lace:=bar(knee,"Lace",Vector3(0,-.267-float(i)*.014,.066+float(i)*.014),Vector3(.058,.006,.007),Color(.68,.67,.64))
		lace.rotation.x=-.25
