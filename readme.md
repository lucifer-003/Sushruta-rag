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
* **Embeddings:** Sentence Transformers (`BAAI/bge-small-en-v1.5`)
* **LLM:** Google Gemini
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

## 📌 How It Works

1. User enters a question.
2. The question is converted into an embedding.
3. FAISS retrieves the most relevant text chunks.
4. The retrieved context is sent to Google Gemini.
5. Gemini generates an answer using only the retrieved context.

---

## 📄 License

This project is intended for educational and research purposes.
