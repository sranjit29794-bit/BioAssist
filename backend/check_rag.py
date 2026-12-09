import chromadb
from app.config import settings

client = chromadb.PersistentClient(path=settings.CHROMA_DIR)
col = client.get_collection("manuals")
print("TOTAL CHUNKS:", col.count())

res = col.get(limit=5, include=["documents", "metadatas"])
for doc, meta in zip(res["documents"], res["metadatas"]):
    print(meta, "|", doc[:120].replace("\n", " "))