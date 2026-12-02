extends RefCounted
# Distance/visibility policy. Does not claim to free GPU allocations.
const NAMES = ["eco","balanced","ultra"]
const PROFILES = {"eco":[45.0,65.0],"balanced":[100.0,140.0],"ultra":[200.0,260.0]}
var profile := "balanced"
var level := 1
var visible := true
var slow_time := 0.0
var fast_time := 0.0
var sample_time := 0.0
var sample_frames := 0
var fps := 0.0

func set_profile(value: String) -> void:
	if not PROFILES.has(value):
		return
	profile = value
	level = NAMES.find(value)
	slow_time = 0.0
	fast_time = 0.0
	sample_time = 0.0
	sample_frames = 0

func observe(delta: float) -> void:
	if not is_finite(delta) or delta<=0:
		return
	sample_time += delta
	sample_frames += 1
	if sample_time<1.0:
		return
	fps = float(sample_frames)/sample_time
	if fps<24.0:
		slow_time += sample_time
		fast_time = 0.0
	elif fps>45.0:
		fast_time += sample_time
		slow_time = 0.0
	else:
		slow_time = 0.0
		fast_time = 0.0
	if slow_time>=3.0 and level>0:
		level -= 1
		slow_time = 0.0
	if fast_time>=8.0 and level<NAMES.find(profile):
		level += 1
		fast_time = 0.0
	sample_time=0.0
	sample_frames=0

func update_distance(distance_m: float) -> bool:
	if not is_finite(distance_m) or distance_m<0:
		visible=false
		return visible
	var limits: Array = PROFILES[NAMES[level]]
	if visible and distance_m>float(limits[1]):
		visible=false
	elif not visible and distance_m<float(limits[0]):
		visible=true
	return visible

static func distance_to_bounds(point: Vector3, bounds: AABB) -> float:
	var nearest := point.clamp(bounds.position,bounds.end)
	return point.distance_to(nearest)
