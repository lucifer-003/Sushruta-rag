import json
import os

import faiss
from dotenv import load_dotenv
import google.generativeai as genai
from sentence_transformers import SentenceTransformer

# Load Gemini
load_dotenv()
genai.configure(api_key=os.getenv("GEMINI_API_KEY"))
gemini = genai.GenerativeModel("gemini-flash-latest")

# Load data
with open("data/chunks.json", "r", encoding="utf-8") as f:
    chunks = json.load(f)

# Load embedding model
model = SentenceTransformer("BAAI/bge-small-en-v1.5")

# Load FAISS index
index = faiss.read_index("data/sushruta.index")


def ask(query):
    # Convert question to embedding
    query_embedding = model.encode(
        [query],
        convert_to_numpy=True
    )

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
You are an AI assistant specializing in the Sushruta Samhita.

Answer ONLY using the provided context.

If the answer is not present in the context, reply:
"I couldn't find this information in the provided text."

Do not make up facts.
Do not use outside knowledge.
Write the answer in clear, modern English.

Context:
{context}

Question:
{query}
"""

    # Gemini response
    try:
        response = gemini.generate_content(prompt)
        return response.text

    except Exception as e:
        print(f"Gemini Error: {e}")
        return (
            "Gemini API is currently unavailable or the quota has been exceeded.\n\n"
            "Retrieved Context:\n\n"
            + context
        )