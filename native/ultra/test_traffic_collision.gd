extends SceneTree
const Traffic=preload("res://mapped_traffic.gd")
const Obstacle=preload("res://traffic_obstacle.gd")
func _initialize() -> void:
	call_deferred("run_test")
func run_test() -> void:
	var scene:=Node3D.new()
	root.add_child(scene)
	var path:="user://traffic-collision-fixture.json"
	var file:=FileAccess.open(path,FileAccess.WRITE)
	file.store_string(JSON.stringify({"version":1,"routes":[{"points":[[20,0,20],[80,0,20]],"speed_mps":5}]}))
	file.close()
	var n:=Traffic.apply(scene,path,100.)
	var agents:=get_nodes_in_group("niko_traffic")
	if n!=1 or agents.size()!=1:
		quit(1)
		return
	var agent:=agents[0] as PathFollow3D
	Traffic.tick(self,agent.global_position,.1,false,true)
	var ok:=not Obstacle.enabled(agent)
	Traffic.tick(self,Vector3.ZERO,.1,false,true)
	ok=ok and Obstacle.enabled(agent)
	await physics_frame
	await physics_frame
	var player:=CharacterBody3D.new()
	player.collision_layer=1
	player.collision_mask=2
	var shape:=CollisionShape3D.new()
	var box:=BoxShape3D.new()
	box.size=Vector3(.8,.8,.8)
	shape.shape=box
	player.add_child(shape)
	player.position=agent.global_position+Vector3(-8,.6,0)
	scene.add_child(player)
	await physics_frame
	var hit:=player.move_and_collide(Vector3(12,0,0))
	ok=ok and hit!=null
	if hit!=null:
		ok=ok and hit.get_collider()==agent.get_node("TrafficObstacle")
	Traffic.tick(self,Vector3(1000,0,1000),.1,false,true)
	ok=ok and not Obstacle.enabled(agent)
	Traffic.tick(self,Vector3.ZERO,.1,false,false)
	ok=ok and not Obstacle.enabled(agent)
	print("ULTRA_TRAFFIC_COLLISION contact=",hit!=null," pass=",ok)
	quit(0 if ok else 1)
