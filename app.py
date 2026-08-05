import os
from flask import Flask, render_template, request, jsonify
from scripts.rag import ask

app = Flask(__name__)

@app.route("/")
def home():
    return render_template("index.html")

@app.route("/ask", methods=["POST"])
def get_answer():
    data = request.get_json()

    question = data.get("question")

    answer = ask(question)

    return jsonify({
        "answer": answer
    })

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)