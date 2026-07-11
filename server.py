import json
import re
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse


class AssistantHandler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_POST(self):
        parsed_path = urlparse(self.path)
        if parsed_path.path != "/api/assistant":
            self.send_response(404)
            self.end_headers()
            return

        try:
            content_length = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(content_length).decode("utf-8")
            payload = json.loads(body or "{}")
            query = (payload.get("query") or "").strip()
        except Exception:
            query = ""

        answer, title, tone, focus, confidence, speed = self._handle_query(query)

        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(json.dumps({
            "answer": answer,
            "title": title,
            "tone": tone,
            "focus": focus,
            "confidence": confidence,
            "speed": speed,
        }).encode("utf-8"))

    def _handle_query(self, query):
        if not query:
            return (
                "Please enter a simple request such as a calculation, reminder, or task.",
                "Assistant ready",
                "Professional",
                "Focus Mode",
                "88%",
                "Instant",
            )

        lowered = query.lower()

        if any(word in lowered for word in ["hello", "hi", "hey", "greetings"]):
            return (
                "Hello! I can help with calculations, reminders, and simple planning.",
                "Greeting",
                "Creative",
                "Focus Mode",
                "94%",
                "Instant",
            )

        if any(word in lowered for word in ["help", "what can you do", "capabilities"]):
            return (
                "I can do basic arithmetic, create simple to-do lists, and help with scheduling reminders.",
                "Capabilities",
                "Professional",
                "Focus Mode",
                "95%",
                "Live",
            )

        if any(word in lowered for word in ["thanks", "thank you"]):
            return (
                "You are welcome. I’m happy to help with your next task.",
                "Appreciation",
                "Professional",
                "Focus Mode",
                "92%",
                "Live",
            )

        math_match = re.search(r"(-?\d+(?:\.\d+)?)\s*([+\-*/])\s*(-?\d+(?:\.\d+)?)", query)
        if math_match:
            left = float(math_match.group(1))
            operator = math_match.group(2)
            right = float(math_match.group(3))

            if operator == "+":
                result = left + right
            elif operator == "-":
                result = left - right
            elif operator == "*":
                result = left * right
            else:
                result = left / right if right != 0 else "undefined"

            return (
                f"Result: {result}",
                "Calculation complete",
                "Bold",
                "Launch Ready",
                "96%",
                "Live",
            )

        if any(word in lowered for word in ["remind", "remember", "note", "todo", "task", "plan", "schedule"]):
            return (
                "I can help structure a simple plan: 1) define the task, 2) set a deadline, 3) check progress.",
                "Task planning",
                "Creative",
                "Growth Mode",
                "94%",
                "Live",
            )

        if any(word in lowered for word in ["sum", "total", "add", "calculate", "math", "what is"]):
            return (
                "I can handle basic arithmetic such as 5 + 7 or 20 / 4.",
                "Math assistance",
                "Professional",
                "Focus Mode",
                "90%",
                "Fast",
            )

        return (
            "I can assist with simple calculations, reminders, and brief task planning.",
            "Assistant reply",
            "Professional",
            "Focus Mode",
            "90%",
            "Live",
        )


if __name__ == "__main__":
    server = HTTPServer(("0.0.0.0", 8001), AssistantHandler)
    print("Assistant server running on http://localhost:8001")
    server.serve_forever()
