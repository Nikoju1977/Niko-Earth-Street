extends SceneTree
const Traffic=preload("res://mapped_traffic.gd")
func _initialize() -> void:
	call_deferred("run_test")
func run_test() -> void:
	var scene:=Node3D.new()
	root.add_child(scene)
	var rows:Array=[]
	for i in range(12):
		rows.append({"points":[[20,0,i*3],[80,0,i*3]],"speed_mps":5})
	var path:="user://traffic-fixture.json"
	var file:=FileAccess.open(path,FileAccess.WRITE)
	file.store_string(JSON.stringify({"version":1,"routes":rows}))
	file.close()
	var count:=Traffic.apply(scene,path,100.)
	var n:=Traffic.tick(self,Vector3.ZERO,1.)
	var moving:=0
	for car:PathFollow3D in get_nodes_in_group("niko_traffic"):
		if car.visible and car.progress>0.:moving+=1
	var far:=Traffic.tick(self,Vector3(1000,0,1000),1.)
	var ok:=count==12 and n==8 and moving==8 and far==0
	scene.free()
	ok = ok and follow_test()
	print("ULTRA_TRAFFIC routes=",count," active=",n," moving=",moving," pass=",ok)
	quit(0 if ok else 1)

func follow_test() -> bool:
	var scene:=Node3D.new()
	root.add_child(scene)
	var rows:Array=[
		{"points":[[20,0,20],[100,0,20]],"speed_mps":5},
		{"points":[[20,0,20],[100,0,20]],"speed_mps":1},
		{"points":[[100,0,23],[20,0,23]],"speed_mps":5}
	]
	var path:="user://traffic-follow-fixture.json"
	var file:=FileAccess.open(path,FileAccess.WRITE)
	file.store_string(JSON.stringify({"version":1,"routes":rows}))
	file.close()
	var count:=Traffic.apply(scene,path,120.)
	var agents:=get_nodes_in_group("niko_traffic")
	if count!=3 or agents.size()!=3:return false
	var rear:=agents[0] as PathFollow3D
	var lead:=agents[1] as PathFollow3D
	var opposing:=agents[2] as PathFollow3D
	lead.progress=14.0
	var minimum:float=INF
	for i in range(120):
		Traffic.tick(self,Vector3.ZERO,.1)
		minimum=minf(minimum,lead.progress-rear.progress)
	var ok:=minimum>=5.99 and rear.progress>1.0 and opposing.progress>45.0
	var before:=rear.progress
	Traffic.tick(self,rear.global_position,.1)
	ok=ok and is_equal_approx(before,rear.progress) and is_zero_approx(float(rear.get_meta("current_speed")))
	ok=ok and is_equal_approx(Traffic.clearance(Vector3.ZERO,Vector3.RIGHT,[Vector3(10,0,0)]),4.0)
	ok=ok and is_inf(Traffic.clearance(Vector3.ZERO,Vector3.RIGHT,[Vector3(10,0,3)]))
	print("ULTRA_TRAFFIC_FOLLOW min_gap=",minimum," opposing=",opposing.progress," pass=",ok)
	scene.free()
	return ok
