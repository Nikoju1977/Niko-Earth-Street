extends CanvasLayer
# Stationary inspection overlay. No fabricated physical garage location.
var panel: PanelContainer
var condition: Label
var message: Label
var repair_button: Button
var car: VehicleBody3D
var camera: Camera3D
var previous_camera: Transform3D
var previous_pause:=false
var opened:=false
var angle:=0.75
const PALETTE = [Color(.025,.028,.034),Color(.45,.025,.02),Color(.025,.12,.32),Color(.75,.75,.72),Color(.16,.23,.09)]

func _ready() -> void:
	process_mode=Node.PROCESS_MODE_ALWAYS
	layer=10
	panel=PanelContainer.new()
	add_child(panel)
	panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER_RIGHT)
	panel.offset_left=-320
	panel.offset_right=-16
	panel.offset_top=-180
	panel.offset_bottom=180
	var margin:=MarginContainer.new()
	for side in ["left","right","top","bottom"]:margin.add_theme_constant_override("margin_"+side,16)
	panel.add_child(margin)
	var column:=VBoxContainer.new()
	column.add_theme_constant_override("separation",10)
	margin.add_child(column)
	var heading:=Label.new()
	heading.text="NIKO / WORLD GARAGE"
	heading.add_theme_font_size_override("font_size",22)
	column.add_child(heading)
	condition=Label.new()
	condition.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	column.add_child(condition)
	var paint:=OptionButton.new()
	for label in ["Noir carbone","Rouge profond","Bleu nuit","Argent","Vert olive"]:
		paint.add_item(label)
	column.add_child(paint)
	paint.item_selected.connect(select_paint)
	repair_button=Button.new()
	repair_button.text="Réparer le véhicule"
	column.add_child(repair_button)
	repair_button.pressed.connect(repair)
	var rotate:=Button.new()
	rotate.text="Tourner autour du véhicule"
	column.add_child(rotate)
	rotate.pressed.connect(func(): angle+=PI/4.; inspect())
	var close_button:=Button.new()
	close_button.text="Reprendre la route (G / Échap)"
	column.add_child(close_button)
	close_button.pressed.connect(close_garage)
	message=Label.new()
	message.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	column.add_child(message)
	panel.hide()

func show_garage(target: VehicleBody3D,view: Camera3D) -> bool:
	if opened or target==null or view==null or not target.linear_velocity.is_finite() or target.linear_velocity.length()>1.0:return false
	car=target
	camera=view
	previous_camera=view.global_transform
	previous_pause=get_tree().paused
	opened=true
	get_tree().paused=true
	panel.show()
	message.text="Inspection sur place · simulation en pause"
	refresh()
	inspect()
	return true

func inspect() -> void:
	if not opened or not is_instance_valid(car) or not is_instance_valid(camera):return
	var offset:=Vector3(sin(angle)*6.,2.8,cos(angle)*6.)
	camera.look_at_from_position(car.global_position+offset,car.global_position+Vector3.UP*.7,Vector3.UP)

func refresh() -> void:
	if not is_instance_valid(car):return
	var state: Variant=car.get("damage")
	var enabled: bool=bool(car.get("damage_enabled"))
	condition.text="Intégrité : %.0f %%\nImpacts : %d\nPuissance disponible : %.0f %%" % [state.integrity,state.impact_count,state.engine_factor()*100.] if enabled else "Dégâts désactivés dans cette session."
	repair_button.disabled=not enabled

func select_paint(index: int) -> void:
	if not opened or not is_instance_valid(car) or index<0 or index>=PALETTE.size():return
	var changed:=bool(car.call("set_paint",PALETTE[index]))
	message.text="Peinture appliquée." if changed else "Ce modèle ne possède pas de matériau de peinture identifié."

func repair() -> void:
	if not opened or not is_instance_valid(car):return
	message.text="Véhicule restauré." if bool(car.call("repair_damage")) else "Réparation indisponible."
	refresh()

func close_garage() -> void:
	if not opened:return
	if is_instance_valid(camera):camera.global_transform=previous_camera
	panel.hide()
	opened=false
	get_tree().paused=previous_pause
	car=null
	camera=null

func _unhandled_key_input(event: InputEvent) -> void:
	if opened and event is InputEventKey and event.pressed and not event.echo and event.physical_keycode in [KEY_G,KEY_ESCAPE]:
		close_garage()
		get_viewport().set_input_as_handled()
