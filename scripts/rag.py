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