"""Best-effort ride emails through Brevo. A failure never blocks a booking."""
import json
import os
import threading
import urllib.request


def deliver(emails, subject, text):
    key, sender = os.getenv("BREVO_API_KEY"), os.getenv("MAIL_FROM")
    if not key or not sender:
        return
    for email in emails:
        body = {"sender": {"name": "Route Mate", "email": sender}, "to": [{"email": email}],
                "subject": subject, "textContent": text}
        request = urllib.request.Request(
            "https://api.brevo.com/v3/smtp/email", data=json.dumps(body).encode(),
            headers={"api-key": key, "content-type": "application/json"})
        try:
            urllib.request.urlopen(request, timeout=20).close()
        except OSError as error:
            print("Notification error:", error)


def send(emails, subject, text):
    real = [e for e in emails if not e.endswith((".test", ".invalid"))]
    if real:
        threading.Thread(target=deliver, args=(real, subject, text), daemon=True).start()
