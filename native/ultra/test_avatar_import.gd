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
		for i in range(10):rig.animate(.1,1.2,true,0.)
		ok=ok and is_equal_approx(rig.animation_player.speed_scale,.5)
		rig.animate(.1,3.5,true,0.)
		rig.animate(.1,3.2,true,0.)
		ok=ok and rig.current_clip==&"run"
		rig.animate(.1,2.9,true,0.)
		ok=ok and rig.current_clip==&"walk"
		rig.animate(.1,2.4,false,3.)
		ok=ok and rig.current_clip==&"jump" and is_equal_approx(rig.animation_player.speed_scale,1.)
		ok=ok and rig.play_driver_pose() and rig.current_clip==&"drive"
		var bones:=rig.find_children("*","Skeleton3D",true,false)
		ok=ok and bones.size()>0
		if bones.size()>0:ok=ok and (bones[0] as Skeleton3D).get_bone_count()>=41
	print("ULTRA_AVATAR_IMPORTED clips=5 pass=",ok)
	quit(0 if ok else 1)
