extends SceneTree
const Furniture = preload("res://mapped_furniture.gd")
func _initialize() -> void:
	call_deferred("run_test")
func run_test() -> void:
	var world:=Node3D.new()
	root.add_child(world)
	var rows:Array=[]
	for i in range(20):
		rows.append({"osm_id":i,"kind":"lamp","x":float(i),"y":0.0,"z":0.0,"height_m":6.0})
	rows.append({"osm_id":100,"kind":"signal","x":10.0,"y":0.0,"z":2.0,"height_m":3.5})
	var path:="user://furniture-fixture.json"
	var file:=FileAccess.open(path,FileAccess.WRITE)
	file.store_string(JSON.stringify({"version":1,"objects":rows}))
	file.close()
	var n:=Furniture.apply(world,path,200.0)
	var night:=Furniture.update_lights(self,Vector3.ZERO,true)
	var day:=Furniture.update_lights(self,Vector3.ZERO,false)
	var ok:=n==21 and night==12 and day==0 and get_nodes_in_group("mapped_lamp_light").size()==20
	print("ULTRA_FURNITURE objects=",n," night=",night," day=",day," pass=",ok)
	quit(0 if ok else 1)
