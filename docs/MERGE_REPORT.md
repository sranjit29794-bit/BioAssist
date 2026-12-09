# RAG & OCR Merge Analysis Report (`MERGE_REPORT.md`)

**Source reviewed (read-only)**: `C:\Users\Ranjit singh\Downloads\BioAssist\BioAssist`  
**Target workspace**: `E:\CAREER\13_Internship\Srujana AI\BioAssist` (Python `3.13.7` in `backend/venv`)

---

## 1. Teammate Codebase & Architecture Map

The teammate worked in an earlier snapshot of this repository and kept all changes isolated to `backend/app/ai/`, `backend/app/config.py`, `backend/.env.example`, dependency manifests (`requirements-rag.txt`, `requirements-ocr.txt`), `backend/scripts/retrieval_probe.py`, and AI-specific tests under `backend/tests/`.

### Vector Store, Chunking, Embeddings & Retrieval (RAG)
- **Files**: `backend/app/ai/ingest.py`, `backend/app/ai/chroma_search.py`, `backend/app/ai/retriever.py`, `backend/scripts/retrieval_probe.py`.
- **ChromaDB persistence & collection**: `chromadb.PersistentClient(path=<CHROMA_DIR>, settings=Settings(anonymized_telemetry=False))` with one collection named `"manuals"` configured with `metadata={"hnsw:space": "cosine"}`.
- **Embedding model**: `SentenceTransformer("all-MiniLM-L6-v2")` (default via `EMBEDDING_MODEL`), loaded once lazily behind a thread lock (`_embedder_lock`), normalizing embeddings (`normalize_embeddings=True`) for both ingestion and query.
- **Chunking**: Per-page PyMuPDF (`fitz`) extraction (skipping pages `< 30` chars unless `INGEST_OCR_SCANNED_PAGES=true`), capped at `INGEST_MAX_PAGES=400`. `chunk_pages()` splits within page boundaries using `CHUNK_SIZE=800` and `CHUNK_OVERLAP=100`, preferring `\n\n` -> sentence punctuation -> `\n` -> space boundaries.
- **Stored metadata**: Currently stores `{"doc_id": doc_id, "title": str(title), "product": str(product), "page": int(page)}` with chunk IDs `f"{doc_id}:{page}:{index}"`.
  - *Adjustment needed in Phase 2*: Requirement 4 specifies metadata `{doc_id, document (title), page, product, chunk_id}`. We will store both `document` (same as `title`) and `chunk_id` (`f"{doc_id}:{page}:{index}"`) in Chroma metadata during ingestion (plus keep reading `meta.get("document") or meta.get("title")` on retrieval).
- **Seam mapping**:
  - `retriever.retrieve(question, k=4)` -> `chroma_search.search(question, k=k)`
  - `retriever.ingest_manual(doc_id, file_path, title, product)` -> `ingest.ingest_manual_to_chroma(doc_id, file_path, title, product)`
  - `retriever.delete_manual(doc_id)` -> `ingest.delete_manual_from_chroma(doc_id)`

### OCR & Document Field Extraction
- **Files**: `backend/app/ai/ocr_service.py`, `backend/app/ai/doc_fields.py`, `backend/app/ai/ocr.py`.
- **Engine invocation**: `ocr_service.ocr_file(path)`:
  - For `.pdf`: uses PyMuPDF (`fitz`); uses embedded text when `len(text) >= 30`, otherwise renders pages (`200 DPI`, downscaled max side `4000px`) via `numpy`/`cv2` and runs lazy-singleton `PaddleOCR` (`paddleocr` v2 or v3 API auto-detected via `importlib.metadata.version("paddleocr")`).
  - For `.png` / `.jpg` / `.jpeg`: decodes with `cv2.imread`, downscales if needed, runs `PaddleOCR` singleton.
- **Field extraction**: `doc_fields.extract_fields()` & `doc_fields.validate_fields()` extract via line-label aliases, regex patterns, OCR confusion correction (`0/O`, `1/I` on GSTIN/PAN), and multi-format date parsing (`YYYY-MM-DD`, `DD/MM/YYYY`, month names).
- **Seam mapping**:
  - `ocr.validate_document(file_path, doc_type)` -> `ocr_service.ocr_file()` -> `doc_fields.extract_fields()` -> `doc_fields.validate_fields()`.

### Assumed Python Versions
- Their `.venv` pointed to a missing `C:\Users\Gayatri\...\Python312\python.exe` (Python 3.12 site-packages).
- Their `venv` is **Python `3.13.7`** (identical to our workspace `backend/venv`).

---

## 2. Comparison With Our Workspace

### (a) New Files From Teammate (AI & Probe/Tests Only)
- `backend/app/ai/ingest.py` -> move/adapt into `backend/app/ai/rag/ingest.py`
- `backend/app/ai/chroma_search.py` -> move/adapt into `backend/app/ai/rag/search.py`
- `backend/app/ai/ocr_service.py` -> move/adapt into `backend/app/ai/ocr_engine/engine.py`
- `backend/app/ai/doc_fields.py` -> move/adapt into `backend/app/ai/ocr_engine/fields.py`
- `backend/scripts/retrieval_probe.py` (optional dev probe script)
- Unit test files: `test_chroma_search.py`, `test_ingest.py`, `test_ocr_service.py`, `test_ocr_validate.py`, `test_doc_fields.py` (adapted cleanly to our `RETRIEVER_BACKEND` / `OCR_BACKEND` settings and helper paths).

### (b) Overlapping Files
- `backend/app/ai/retriever.py` — needs unified `RETRIEVER_BACKEND=stub|real` dispatch (teammate used `RETRIEVER_BACKEND=chroma` + `INGEST_BACKEND=chroma`), metadata alignment (`document`, `chunk_id`), and runtime exception fallback (`[]` on `retrieve()` failure).
- `backend/app/ai/ocr.py` — needs `OCR_BACKEND=stub|real` dispatch (teammate used `OCR_DEMO_MODE`), keeping `MANDATORY_FIELDS` and stub filename `"complete"`/`"incomplete"` markers ONLY when `OCR_BACKEND=stub` (so real OCR is never bypassed by filenames), safe error return dict (never uncaught exception) on corrupt/unreadable files, and removal of the `google.genai` LLM fallback inside `ocr.py` so OCR stays completely separate from ChromaDB and the LLM.
- `backend/app/config.py` & `backend/.env.example` — add `RETRIEVER_BACKEND`, `OCR_BACKEND` (default `"real"` once merge is verified), `EMBEDDING_MODEL`, `CHUNK_SIZE`, `CHUNK_OVERLAP`, `INGEST_MAX_PAGES`, `INGEST_OCR_SCANNED_PAGES`.
- `backend/app/ai/llm.py`, `backend/app/ai/stub_knowledge.json`, `backend/app/ai/rag.py` — already identical to our workspace.

### (c) Non-AI Files (Routers, Models, DB, Auth, Services, Frontend)
Normalized text hash diff across `routers/`, `models/`, `services/`, `schemas/`, `storage/`, `database.py`, `deps.py`, `security.py`, `main.py`, `timing.py`, and `frontend/` showed **zero differences** except `app/config.py`. None of their `venv`, `.venv`, `.env`, `chroma_data`, `bioassist_local.db`, or non-AI boilerplate will be copied.
- *Note for Phase 2*: We will add a daemon background warmup thread for `all-MiniLM-L6-v2` inside `backend/app/main.py` (`lifespan`) when `RETRIEVER_BACKEND == "real"` (Requirement 4), and create `backend/scripts/reindex.py` (Requirement 7).

### (d) Hard-Coded Paths, Secrets, and Environment Artifacts (Do Not Copy)
- `backend/.venv/pyvenv.cfg` hardcodes `C:\Users\Gayatri\AppData\Local\Programs\Python\Python312\python.exe`.
- `backend/.env` and `backend/bioassist_local.db` contain environment-specific secrets/state — never copy.
- `backend/chroma_data/` and test caches must not be copied.
- No hard-coded API keys or secrets exist inside any `backend/app/ai/*.py` file (all read `app.config.get_settings()`).

---

## 3. Score Normalization Check (`retrieve()`)

- In `ingest.py`, Chroma's collection is created with `metadata={"hnsw:space": "cosine"}`.
- ChromaDB cosine distance is `d = 1.0 - cosine_similarity` (`0` = identical, `1` = orthogonal, `2` = opposite; floating-point precision can yield slight negatives like `-1e-6`).
- Teammate's `chroma_search.py` converts distance to similarity via:
  ```python
  score = max(0.0, min(1.0, 1.0 - float(dist)))
  ```
  and sorts descending before slicing `[:k]`. This produces `[0.0, 1.0]` higher-is-better scores as required by our seam contract.

---

## 4. Dependency Compatibility Check (Python `3.13.7`)

Running `pip install --dry-run` against our `backend/venv` (Python `3.13.7`) confirms both RAG and OCR packages resolve together cleanly with prebuilt `cp313-win_amd64` / `py3-none-any` wheels (`exit code 0`):

| Package | Teammate `.venv` (`py312`) | Combined Dry-Run (`py313`) | Impact on `backend/requirements.txt` |
| :--- | :--- | :--- | :--- |
| `chromadb` | `1.5.9` | `1.5.9` | New (+ `onnxruntime==1.32.0`, `grpcio==1.86.0`, etc.) |
| `sentence-transformers` | `6.3.0` | `6.3.0` | New (+ `torch==2.15.0`, `transformers==5.27.0`, `huggingface-hub==2.6.0`) |
| `pymupdf` | `2.2` | `2.2` | New (+ `pymupdf-layout==2.2`, `pymupdf4llm==2.2`) |
| `paddlepaddle` | `3.3.1` | `3.3.1` | New |
| `paddleocr` | `3.8.0` | `3.8.0` | New (+ `paddlex==3.8.0`, `shapely==2.2.0`, `pyclipper==1.4.0`, `pypdfium2==5.15.2`) |
| `opencv-python-headless` | `5.1.0.95` | `5.1.0.95` | New (+ `opencv-contrib-python==4.10.0.84` pulled by `paddlex`) |
| `numpy` | `2.3.5` | `2.3.5` | Constrained by `paddlex` / `opencv-contrib-python` (`2.3.5`) |
| `pillow` | `13.0.0` | `13.0.0` | Already installed via `requirements-dev.txt` |
| `PyYAML` | `6.0.4` | `6.0.2` (minor downgrade) | Existing `6.0.4` vs `paddlex` preference for `6.0.2` — verify `PyYAML` compatibility after install |
| `opentelemetry-api` | `1.45.3` | `1.46.1` (minor bump) | Upgraded automatically for `chromadb` / `opentelemetry-sdk==1.46.1` |

*Risk note*: On Windows + `uvicorn --reload`, PaddleOCR (`paddlepaddle` + `paddlex`) downloads ~100–200 MB of OCR inference models on first execution, and `sentence-transformers` downloads `all-MiniLM-L6-v2` (~90 MB) once into HuggingFace cache. Both lazy-load once as singletons, and preloading `all-MiniLM-L6-v2` on FastAPI startup prevents cold latency on the first chat query.

---

## 5. Phase 2 Merge Plan (Files to Create / Edit)

### New Files
- `backend/app/ai/rag/__init__.py`
- `backend/app/ai/rag/ingest.py` (adapted from teammate's `ingest.py`; stores `{doc_id, document, page, product, chunk_id}`)
- `backend/app/ai/rag/search.py` (adapted from teammate's `chroma_search.py`; reads `document` / `title`, returns `0..1` scores)
- `backend/app/ai/ocr_engine/__init__.py`
- `backend/app/ai/ocr_engine/engine.py` (adapted from teammate's `ocr_service.py`)
- `backend/app/ai/ocr_engine/fields.py` (adapted from teammate's `doc_fields.py`)
- `backend/scripts/reindex.py` (idempotent script re-ingesting all `knowledge_documents` with `status == "indexed"` by `delete_manual` then `ingest_manual`)
- `backend/tests/test_merge_rag_ocr.py` (unit tests for real RAG & OCR helpers using small generated PDFs + mocked heavy model inference, plus keeping stub regression tests)

### Edited Files
- `backend/app/config.py` & `backend/.env.example`: add `RETRIEVER_BACKEND=real`, `OCR_BACKEND=real`, `EMBEDDING_MODEL`, `CHUNK_SIZE`, `CHUNK_OVERLAP`, `INGEST_MAX_PAGES`, `INGEST_OCR_SCANNED_PAGES`.
- `backend/app/ai/retriever.py`: wire `RETRIEVER_BACKEND=stub|real` (preserving stub behavior untouched when `"stub"`, calling `app.ai.rag` when `"real"` with safe fallback `[]` on retrieve runtime error and error logging without stack traces).
- `backend/app/ai/ocr.py`: wire `OCR_BACKEND=stub|real` (preserving `MANDATORY_FIELDS` and `"complete"`/`"incomplete"` filename stub when `"stub"`, calling `app.ai.ocr_engine` cleanly separated from LLM & Chroma when `"real"`, returning a structured safe error dict instead of raising uncaught exceptions on corrupt/empty files).
- `backend/app/main.py`: start background preload thread for `all-MiniLM-L6-v2` in `lifespan` when `RETRIEVER_BACKEND == "real"`.
- `backend/requirements.txt`: append newly installed pinned versions after clean `pip install` in `backend/venv`.
- `backend/tests/conftest.py` (if needed): pin `RETRIEVER_BACKEND="stub"` and `OCR_BACKEND="stub"` as autouse defaults for existing unit test suites (`test_phase_b`, `test_phase_c`, `test_phase_d`) so tests stay fast and offline.
- `docs/MERGE_REPORT.md`: append Phase 2 test/acceptance results and `RETRIEVAL_MIN_SCORE` tuning table.

### Decisions Needed Before "Go"
1. **OCR LLM fallback (`OCR_LLM_FALLBACK`)**: Teammate's `ocr.py` includes an optional Gemini JSON fallback when regex misses fields (`OCR_LLM_FALLBACK=false` by default). Phase 2 Guideline 5 states: *"Keep OCR completely separate from ChromaDB and the LLM."* I plan to **drop** the Gemini fallback inside `ocr.py` so OCR has zero coupling to `google.genai` — please confirm if you want it dropped as specified or kept off behind a flag.
2. **Startup preload in `main.py`**: Phase 2 Item 4 asks to preload the embedding model at app startup in a background thread (`main.py` `lifespan`). Confirming you approve editing `backend/app/main.py` for this 4-line daemon thread (no routers/models/auth/alembic touched).

*Waiting for your **"go"** to execute Phase 2.*

---

## 6. Phase 2 Execution & Acceptance Results (Completed)

Phase 2 has been implemented and verified, and `RETRIEVER_BACKEND` / `OCR_BACKEND` have been switched to `real` in `backend/app/config.py`, `backend/.env.example`, and `backend/.env` (without modifying or printing existing secrets).

### 6.1 Pinned Dependencies, Disk Impact & Resolution Check
- **Python / venv**: Python `3.13.7` in `backend/venv/`
- **Install time & disk impact**: `550.1s`, venv grew from `139.5 MB` -> `2193.1 MB` (`+2053.6 MB`)
- **`pip check`**: exit `0` (`No broken requirements found.`)
- **Clean resolution check (`pip install --dry-run --ignore-installed -r requirements.txt -q`)**: exit `0` (`DRY_RUN_RESOLVE_OK`)
- **Key pinned versions added to `backend/requirements.txt`**:
  - `chromadb==1.5.9`
  - `sentence-transformers==6.3.0`
  - `pymupdf==2.2`
  - `paddlepaddle==3.3.1`
  - `paddleocr==3.8.0`
  - `opencv-python-headless==5.1.0.95`
  - `numpy==2.3.5`
  - `pillow==13.0.0`
  - `PyYAML==6.0.2`
  - `opentelemetry-api==1.46.1`

### 6.2 Model Warm-Up Cache (`scripts/warmup_models.py`)
- `all-MiniLM-L6-v2` loaded in `46.92s` -> `C:\Users\Ranjit singh\.cache\huggingface`
- PaddleOCR v3 (`PP-LCNet_x1_0_doc_ori`, `PP-LCNet_x1_0_textline_ori`, `PP-OCRv6_medium_det`, `PP-OCRv6_medium_rec`) loaded in `36.99s` with `PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK=True` -> `C:\Users\Ranjit singh\.paddlex`

### 6.3 Issues Found & Fixed During Phase 2 Acceptance
1. **`app/ai/rag/__init__.py` module shadowing**: Re-exporting `from app.ai.rag.search import search` shadowed the `app.ai.rag.search` submodule. Removed the re-export from `__init__.py` so `from app.ai.rag import search as rag_search` resolves cleanly.
2. **Missing-placeholder parsing in `app/ai/ocr_engine/fields.py`**: `kyc_form_incomplete.pdf` contains `(Authorized Signatory and Registered Address missing)`. Tightened inline regex label delimiters (`[:#-]+\s*`) and rejected placeholder tokens (`missing`, `n/a`, `none`, `pending`, etc.) in `validate_fields()`.
3. **PaddlePaddle `3.3.1` Windows oneDNN PIR crash on image OCR**: `PaddleOCR.predict()` on CPU raised `NotImplementedError: ConvertPirAttribute2RuntimeAttribute` in `onednn_instruction.cc:118`. Passing `enable_mkldnn=False` to `PaddleOCR(...)` in `app/ai/ocr_engine/engine.py` resolved PNG/image inference cleanly.

### 6.4 Real RAG Acceptance & `RETRIEVAL_MIN_SCORE` Score Table
Ingested all 4 PDFs from `backend/sample_data/manuals/` into an isolated Chroma collection (`metadata` keys verified: `['chunk_id', 'doc_id', 'document', 'page', 'product']`):
- `BA-480_User_Manual_v4.1.pdf`: `4` chunks (`2.20s`)
- `BH-90_User_Manual_v3.0.pdf`: `3` chunks (`0.08s`)
- `NovaScan_XR-200_Manual_v3.2.pdf`: `3` chunks (`0.08s`)
- `ViroQuant_PCR-96_Manual_v1.4.pdf`: `3` chunks (`0.09s`)
- `delete_manual("sample-viroquant")`: `remaining_ids=0`

| Category | Question | Best Score | Decision @ `0.25` | Top Document | Page | Latency (ms) |
|---|---|---:|---|---|---:|---:|
| Relevant (BA-480) | `How often should I calibrate the BA-480 after a reagent change?` | `0.7362` | Answered | `BA-480 Clinical Chemistry Analyzer User Manual` | 3 | 31.6 |
| Relevant (BH-90) | `What does sample aspiration error H-108 indicate on the BH-90?` | `0.5517` | Answered | `BH-90 Hematology Workstation User Manual` | 1 | 33.4 |
| Relevant (NovaScan) | `How do I resolve error code E-204 on the NovaScan XR-200?` | `0.7052` | Answered | `NovaScan XR-200 User Manual` | 3 | 34.6 |
| Relevant (ViroQuant) | `How fast does the ViroQuant PCR-96 complete a 40-cycle assay and what is the footprint?` | `0.6249` | Answered | `ViroQuant PCR-96 User Manual` | 1 | 36.6 |
| Seed / General | `What are the storage requirements for clinical chemistry and PCR reagents?` | `0.4678` | Answered | `BA-480 Clinical Chemistry Analyzer User Manual` | 2 | 26.2 |
| Seed Abstained | `What is the BA-480 cold-chain warranty for lunar orbital stations?` | `0.3388` | Answered pre-LLM (`ABSTAIN` @ `>=0.38`) | `BA-480 Clinical Chemistry Analyzer User Manual` | 2 | 31.3 |
| Unrelated | `warranty on mars` | `0.2868` | Answered pre-LLM (`ABSTAIN` @ `>=0.38`) | `NovaScan XR-200 User Manual` | 3 | 29.8 |

> [!NOTE]
> `RETRIEVAL_MIN_SCORE=0.40` is now set in `backend/.env` and verified against a restarted `uvicorn` server on `127.0.0.1:8000` (`{"status": "ok", "database": "connected"}`): all 4 product queries plus the general storage query (`"What are the storage requirements for clinical chemistry and PCR reagents?"`) answered with `abstained=false` and `3–4` sources, while `"What is the BA-480 cold-chain warranty for lunar orbital stations?"` (`1010.0 ms`) and `"warranty on mars"` (`1334.6 ms`) both abstained pre-LLM (`abstained=true`, `suggest_ticket=true`, `sources=0`).

### 6.5 Real OCR Acceptance (`validate_document`, `OCR_BACKEND=real`)
| Input | Doc Type | Status | Missing Fields | Key Extracted Fields / Behavior |
|---|---|---|---|---|
| `gst_certificate_complete.pdf` (`0.01s`) | GST Certificate | `complete` | `[]` | `company_name`, `gstin=27AABCM1234F1Z5`, `registration_date=2024-04-12`, `address` |
| `trade_license_incomplete.pdf` (`0.01s`) | Trade License | `incomplete` | `["issue_date", "valid_until"]` | `company_name`, `license_number=PMC/TL/2026/4482` |
| `kyc_form_incomplete.pdf` (`0.01s`) | KYC Form | `incomplete` | `["authorized_signatory", "address"]` | `company_name`, `pan_number=AABCM1234F` |
| `distributor_agreement_complete.pdf` (`0.01s`) | Agreement | `complete` | `[]` | `company_name`, `agreement_date=2026-11-18`, `signatory_name=Ananya Rao`, `signature` |
| Rendered `gst_scan.png` (`47.87s`, PaddleOCR v3) | GST Certificate | `complete` | `[]` | Full PaddleOCR extraction matched all 4 GST fields |
| `corrupt.pdf` / `empty.pdf` | GST Certificate | `incomplete` | all 4 | Returned structured error (`"Document extraction failed (OCRError)."`), no exception raised |

### 6.6 `scripts/reindex.py`, Live `uvicorn` Health & Chat Timing, and `pytest`
- **`scripts/reindex.py`**: Exited `0` against Supabase (`indexed=1, skipped_missing=2, failed=0`; re-indexed `NovaScan XR 200 Analyzer Manual.md` with `71` chunks).
- **Live `uvicorn` probe**:
  - `GET /api/health` ready in `6068.9 ms`: `{"status": "ok", "database": "connected", "version": "0.1.0"}`.
  - First chat (`How often should I calibrate the BA-480 after a reagent change?`): `14059.8 ms`, `abstained=False`, `sources_count=4`, `first_doc="BA-480 Clinical Chemistry Analyzer User Manual"`.
  - Second chat (`What is the warranty on mars?`): `1438.0 ms`, `abstained=True`, `suggest_ticket=True`.
- **Final `pytest -v` (after setting `RETRIEVER_BACKEND=real` & `OCR_BACKEND=real` defaults)**: `33 passed` in `53.38s` (0 failed, 0 skipped).

### 6.7 Changed & Created Files (No Commits Made)
- **Modified**: `backend/.env.example`, `backend/app/ai/ocr.py`, `backend/app/ai/retriever.py`, `backend/app/config.py`, `backend/app/main.py`, `backend/requirements.txt`, `backend/tests/conftest.py` (plus non-tracked `backend/.env`)
- **Created**: `backend/app/ai/rag/__init__.py`, `backend/app/ai/rag/ingest.py`, `backend/app/ai/rag/search.py`, `backend/app/ai/ocr_engine/__init__.py`, `backend/app/ai/ocr_engine/engine.py`, `backend/app/ai/ocr_engine/fields.py`, `backend/scripts/reindex.py`, `backend/scripts/warmup_models.py`, `backend/tests/test_merge_rag_ocr.py`, `docs/MERGE_REPORT.md`

