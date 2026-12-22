# 🩺 Sushruta RAG

A Retrieval-Augmented Generation (RAG) web application that answers questions about the **Sushruta Samhita** using semantic search with **FAISS** and **Sentence Transformers**, combined with **Google Gemini** for natural language generation.

## 🚀 Features

* 📖 Ask questions about the Sushruta Samhita.
* 🔍 Semantic search using FAISS vector database.
* 🤖 AI-generated answers using Google Gemini.
* ⚡ Fast retrieval with precomputed embeddings.
* 🌐 Simple Flask-based web interface.

---

## 🛠️ Tech Stack

* **Backend:** Python, Flask
* **Vector Database:** FAISS
* **Embeddings:** `BAAI/bge-small-en-v1.5` (Sentence Transformers to build the index, FastEmbed to answer questions)
* **LLM:** Google Gemini, with Groq and OpenRouter as fallbacks
* **Frontend:** HTML, CSS, JavaScript

---

## 📁 Project Structure

```text
sushruta-rag/
│
├── app.py
├── requirements.txt
├── .env
├── data/
│   ├── chunks.json
│   └── sushruta.index
├── scripts/
│   └── rag.py
├── static/
│   ├── css/
│   ├── js/
│   └── images/
├── templates/
│   └── index.html
└── README.md
```

---

## ⚙️ Installation

Clone the repository:

```bash
git clone https://github.com/<your-username>/sushruta-rag.git
cd sushruta-rag
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate it:

**Windows**

```bash
venv\Scripts\activate
```

**Linux/macOS**

```bash
source venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

---

## 🔑 Environment Variables

Create a `.env` file in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key
GROQ_API_KEY=your_groq_api_key              # optional backup
OPENROUTER_API_KEY=your_openrouter_api_key  # optional backup
```

---

## ▶️ Run the Application

```bash
python app.py
```

Open your browser and visit:

```
http://127.0.0.1:5000
```

---


## ▲ Vercel Deployment

1. Import this repository at vercel.com (**Add New → Project**).
2. Add `GEMINI_API_KEY` under **Environment Variables**.
3. Click **Deploy**.

---

## ☁️ AWS EC2 Deployment

### Local Development

For local development, the application can be run with:

```python
if __name__ == "__main__":
    app.run(debug=True)
```

### AWS EC2 (Ubuntu 24.04 LTS)

Before deploying to AWS EC2, update the Flask run configuration to:

```python
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
```

This allows the application to accept external connections and disables debug mode for production.

> **Recommended:** Use **Ubuntu Server 24.04 LTS** on AWS EC2 for better compatibility with the project's Python and machine learning dependencies. Ubuntu 26.xx may require additional dependency troubleshooting.

## Restarting the AWS EC2 Instance

If you stop and start your EC2 instance, reconnect and run the following commands to start the application again:

```bash
# Go to the project directory
cd ~/Sushruta-rag

# Activate the virtual environment
source venv/bin/activate

# Verify the project files (optional)
ls -la

# Run the Flask application
python3 app.py
```

> **Note:** If you do not have an Elastic IP attached to your EC2 instance, the public IP address will change after every stop/start. Update the IP address you use to access the application in your browser.

Open the application in your browser:

```
http://<EC2_PUBLIC_IP>:5000
```

## 📌 How It Works

1. User enters a question.
2. The question is converted into an embedding.
3. FAISS retrieves the most relevant text chunks.
4. The retrieved context is sent to Google Gemini.
5. Gemini generates an answer using only the retrieved context.

---


## 📄 License

This project is intended for educational and research purposes.
