extends SceneTree
const Policy = preload("res://photo_quality.gd")
func _initialize() -> void:
	var p := Policy.new()
	p.set_profile("balanced")
	var ok := p.update_distance(120.0) and not p.update_distance(141.0) and not p.update_distance(120.0) and p.update_distance(99.0)
	for i in range(90):
		p.observe(0.05)
	ok = ok and p.level==0 and p.fps<24.0 and not p.update_distance(80.0)
	for i in range(600):
		p.observe(1.0/60.0)
	ok = ok and p.level==1 and p.update_distance(80.0)
	p.set_profile("eco")
	for i in range(600):
		p.observe(1.0/60.0)
	ok = ok and p.level==0 and not p.update_distance(INF)
	var bounds := AABB(Vector3(10,0,10),Vector3(10,5,10))
	ok = ok and is_zero_approx(Policy.distance_to_bounds(Vector3(15,2,15),bounds))
	ok = ok and is_equal_approx(Policy.distance_to_bounds(Vector3(25,2,15),bounds),5.0)
	print("ULTRA_QUALITY_POLICY pass=",ok)
	quit(0 if ok else 1)
