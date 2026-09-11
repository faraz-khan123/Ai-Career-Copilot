"""
RAG vector store, backed by ChromaDB persisted to disk. Used to:
  1. Store chunks of a user's resume/JD so later features (roadmap, interview
     coach) can retrieve relevant context instead of re-reading the whole document.
  2. Provide semantic search over any reference material we add later (learning
     resources, question banks, etc).
"""
import os
import logging

os.environ.setdefault("ANONYMIZED_TELEMETRY", "False")
logging.getLogger("chromadb.telemetry.product.posthog").setLevel(logging.CRITICAL)

import chromadb
from chromadb.config import Settings as ChromaSettings
from langchain_google_genai import GoogleGenerativeAIEmbeddings

from app.core.config import settings
from app.services.llm import LLMNotConfigured

CHROMA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "chroma_db")

_client = None


def get_client() -> chromadb.ClientAPI:
    global _client
    if _client is None:
        os.makedirs(CHROMA_DIR, exist_ok=True)
        _client = chromadb.PersistentClient(
            path=CHROMA_DIR,
            settings=ChromaSettings(anonymized_telemetry=False),
        )
    return _client


def _embed_texts(texts: list[str]) -> list[list[float]]:
    if not settings.GEMINI_API_KEY:
        raise LLMNotConfigured(
            "GEMINI_API_KEY is not set. Add it to backend/.env — see the README for how to get one."
        )
    embedder = GoogleGenerativeAIEmbeddings(
        model="models/gemini-embedding-001",
        google_api_key=settings.GEMINI_API_KEY,
    )
    return embedder.embed_documents(texts)


def chunk_text(text: str, chunk_size: int = 800, overlap: int = 100) -> list[str]:
    """Simple sliding-window chunker — good enough for resume/JD-length documents."""
    words = text.split()
    if not words:
        return []
    chunks = []
    step = max(chunk_size - overlap, 1)
    for i in range(0, len(words), step):
        chunk = " ".join(words[i : i + chunk_size])
        if chunk:
            chunks.append(chunk)
        if i + chunk_size >= len(words):
            break
    return chunks


def upsert_document(collection_name: str, doc_id_prefix: str, text: str, metadata: dict) -> int:
    """
    Chunks `text`, embeds each chunk, and stores it in the named Chroma collection.
    Returns the number of chunks stored.
    """
    chunks = chunk_text(text)
    if not chunks:
        return 0

    client = get_client()
    collection = client.get_or_create_collection(collection_name)

    ids = [f"{doc_id_prefix}-{i}" for i in range(len(chunks))]
    embeddings = _embed_texts(chunks)
    metadatas = [metadata for _ in chunks]

    collection.upsert(ids=ids, embeddings=embeddings, documents=chunks, metadatas=metadatas)
    return len(chunks)


def query_similar(collection_name: str, query_text: str, n_results: int = 4, where: dict | None = None):
    client = get_client()
    collection = client.get_or_create_collection(collection_name)
    if collection.count() == 0:
        return []

    query_embedding = _embed_texts([query_text])[0]
    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=min(n_results, collection.count()),
        where=where,
    )
    return results.get("documents", [[]])[0]
