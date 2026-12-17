# How we test — local OCR evaluation

Ruleset for measuring how accurately local OCR readers transcribe Swedish typewritten pages, and
whether three of them can be combined for two-of-three voting. It covers the OCR evaluation in this
folder only. The classifier evaluation is described in `how-we-test.md`.

## 1. What is measured

Each reader transcribes the same page images. Its output is compared word by word with a proofread
reference. Four figures are computed per reader:

| Figure | Meaning |
|---|---|
| Missing or wrong | Reference words in replaced or deleted spans of the alignment. |
| Added or wrong | Output words in replaced or inserted spans of the alignment. |
| Seconds per page | Wall time per page, including the reader's own pre-processing, excluding model loading. |
| Shared errors | For a pair or triple of readers, the reference positions where at least two of them fail. |

A two-of-three vote needs readers that are each accurate and that do not fail on the same words.
Two readers sharing a weakness outvote the one that is right, so the shared-error count is how often
a vote would lose.

## 2. Fixed inputs

- **Pages:** five scanned pages of Swedish typewritten text from one public-authority report:
  running text and one form footer. 300 dpi, 2480 x 3507, grayscale JPEG. The pages are stored
  landscape with a rotation flag in the PDF and are rotated upright before reading.
- **Reference:** a proofread transcription, 2 923 words, built from a Tesseract reading and
  corrected word by word against the page image. If it favours any reader, it favours Tesseract.
- **Confidentiality:** the page content is confidential. Page images, reference text and reader
  output stay outside this repository.
- **Prompt for vision-language models:** "Transcribe all text on this Swedish document page
  exactly, line by line. Do not add, translate or summarize anything. Output only the text.",
  temperature 0.
- **Host:** NVIDIA GeForce RTX 3060 12 GB (driver 620.73.04), Intel Xeon E5-2680 v3 (12 cores,
  24 threads), 62 GB RAM. Everything runs locally; the network is used only to download packages and
  models.

Changing a page, the reference, or a reader's configuration starts a new run. Do not compare results
across a change to the pages or the reference.

## 3. Readers and configurations

### Conventional OCR tools

| Reader | Version | Configuration |
|---|---|---|
| Tesseract | 5.3.4 | `-l swe --psm 4` |
| PaddleOCR | 3.8.0, PaddlePaddle-GPU 3.2.0 (CUDA 12.6) | detection `PP-OCRv5_server_det`, recognition `latin_PP-OCRv5_mobile_rec`; orientation, unwarping and text-line orientation off |
| Surya | 0.17.1, transformers 4.57.6 | default detection and recognition models of that release (`text_detection/2025_05_07`, `text_recognition/2025_09_23`) |
| docTR | 1.2.0 | detection `fast_base`; recognition `crnn_vgg16_bn` (default) and `Felix92/doctr-torch-parseq-multilingual-v1` |
| EasyOCR | 1.7.2 | languages `sv`, `en` |
| Kraken | 7.3 | `binarize segment -bl ocr`, model CATMuS-Print large (10.5281/zenodo.10592716), CPU |
| TrOCR | `microsoft/trocr-large-printed`, `-handwritten` | line images cut from Tesseract's line boxes (positions only, not text), fp16 |

### Document transformer models

| Reader | Model | Configuration |
|---|---|---|
| GOT-OCR 2.0 | `stepfun-ai/GOT-OCR-2.0-hf` | bf16, plain mode; patch mode (`crop_to_patches`, 3 patches) also tried |
| Florence-2 | `florence-community/Florence-2-large` | task `<OCR_WITH_REGION>`, 3 beams |
| Granite-Docling | `ibm-granite/granite-docling-258M` | prompt "Convert this page to docling.", tags stripped |
| MinerU 2.5 | `opendatalab/MinerU2.5-2509-1.2B` | `mineru-vl-utils` 2.0.10, transformers backend, two-step extract |

### Vision-language models (Ollama)

| Reader | Ollama |
|---|---|
| qwen2.5vl:7b | 0.40.17 |
| gemma3:4b | 0.40.17 |
| gemma3:12b | 0.40.17 |
| minicpm-v:8b | 0.40.17 |
| llama3.2-vision:11b | 0.22.1 (not supported by 0.40.17) |

Shared software for the Python readers: PyTorch 2.15.0 (CUDA 13.2), transformers 5.27.1 unless
stated.

## 4. Run procedure

1. Rotate the page images upright and check one by eye.
2. Give each tool family its own Python environment. PaddlePaddle carries its own CUDA stack, and
   Surya 0.17 needs transformers 4.
3. Point every model cache at one folder outside the home directory (`HF_HOME`,
   `DOCTR_CACHE_DIR`, `PADDLE_PDX_CACHE_HOME`, `MODEL_CACHE_DIR`), so nothing is fetched twice and
   removal is one folder.
4. Run one reader at a time on the GPU, so time per page is not shared with another job.
5. Write one text file per page per reader.
6. Score all readers with the same scorer, including readers measured earlier, so the figures are
   comparable.
7. Compute shared errors for the readers that pass.
8. Check a surprisingly good result against the provenance of the reference before reporting it.

## 5. Outputs and naming

- Conclusion: `results/ocr/ocr-conclusion-<YYYY-MM-DD>.md`, dated by the run.
- Running conclusion: `results/sensitive/ocr/ocr-conclusion.md`, updated after every run. It may
  quote page content and reader output, so it stays in the git-ignored sensitive folder.
- Redacted running conclusion: `results/ocr/ocr-conclusion-redacted.md`, a copy of the running
  conclusion that describes instead of quoting. Redo it after every update of the running conclusion.
- Raw reader output and the scoring scripts stay outside the repository, because they contain or
  point to the confidential pages. The scripts are kept in the private project that holds the
  pages, under `dev/tools/ocr_bench/`: `render_calib.py` recreates the page images, one
  `t_<reader>.py` per Python reader, `run_tesseract_ollama.py` for Tesseract and the Ollama models,
  `score.py` and `overlap.py` for the figures.
- The dated and redacted conclusions name readers, versions and counts only. They do not quote page
  content or reader output.

## 6. Reporting rules

- Report only what the scorer printed. If a number is not in the scorer's output, it is not a
  result.
- Words are split on whitespace and aligned with Python `difflib.SequenceMatcher`, no autojunk.
  Line breaks and line order do not count; only the word sequence does.
- Per-page counts are given as missing/added for pages 1 to 5.
- A reader **passes** when its error counts are in the same range as the Tesseract baseline and it
  invents no text.
- State plainly which readers were not run, and why.

## 7. Interpreting results

- Rank by both counts. A low "missing" with a high "added" means the reader invents or repeats text.
- Added counts in the thousands mean a repetition loop, not a reading error.
- A reader that fails systematically on å, ä or ö lacks the characters in its vocabulary. Look for
  another model before judging the tool.
- A word that every passing reader gets "wrong" in the same way is more likely an error in the
  reference.
- Five pages give each good reader only a handful of errors. The ranking of the best readers is
  indicative, not settled.

## 8. Known limits

- Only easy material: clean, typewritten running text. Handwriting, poor scans or phone photos,
  tables and forms, English pages, stamps and heavy headers are not tested. A test on such pages
  needs its own reference.
- Surya 2.5, the current release, needs a vLLM or llama.cpp server and was not run.
- Quantisation and prompt wording for the Ollama models were not varied.
