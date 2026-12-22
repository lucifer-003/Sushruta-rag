import os
import sys
from flask import Flask, render_template, request, jsonify

app = Flask(__name__)

# Lazy/safe import of RAG ask function
try:
    from scripts.rag import ask
except Exception as e:
    init_error = str(e)
    print(f"Error loading RAG module: {init_error}", file=sys.stderr)
    def ask(query):
        return f"System initialization error: {init_error}"

@app.route("/")
def home():
    return render_template("index.html")

@app.route("/ask", methods=["POST"])
def get_answer():
    try:
        data = request.get_json(silent=True) or {}
        question = data.get("question")
        if not question:
            return jsonify({"answer": "Please provide a valid question."}), 200

        answer = ask(question)
        return jsonify({
            "answer": answer
        })
    except Exception as e:
        print(f"Error in /ask route: {e}", file=sys.stderr)
        return jsonify({
            "answer": f"An error occurred while processing your request: {str(e)}"
        }), 200

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)
