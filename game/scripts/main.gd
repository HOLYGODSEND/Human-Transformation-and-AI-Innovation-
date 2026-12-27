extends Control

const TRAIT_NAMES := ["discernment", "craftsmanship", "innovationStewardship"]
const TRAIT_LABELS := {
	"discernment": "Discernment",
	"craftsmanship": "Craftsmanship",
	"innovationStewardship": "Innovation stewardship"
}

var npcs: Array = []
var story: Dictionary = {}
var current_npc: Dictionary = {}
var current_node_id := ""
var traits := {"discernment": 0, "craftsmanship": 0, "innovationStewardship": 0}
var api_url := "http://127.0.0.1:3000"
var session_id := "local-session"
var player_id := "solo-player"
var current_story_text := ""

var story_label: Label
var trait_label: Label
var choices_box: VBoxContainer
var status_label: Label
var reply_button: Button
var http_request: HTTPRequest


func _ready() -> void:
	api_url = OS.get_environment("GAME_API_URL").trim_suffix("/")
	if api_url.is_empty():
		api_url = "http://127.0.0.1:3000"
	var npc_data: Variant = _read_json("res://shared/npcs.json")
	var story_data: Variant = _read_json("res://shared/story.json")
	if not npc_data is Array or not story_data is Dictionary:
		push_error("Shared NPC or story data could not be loaded.")
		return
	npcs = npc_data
	story = story_data
	_build_ui()


func _read_json(path: String) -> Variant:
	if not FileAccess.file_exists(path):
		return null
	var file := FileAccess.open(path, FileAccess.READ)
	if file == null:
		return null
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	return parsed


func _build_ui() -> void:
	var background := ColorRect.new()
	background.color = Color("#101b2b")
	background.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(background)

	var margin := MarginContainer.new()
	margin.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	margin.add_theme_constant_override("margin_left", 28)
	margin.add_theme_constant_override("margin_top", 24)
	margin.add_theme_constant_override("margin_right", 28)
	margin.add_theme_constant_override("margin_bottom", 24)
	add_child(margin)

	var layout := VBoxContainer.new()
	layout.add_theme_constant_override("separation", 14)
	margin.add_child(layout)

	var title := Label.new()
	title.text = "Human Transformation and AI Innovation"
	title.add_theme_font_size_override("font_size", 28)
	layout.add_child(title)

	var intro := Label.new()
	intro.text = "A story about practical craft, wisdom, and responsible innovation."
	intro.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	layout.add_child(intro)

	var npc_row := HBoxContainer.new()
	npc_row.add_theme_constant_override("separation", 10)
	layout.add_child(npc_row)
	for npc in npcs:
		var npc_button := Button.new()
		npc_button.text = npc.displayName
		npc_button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		npc_button.pressed.connect(_on_npc_selected.bind(npc))
		npc_row.add_child(npc_button)

	var panel := PanelContainer.new()
	panel.size_flags_vertical = Control.SIZE_EXPAND_FILL
	layout.add_child(panel)
	var story_margin := MarginContainer.new()
	story_margin.add_theme_constant_override("margin_left", 18)
	story_margin.add_theme_constant_override("margin_top", 18)
	story_margin.add_theme_constant_override("margin_right", 18)
	story_margin.add_theme_constant_override("margin_bottom", 18)
	panel.add_child(story_margin)
	var story_layout := VBoxContainer.new()
	story_layout.add_theme_constant_override("separation", 12)
	story_margin.add_child(story_layout)

	story_label = Label.new()
	story_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	story_label.size_flags_vertical = Control.SIZE_EXPAND_FILL
	story_layout.add_child(story_label)
	choices_box = VBoxContainer.new()
	story_layout.add_child(choices_box)
	reply_button = Button.new()
	reply_button.text = "Ask for a thought (server optional)"
	reply_button.pressed.connect(_request_ai_reply)
	story_layout.add_child(reply_button)

	trait_label = Label.new()
	trait_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	layout.add_child(trait_label)
	status_label = Label.new()
	status_label.text = "Offline story is ready."
	layout.add_child(status_label)
	http_request = HTTPRequest.new()
	add_child(http_request)
	http_request.request_completed.connect(_on_ai_reply)
	_update_traits()


func _on_npc_selected(npc: Dictionary) -> void:
	current_npc = npc
	current_node_id = npc.entryNodeId
	_show_node(current_node_id)


func _show_node(node_id: String) -> void:
	var node: Variant = story.get(node_id)
	if not node is Dictionary or node.npcId != current_npc.get("id", ""):
		status_label.text = "This story node is unavailable."
		return
	current_node_id = node_id
	current_story_text = node.text
	story_label.text = "%s\n\n%s" % [current_npc.displayName, node.text]
	for child in choices_box.get_children():
		child.queue_free()
	for choice in node.choices:
		var button := Button.new()
		button.text = choice.label
		button.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		button.pressed.connect(_choose.bind(choice))
		choices_box.add_child(button)
	reply_button.disabled = current_npc.is_empty()
	status_label.text = "Choose a response. Your traits update as the story unfolds."


func _choose(choice: Dictionary) -> void:
	for trait_name in choice.traitChanges:
		traits[trait_name] = clampi(traits.get(trait_name, 0) + int(choice.traitChanges[trait_name]), -10, 10)
	_update_traits()
	_show_node(choice.nextNodeId)


func _update_traits() -> void:
	var values: Array[String] = []
	for trait_name in TRAIT_NAMES:
		values.append("%s: %d" % [TRAIT_LABELS[trait_name], traits[trait_name]])
	if trait_label != null:
		trait_label.text = "Player traits  •  " + "   |   ".join(values)


func _request_ai_reply() -> void:
	if current_npc.is_empty():
		status_label.text = "Choose a character first."
		return
	var body := {
		"sessionId": session_id,
		"playerId": player_id,
		"npcId": current_npc.id,
		"message": "Respond to this moment in the story: " + current_story_text
	}
	var error := http_request.request(
		api_url + "/ai/npc/reply",
		PackedStringArray(["Content-Type: application/json"]),
		HTTPClient.METHOD_POST,
		JSON.stringify(body)
	)
	if error != OK:
		status_label.text = "Server unavailable; continue with the offline story."


func _on_ai_reply(result: int, response_code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	if result != HTTPRequest.RESULT_SUCCESS or response_code < 200 or response_code >= 300:
		status_label.text = "Server unavailable; continue with the offline story."
		return
	var payload: Variant = JSON.parse_string(body.get_string_from_utf8())
	if payload is Dictionary and payload.has("reply"):
		status_label.text = str(payload.reply)
		if payload.get("offline", false):
			status_label.text += " (offline character response)"
	else:
		status_label.text = "The server returned an invalid response."
