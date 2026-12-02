extends SceneTree
const Rig=preload("res://avatar_rig.gd")
func _initialize() -> void:
	call_deferred("run_test")
func run_test() -> void:
	var rig:=Rig.new()
	root.add_child(rig)
	var ok:=rig.imported and not rig.fallback.visible
	if ok:
		for clip in ["idle","walk","run","jump","fall"]:
			ok=ok and rig.animation_player.has_animation(clip)
		rig.animate(.1,2.4,true,0.)
		ok=ok and rig.current_clip==&"walk"
		var bones:=rig.find_children("*","Skeleton3D",true,false)
		ok=ok and bones.size()>0
		if bones.size()>0:ok=ok and (bones[0] as Skeleton3D).get_bone_count()>=15
	print("ULTRA_AVATAR_IMPORTED clips=5 pass=",ok)
	quit(0 if ok else 1)
