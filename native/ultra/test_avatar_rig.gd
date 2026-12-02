extends SceneTree
const Rig=preload("res://avatar_rig.gd")
func _initialize() -> void:
	call_deferred("run_test")
func run_test() -> void:
	var rig:=Rig.new()
	rig.allow_import=false
	root.add_child(rig)
	var ok:=Rig.locomotion_clip(&"idle",.15,true,0.)==&"idle" and Rig.locomotion_clip(&"walk",.15,true,0.)==&"walk" and Rig.locomotion_clip(&"walk",3.2,true,0.)==&"walk" and Rig.locomotion_clip(&"run",3.2,true,0.)==&"run" and Rig.locomotion_clip(&"run",3.0,true,0.)==&"walk" and is_equal_approx(Rig.target_rate(&"walk",1.2),.5) and is_equal_approx(Rig.target_rate(&"run",4.8),1.) and not rig.imported and rig.find_child("ShavedHead",true,false)!=null and rig.find_child("GlassesBridge",true,false)!=null and rig.find_children("CreamSole","MeshInstance3D",true,false).size()==2 and rig.thighs.size()==2 and rig.knees.size()==2 and rig.shoulders.size()==2 and rig.elbows.size()==2
	for i in range(20):rig.animate(1./60.,2.4,true,0.)
	var pose:=absf(rig.thighs[0].rotation.x)+absf(rig.knees[0].rotation.x)+absf(rig.shoulders[0].rotation.x)
	ok=ok and rig.current_clip==&"walk" and pose>.1
	for i in range(20):rig.animate(1./60.,4.8,true,0.)
	ok=ok and rig.current_clip==&"run"
	rig.animate(.1,2.4,false,3.)
	ok=ok and rig.current_clip==&"jump"
	rig.animate(.1,2.4,false,-3.)
	ok=ok and rig.current_clip==&"fall"
	for i in range(90):rig.animate(1./60.,0.,true,0.)
	ok=ok and rig.current_clip==&"idle" and absf(rig.thighs[0].rotation.x)<.01 and absf(rig.knees[0].rotation.x)<.01
	print("ULTRA_AVATAR states=5 pose=",pose," pass=",ok)
	quit(0 if ok else 1)
