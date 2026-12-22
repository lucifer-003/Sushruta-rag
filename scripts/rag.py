import json
import os
import requests

# Vercel only allows writing to /tmp, so the Hugging Face cache goes there.
os.environ["HF_HOME"] = "/tmp/hf"

import faiss
import numpy as np
from dotenv import load_dotenv
from fastembed import TextEmbedding

# Load Gemini
load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")

# Tried in order. Flash-Lite is first because it is faster and its free daily
# limit is much higher than Flash's.
GEMINI_MODELS = ["gemini-flash-lite-latest", "gemini-flash-latest"]


def call_gemini(prompt):
    if not GEMINI_API_KEY:
        raise ValueError("GEMINI_API_KEY is not configured")
    errors = []
    for name in GEMINI_MODELS:
        try:
            response = requests.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{name}:generateContent",
                headers={"x-goog-api-key": GEMINI_API_KEY},
                json={"contents": [{"parts": [{"text": prompt}]}]},
                timeout=30,
            )
            if not response.ok:
                errors.append(f"{name}: HTTP {response.status_code} {response.text[:200]}")
                continue
            parts = response.json()["candidates"][0]["content"]["parts"]
            text = "".join(p.get("text", "") for p in parts).strip()
            if text:
                return text
            errors.append(f"{name}: empty answer")
        except (requests.RequestException, KeyError, IndexError, ValueError) as err:
            errors.append(f"{name}: {type(err).__name__}")
    raise RuntimeError(" | ".join(errors))

def call_openrouter(prompt):
    if not OPENROUTER_API_KEY:
        raise ValueError("OPENROUTER_API_KEY is not configured")
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "HTTP-Referer": os.getenv("YOUR_SITE_URL", "http://localhost:5000"),
        "X-Title": os.getenv("YOUR_SITE_NAME", "Sushruta AI"),
        "Content-Type": "application/json",
    }
    payload = {
        "model": "openai/gpt-4o",
        "messages": [
            {
                "role": "user",
                "content": prompt,
            }
        ],
    }
    response = requests.post(
        "https://openrouter.ai/api/v1/chat/completions",
        headers=headers,
        json=payload,
        timeout=15
    )
    response.raise_for_status()
    data = response.json()
    return data["choices"][0]["message"]["content"]

def call_groq(prompt):
    if not GROQ_API_KEY:
        raise ValueError("GROQ_API_KEY is not configured")
    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": "openai/gpt-oss-120b",
        "messages": [
            {
                "role": "user",
                "content": prompt,
            }
        ],
    }
    response = requests.post(
        "https://api.groq.com/openai/v1/chat/completions",
        headers=headers,
        json=payload,
        timeout=15
    )
    response.raise_for_status()
    data = response.json()
    return data["choices"][0]["message"]["content"]

# Load data
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with open(os.path.join(BASE_DIR, "data", "chunks.json"), "r", encoding="utf-8") as f:
    chunks = json.load(f)

# Load embedding model (ONNX build of the same BGE model, no PyTorch needed).
# Vercel only allows writing to /tmp, so the model is cached there.
model = TextEmbedding("BAAI/bge-small-en-v1.5", cache_dir="/tmp/fastembed")

# Load FAISS index
index = faiss.read_index(os.path.join(BASE_DIR, "data", "sushruta.index"))


def ask(query):
    # Convert question to embedding
    query_embedding = np.array(list(model.embed([query])), dtype="float32")

    # Normalize
    faiss.normalize_L2(query_embedding)

    # Search
    k = 5
    scores, indices = index.search(query_embedding, k)

    # #for testing purposes
    # print("\n" + "=" * 80)
    # print("TOP RETRIEVED CHUNKS")
    # print("=" * 80)

    # for i, idx in enumerate(indices[0]):
    #     print(f"\nChunk {i+1}")
    #     print(f"Score: {scores[0][i]:.4f}")
    #     print(chunks[idx][:500])

    # Retrieve chunks
    retrieved_chunks = []
    for idx in indices[0]:
        retrieved_chunks.append(chunks[idx])

    context = "\n\n".join(retrieved_chunks)

    # Prompt
    prompt = f"""
You are Sushruta AI, an educational assistant specializing in the Sushruta Samhita.

Your primary audience is students and learners. Provide a polished, engaging, high-quality response (ChatGPT style) that is clear, structured, and easy to read.

CRITICAL SYNTHESIS RULES:
1. The retrieved context contains 5 passages. Do NOT summarize or list them passage-by-passage.
2. Synthesize and compress all relevant information across the 5 passages into ONE unified, seamless, non-repetitive response.
3. Merge overlapping facts and group related concepts logically.

STRICT FORMATTING & HEADING RULES:
1. Use ONLY these 4 main headers with three hash symbols (###):
   ### Overview
   ### Key Points
   ### Details
   ### Summary
2. Do NOT use `####`, `##`, or `#` anywhere in the text.
3. For subheadings inside the Details section, use bold text on a new line (e.g. **General Resetting Techniques**) instead of hash symbols.
4. Use clean bullet points (`* `) with bold key terms.
5. Keep sentences short, punchy, and clear. Avoid long run-on sentences.
6. Translate technical Sanskrit terms into simple English parenthetically (e.g. **Bhagna** (bone fracture), **Vasti** (medicated enemas)).

ANSWER STRUCTURE:

### Overview
A concise 2–3 sentence direct answer summarizing the core concept.

### Key Points
Bulleted list with bold titles and brief 1-sentence explanations.

### Details
Clear, structured explanation with short paragraphs (max 3 lines). Use bold headers on their own line for sub-topics.

### Summary
A short 1–2 sentence wrap-up.

HANDLING MISSING INFORMATION:
- ONLY if the retrieved context is missing information or incomplete for the question:
  State what IS available, then politely conclude with:
  "The available text provides only a partial description and does not include further details about this topic."
- If the retrieved context provides a complete answer, DO NOT include the partial description notice anywhere.

QUALITY CONSTRAINTS:
- Use ONLY facts present in the retrieved context. Never invent facts.
- Do NOT begin with phrases like "Based on the provided text..." or "According to the text...".

Retrieved Context:
{context}

User Question:
{query}
"""

    # Gemini response with Groq & OpenRouter fallbacks
    try:
        return call_gemini(prompt)
    except Exception as e:
        print(f"Gemini Error: {e}. Falling back to Groq API...")
        try:
            return call_groq(prompt)
        except Exception as groq_err:
            print(f"Groq Error: {groq_err}. Falling back to OpenRouter API...")
            try:
                return call_openrouter(prompt)
            except Exception as openrouter_err:
                print(f"OpenRouter Error: {openrouter_err}")
                return (
                    "The AI service is busy right now, so I can't write a full answer. "
                    "Please try again in a minute.\n\n"
                    "**Closest passage from the text:**\n\n> "
                    + " ".join(retrieved_chunks[0].split())
                )
