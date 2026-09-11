"""
Extracts plain text from an uploaded resume file (PDF, DOCX-as-text-fallback, or .txt).
Keeping this isolated from everything else means the rest of the pipeline never has
to care what file format the user uploaded — it always works with plain text.
"""
import os
import fitz  # PyMuPDF


class UnsupportedFileType(Exception):
    pass


def extract_text_from_file(file_path: str) -> str:
    ext = os.path.splitext(file_path)[1].lower()

    if ext == ".pdf":
        return _extract_from_pdf(file_path)
    elif ext == ".txt":
        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            return f.read()
    else:
        raise UnsupportedFileType(
            f"Unsupported file type '{ext}'. Please upload a PDF or .txt file."
        )


def _extract_from_pdf(file_path: str) -> str:
    text_parts = []
    with fitz.open(file_path) as doc:
        for page in doc:
            text_parts.append(page.get_text())
    text = "\n".join(text_parts).strip()

    if not text:
        raise ValueError(
            "Could not extract any text from this PDF. It may be a scanned image "
            "rather than a text-based PDF — try exporting it directly from Word/Docs instead."
        )
    return text
