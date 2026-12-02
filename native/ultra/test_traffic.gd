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
	print("ULTRA_TRAFFIC routes=",count," active=",n," moving=",moving," pass=",ok)
	quit(0 if ok else 1)
