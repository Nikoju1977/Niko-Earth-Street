extends RefCounted
# Game balance model; impulse / vehicle mass is an equivalent speed change,
# not a measured crash injury, repair bill, or structural simulation.
const THRESHOLD = 1.8
var integrity := 100.0
var peak_delta_v := 0.0
var impact_count := 0
var cooldown := 0.0
var crush := Vector4.ZERO

func advance(dt: float, impulse_ns: float, mass_kg: float,direction: Vector3 = Vector3.ZERO) -> void:
	if not is_finite(dt) or dt<=0.0:return
	cooldown=maxf(0.0,cooldown-dt)
	if not is_finite(impulse_ns) or not is_finite(mass_kg) or mass_kg<=0.0 or impulse_ns<0.0:return
	var dv:=impulse_ns/mass_kg
	if dv<THRESHOLD:return
	peak_delta_v=maxf(peak_delta_v,dv)
	if cooldown>0.0:return
	integrity=clampf(integrity-(dv-THRESHOLD)*4.0,0.0,100.0)
	impact_count+=1
	if direction.is_finite() and direction.length_squared()>.001:
		var amount:=minf(.30,(dv-THRESHOLD)*.018)
		if absf(direction.z)>=absf(direction.x):
			if direction.z<0.0:crush.x=minf(.30,crush.x+amount)
			else:crush.y=minf(.30,crush.y+amount)
		else:
			if direction.x>0.0:crush.z=minf(.20,crush.z+amount)
			else:crush.w=minf(.20,crush.w+amount)
	cooldown=.30

func engine_factor() -> float:
	return lerpf(.35,1.0,integrity/100.0)

func steering_factor() -> float:
	return lerpf(.65,1.0,integrity/100.0)

func repair(speed: float) -> bool:
	if not is_finite(speed) or absf(speed)>1.0:return false
	integrity=100.0
	peak_delta_v=0.0
	impact_count=0
	crush=Vector4.ZERO
	cooldown=0.0
	return true
