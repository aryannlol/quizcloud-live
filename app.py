import json
import os
import random
import time
from pathlib import Path
from uuid import uuid4

from flask import Flask, jsonify, request, send_from_directory


BASE_DIR = Path(__file__).resolve().parent
QUESTIONS = json.loads((BASE_DIR / "data" / "questions.json").read_text(encoding="utf-8"))
RESULTS_PATH = BASE_DIR / "data" / "results.json"
FEEDBACK_DURATION = 1.5
MIN_PLAYERS_TO_START = 1
MAX_PLAYERS_PER_ROOM = 50
JOIN_RATE_LIMIT_COUNT = 8
JOIN_RATE_LIMIT_WINDOW_SEC = 20

app = Flask(__name__, static_folder=".", static_url_path="")
rooms = {}
join_attempts = {}


@app.after_request
def disable_cache(response):
    # Prevent stale frontend bundles from overriding latest room-state logic.
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    response.headers["Pragma"] = "no-cache"
    response.headers["Expires"] = "0"
    return response


def generate_room_code():
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    while True:
        code = "".join(random.choice(alphabet) for _ in range(6))
        if code not in rooms:
            return code


def save_result(room):
    if not RESULTS_PATH.exists():
        RESULTS_PATH.write_text("[]", encoding="utf-8")

    current = json.loads(RESULTS_PATH.read_text(encoding="utf-8"))
    players = sorted(room["players"].values(), key=lambda item: (-item["score"], item.get("completedAt") or float('inf'), item["name"].lower()))
    current.append(
        {
            "roomCode": room["code"],
            "quizTitle": room["quizTitle"],
            "finishedAt": int(time.time()),
            "players": players,
        }
    )
    RESULTS_PATH.write_text(json.dumps(current, indent=2), encoding="utf-8")


def ordered_players(room):
    return sorted(room["players"].values(), key=lambda item: (-item["score"], item.get("completedAt") or float('inf'), item["name"].lower()))


def build_player(player_id, name, role):
    player = {
        "id": player_id,
        "name": name,
        "score": 0,
        "role": role,
    }

    if role == "player":
        player.update(
            {
                "currentQuestionIndex": 0,
                "phase": "waiting",
                "selectedAnswer": None,
                "lastAnswerCorrect": None,
                "lastAnswerState": "waiting",
                "questionStartedAt": None,
                "questionEndsAt": None,
                "feedbackEndsAt": None,
                "completedAt": None,
            }
        )

    return player


def sanitize_questions(raw_questions):
    cleaned = []
    errors = []
    for item in raw_questions or []:
        question = (item.get("question") or "").strip()
        options = item.get("options") or []
        options = [(option or "").strip() for option in options]
        correct_index = item.get("correctIndex")

        if not question:
            errors.append("Each question needs question text.")
            continue

        if len(options) != 4 or any(not option for option in options):
            errors.append(f'Question "{question[:40] or "Untitled"}" must have 4 filled options.')
            continue

        if not isinstance(correct_index, int) or correct_index < 0 or correct_index >= len(options):
            errors.append(f'Question "{question[:40]}" needs a valid correct answer.')
            continue

        cleaned.append(
            {
                "question": question,
                "options": options,
                "correctIndex": correct_index,
            }
        )
    return cleaned, errors


def finish_quiz(room, message):
    room["status"] = "completed"
    room["phase"] = "finished"
    room["message"] = message
    save_result(room)


def start_player_question(player, room):
    now = time.time()
    player["phase"] = "question"
    player["selectedAnswer"] = None
    player["lastAnswerCorrect"] = None
    player["lastAnswerState"] = "question"
    player["questionStartedAt"] = now
    player["questionEndsAt"] = now + room["timeLimit"]
    player["feedbackEndsAt"] = None


def complete_player(player):
    player["phase"] = "completed"
    player["selectedAnswer"] = None
    player["questionStartedAt"] = None
    player["questionEndsAt"] = None
    player["feedbackEndsAt"] = None
    player["completedAt"] = time.time()


def advance_player(player, room):
    player["currentQuestionIndex"] += 1
    if player["currentQuestionIndex"] >= len(room["questions"]):
        complete_player(player)
        return
    start_player_question(player, room)


def update_player_progress(player, room):
    if player["role"] != "player" or room["status"] != "running":
        return

    now = time.time()
    if player["phase"] == "waiting":
        start_player_question(player, room)
        return

    if player["phase"] == "question" and player["questionEndsAt"] is not None and now >= player["questionEndsAt"]:
        player["phase"] = "feedback"
        player["lastAnswerState"] = "timeout"
        player["lastAnswerCorrect"] = False
        player["feedbackEndsAt"] = now + FEEDBACK_DURATION
        return

    if player["phase"] == "feedback" and player["feedbackEndsAt"] is not None and now >= player["feedbackEndsAt"]:
        advance_player(player, room)


def update_room_progress(room):
    if room["status"] != "running":
        return

    active_players = [player for player in room["players"].values() if player["role"] == "player"]
    for player in active_players:
        update_player_progress(player, room)

    if active_players and all(player["phase"] == "completed" for player in active_players):
        room["phase"] = "awaiting_host_close"
        room["message"] = "All players have finished. Host can now end the quiz when ready."
    else:
        room["phase"] = "live"


def question_payload(room, player):
    if not player or player["role"] != "player":
        return None

    index = player["currentQuestionIndex"]
    if index < 0 or index >= len(room["questions"]) or player["phase"] == "completed":
        return None

    question = room["questions"][index]
    now = time.time()
    if player["phase"] == "question" and player["questionEndsAt"] is not None:
        time_left = max(0, int(round(player["questionEndsAt"] - now)))
    elif player["phase"] == "feedback" and player["feedbackEndsAt"] is not None:
        time_left = max(0, int(round(player["feedbackEndsAt"] - now)))
    else:
        time_left = 0

    return {
        "index": index,
        "total": len(room["questions"]),
        "question": question["question"],
        "options": question["options"],
        "timeLimit": room["timeLimit"],
        "timeLeft": time_left,
        "phase": player["phase"],
        "selectedAnswer": player["selectedAnswer"],
        "answerState": player["lastAnswerState"],
        "answerCorrect": player["lastAnswerCorrect"],
    }


def player_snapshot(room, player):
    snapshot = {
        "id": player["id"],
        "name": player["name"],
        "score": player["score"],
        "role": player["role"],
    }

    if player["role"] == "player":
        now = time.time()
        if player["phase"] == "question" and player["questionEndsAt"] is not None:
            time_left = max(0, int(round(player["questionEndsAt"] - now)))
        elif player["phase"] == "feedback" and player["feedbackEndsAt"] is not None:
            time_left = max(0, int(round(player["feedbackEndsAt"] - now)))
        else:
            time_left = 0

        snapshot.update(
            {
                "currentQuestionIndex": player["currentQuestionIndex"],
                "totalQuestions": len(room["questions"]),
                "phase": player["phase"],
                "selectedAnswer": player["selectedAnswer"],
                "lastAnswerCorrect": player["lastAnswerCorrect"],
                "lastAnswerState": player["lastAnswerState"],
                "timeLeft": time_left,
                "hasAnswered": player["phase"] == "feedback",
                "isCorrect": player["lastAnswerCorrect"],
            }
        )

    return snapshot


def room_state(room, player_id=None):
    update_room_progress(room)
    players = [player_snapshot(room, player) for player in ordered_players(room)]
    active_players = [player for player in players if player["role"] == "player"]
    current_player = room["players"].get(player_id) if player_id else None
    payload = {
        "roomCode": room["code"],
        "quizTitle": room["quizTitle"],
        "status": room["status"],
        "phase": room["phase"],
        "role": room["players"].get(player_id, {}).get("role", "viewer") if player_id else "viewer",
        "players": players,
        "question": question_payload(room, current_player),
        "message": room["message"],
        "questionCount": len(room["questions"]),
        "stats": {
            "totalPlayers": len(active_players),
            "answeredPlayers": sum(1 for player in active_players if player["phase"] == "feedback"),
            "completedPlayers": sum(1 for player in active_players if player["phase"] == "completed"),
        },
    }

    if current_player:
        payload["currentPlayer"] = player_snapshot(room, current_player)

    return payload


def get_room_or_404(room_code):
    room = rooms.get(room_code)
    if not room:
        return None, (jsonify({"error": "Room not found"}), 404)
    return room, None


def normalize_name(name):
    return " ".join((name or "").strip().split()).lower()


def is_join_rate_limited(client_key):
    now = time.time()
    window_start = now - JOIN_RATE_LIMIT_WINDOW_SEC
    attempts = [ts for ts in join_attempts.get(client_key, []) if ts >= window_start]
    join_attempts[client_key] = attempts
    if len(attempts) >= JOIN_RATE_LIMIT_COUNT:
        return True
    attempts.append(now)
    join_attempts[client_key] = attempts
    return False


@app.get("/")
def root():
    return send_from_directory(BASE_DIR, "index.html")


@app.get("/join")
def join_page():
    return send_from_directory(BASE_DIR, "player.html")


@app.get("/api/health")
def health():
    return jsonify({"ok": True, "activeRooms": len(rooms)})


@app.post("/api/rooms")
def create_room():
    data = request.get_json() or {}
    host_name = (data.get("hostName") or "").strip()
    quiz_title = (data.get("quizTitle") or "").strip()
    has_custom_questions = "questions" in data
    custom_questions, question_errors = sanitize_questions(data.get("questions") or [])

    if not host_name or not quiz_title:
        return jsonify({"error": "Host name and quiz title are required"}), 400

    if has_custom_questions:
        if question_errors:
            return jsonify({"error": "Please fix the quiz questions before creating the room.", "details": question_errors}), 400
        if not custom_questions:
            return jsonify({"error": "Add at least one valid question before creating the room."}), 400
        question_bank = custom_questions
    else:
        question_bank = QUESTIONS

    room_code = generate_room_code()
    host_id = str(uuid4())
    room = {
        "code": room_code,
        "quizTitle": quiz_title,
        "status": "waiting",
        "phase": "lobby",
        "message": "Room created. Share the code with players.",
        "hostId": host_id,
        "questions": question_bank,
        "timeLimit": 20,
        "players": {
            host_id: build_player(host_id, host_name, "host")
        },
    }
    rooms[room_code] = room

    return jsonify(
        {
            "playerId": host_id,
            "roomCode": room_code,
            "state": room_state(room, host_id),
        }
    )


@app.post("/api/rooms/join")
def join_room():
    data = request.get_json() or {}
    player_name = (data.get("playerName") or "").strip()
    room_code = (data.get("roomCode") or "").strip().upper()

    room, error = get_room_or_404(room_code)
    if error:
        return error

    if not player_name:
        return jsonify({"error": "Player name is required"}), 400

    if room["status"] == "completed":
        return jsonify({"error": "This quiz has already ended"}), 400

    client_key = request.remote_addr or "unknown-client"
    if is_join_rate_limited(client_key):
        return jsonify({"error": "Too many join attempts. Please wait a few seconds and try again."}), 429

    requested_name = normalize_name(player_name)
    existing_player = next(
        (
            player
            for player in room["players"].values()
            if player["role"] == "player" and normalize_name(player["name"]) == requested_name
        ),
        None,
    )
    if existing_player:
        room["message"] = f"{existing_player['name']} rejoined the room."
        return jsonify(
            {
                "playerId": existing_player["id"],
                "roomCode": room_code,
                "state": room_state(room, existing_player["id"]),
            }
        )

    active_players = [player for player in room["players"].values() if player["role"] == "player"]
    if len(active_players) >= MAX_PLAYERS_PER_ROOM:
        return jsonify({"error": "Room is full. Try joining another room."}), 400

    player_id = str(uuid4())
    player = build_player(player_id, player_name, "player")
    if room["status"] == "running":
        start_player_question(player, room)
        room["phase"] = "live"
    room["players"][player_id] = player
    room["message"] = f"{player_name} joined the room."

    return jsonify(
        {
            "playerId": player_id,
            "roomCode": room_code,
            "state": room_state(room, player_id),
        }
    )


@app.get("/api/rooms/<room_code>")
def get_room(room_code):
    player_id = request.args.get("playerId")
    room, error = get_room_or_404(room_code.upper())
    if error:
        return error
    return jsonify(room_state(room, player_id))


@app.post("/api/rooms/<room_code>/start")
def start_quiz(room_code):
    data = request.get_json() or {}
    room, error = get_room_or_404(room_code.upper())
    if error:
        return error

    if data.get("playerId") != room["hostId"]:
        return jsonify({"error": "Only the host can start the quiz"}), 403

    player_count = len([player for player in room["players"].values() if player["role"] == "player"])
    if player_count < MIN_PLAYERS_TO_START:
        return jsonify({"error": "At least one player must join before the quiz can start"}), 400

    room["status"] = "running"
    room["phase"] = "live"
    for player in room["players"].values():
        if player["role"] == "player":
            player["currentQuestionIndex"] = 0
            start_player_question(player, room)
    room["message"] = "Quiz is live. Each player now progresses at their own pace."
    return jsonify(room_state(room, data.get("playerId")))


@app.post("/api/rooms/<room_code>/answer")
def submit_answer(room_code):
    data = request.get_json() or {}
    player_id = data.get("playerId")
    answer_index = data.get("answerIndex")

    room, error = get_room_or_404(room_code.upper())
    if error:
        return error

    update_room_progress(room)
    if room["status"] != "running":
        return jsonify({"error": "Quiz is not running"}), 400

    player = room["players"].get(player_id)
    if not player or player["role"] != "player":
        return jsonify({"error": "Invalid player"}), 403

    if player["phase"] != "question":
        return jsonify({"error": "This question is already locked for you"}), 400

    question = room["questions"][player["currentQuestionIndex"]]
    player["selectedAnswer"] = answer_index
    player["phase"] = "feedback"
    player["feedbackEndsAt"] = time.time() + FEEDBACK_DURATION
    if answer_index == question["correctIndex"]:
        player["score"] += 10
        player["lastAnswerCorrect"] = True
        player["lastAnswerState"] = "correct"
        room["message"] = f"{player['name']} answered correctly."
    else:
        player["lastAnswerCorrect"] = False
        player["lastAnswerState"] = "wrong"
        room["message"] = f"{player['name']} submitted an answer."

    update_room_progress(room)
    return jsonify(
        {
            "ok": True,
            "score": player["score"],
            "correct": player["lastAnswerCorrect"],
            "answerState": player["lastAnswerState"],
        }
    )


@app.post("/api/rooms/<room_code>/end")
def end_quiz(room_code):
    data = request.get_json() or {}
    room, error = get_room_or_404(room_code.upper())
    if error:
        return error

    if data.get("playerId") != room["hostId"]:
        return jsonify({"error": "Only the host can end the quiz"}), 403

    finish_quiz(room, "Quiz ended by host.")
    return jsonify(room_state(room, data.get("playerId")))


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)
