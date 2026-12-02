extends SceneTree
const Traffic=preload("res://mapped_traffic.gd")
const Visual=preload("res://traffic_visual.gd")
func _initialize() -> void:
	call_deferred("run_test")
func run_test() -> void:
	var scene:=Node3D.new()
	root.add_child(scene)
	var rows:Array=[]
	for i in range(6):
		rows.append({"points":[[20,0,i*3],[90,0,i*3]],"speed_mps":5})
	var path:="user://traffic-models.json"
	var file:=FileAccess.open(path,FileAccess.WRITE)
	file.store_string(JSON.stringify({"version":1,"routes":rows}))
	file.close()
	var n:=Traffic.apply(scene,path,100.)
	Traffic.tick(self,Vector3.ZERO,.1,true)
	var details:=0
	var ok:=n==6
	for car:PathFollow3D in get_nodes_in_group("niko_traffic"):
		if car.has_meta("detail_body"):details+=1
		var heads: Array=car.get_meta("head_materials")
		ok=ok and heads.size()==2 and is_equal_approx(heads[0].emission_energy_multiplier,2.0)
		Visual.update_lights(car,false,true)
		var tails: Array=car.get_meta("tail_materials")
		ok=ok and is_zero_approx(heads[0].emission_energy_multiplier) and is_equal_approx(tails[0].emission_energy_multiplier,3.0)
	Traffic.tick(self,Vector3(1000,0,1000),.1,false)
	for car:PathFollow3D in get_nodes_in_group("niko_traffic"):
		ok=ok and not car.has_meta("detail_body") and not car.visible
	ok=ok and details==4
	print("ULTRA_TRAFFIC_MODELS details=",details," pass=",ok)
	quit(0 if ok else 1)
