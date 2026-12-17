# Conclusion — splitting scanned bundles, 2026-12-13

**Scope:** six methods for document starts (levels 1–2) and three for journal entries (level 3), and
four vision models on both tasks, on
three scanned bundles of Swedish case files, 375 pages, 23 case groups, 131 documents, 181 journal
entries on 67 pages.
**Sources:** the scorers' output; page text, model answers and reference stay outside the repository.
**Method:** `split-how-we-test.md` in the parent folder.

## 1. Headline

**The page counter (A) is the best single method:** 116 of 128 document starts, 2 false starts,
110 of 131 documents cut exactly right. All 12 misses are pages without a counter: e-mail, fax,
attachments, a photo.

**qwen2.5vl:7b on page pairs finds 8 of those 12.** On its own it is weaker (67 of 131 documents
right), because it gives 24 false starts.

**Journal entries are found almost completely.** The independent test, qwen2.5vl, found 175 of 181
entries with no false entries.

**Of four vision models, only qwen2.5vl:7b was usable.** gemma3:4b, gemma3:12b and minicpm-v:8b
answered "same document" on almost every page pair, and invented journal entries. The prompts were
tuned on qwen2.5vl only, so the comparison favours it (section 4).

## 2. Levels 1–2: document starts

128 non-trivial document starts, 20 non-trivial case-group starts.

| Method | TP | FP | FN | Precision | Recall | F1 | Whole documents | Case-group starts |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **A Page counter** | 116 | **2** | 12 | **0.98** | 0.91 | **0.94** | **110/131** | 19/20 |
| B Header change | 110 | 169 | 18 | 0.39 | 0.86 | 0.54 | 32/131 | 17/20 |
| C Text similarity | 96 | 75 | 32 | 0.56 | 0.75 | 0.64 | 39/131 | 17/20 |
| D Counter, else header | **126** | 32 | **2** | 0.80 | **0.98** | 0.88 | **110/131** | 19/20 |
| E qwen2.5vl, page pair | 100 | 24 | 28 | 0.81 | 0.78 | 0.79 | 67/131 | 17/20 |
| F Two of three (A, B, E) | 115 | 15 | 13 | 0.88 | 0.90 | 0.89 | 94/131 | 18/20 |

- A's 12 misses are all pages without a counter. E finds 8 of them.
- A's 2 false starts are pages whose counter does not begin at 1 on the first page that has one.
- D finds almost every start but adds 30 false starts on pages without a counter.

## 3. Level 3: journal entries

| Method | TP | FP | FN | Precision | Recall | Type right | Pages right |
|---|---:|---:|---:|---:|---:|---:|---:|
| Date block, Tesseract (used to build the reference) | 178 | 0 | 3 | 1.00 | 0.98 | 174/178 | 64/67 |
| Date block, PaddleOCR (used to build the reference) | 178 | 0 | 3 | 1.00 | 0.98 | 177/178 | 64/67 |
| **qwen2.5vl:7b (independent)** | **175** | **0** | 6 | **1.00** | 0.97 | 171/175 | 61/67 |

- The date-block methods miss the same 3 entries: single-entry journal printouts with a different
  form that has no type row. qwen2.5vl finds all three.
- qwen2.5vl misses 6 entries, one each on 6 pages.

## 4. Vision models compared

Same images, prompts and settings for all. The prompts were written and tried on qwen2.5vl:7b only
(the page-pair prompt on 8 pairs) and given unchanged to the others.

Page pairs, 372 pairs, 128 non-trivial document starts:

| Model | TP | FP | FN | Whole documents | Answered "same" | Answered "new" |
|---|---:|---:|---:|---:|---:|---:|
| **qwen2.5vl:7b** | **100** | 24 | **28** | **67/131** | 248 | 124 |
| minicpm-v:8b | 20 | 8 | 108 | 2/131 | 344 | 28 |
| gemma3:12b | 3 | 3 | 125 | 0/131 | 366 | 6 |
| gemma3:4b | 0 | 0 | 128 | 0/131 | 372 | 0 |

Journal entries, 181 entries on 67 pages:

| Model | TP | FP | FN | Type right | Pages right |
|---|---:|---:|---:|---:|---:|
| **qwen2.5vl:7b** | **175** | **0** | **6** | **171/175** | **61/67** |
| gemma3:12b | 168 | 20 | 13 | 152/168 | 48/67 |
| gemma3:4b | 155 | 67 | 26 | 92/155 | 26/67 |
| minicpm-v:8b | 125 | 36 | 56 | 94/125 | 20/67 |

- About two thirds of the pairs are continuations. A model that cannot tell the pages apart answers
  "same" and finds nothing; gemma3:4b did so on all 372 pairs.
- The same order as in the OCR evaluation: qwen2.5vl read the pages best there, the others failed.
  Why the others fail here is not measured.
- llama3.2-vision:11b was not run: it needs an older Ollama.

## 5. Tried and dropped

- qwen2.5vl on single pages ("is this the first page of a document?") answered "first" for every
  page and was stopped early.

## 6. Recommendation

- **Levels 1–2:** use the page counter. Where a page has no counter, ask qwen2.5vl with the page
  pair. This combination was not part of the run; its figures follow from the tables (at most
  8 of the 12 misses recovered) but were not scored.
- **Level 1:** take case-group boundaries from the page map; no method separates them from document
  starts.
- **Level 3:** the date block in PaddleOCR text, with qwen2.5vl as the second reading; the two
  disagree on 9 pages, and those are the pages to check by eye.

## 7. Limits

- One case file and one journal layout.
- The page counter is one of the signatures the reference was built from.
- The level-3 date-block figures are not an independent test.
- The prompts were tuned on qwen2.5vl:7b only; the other models were not given the same chance.
- The pages were turned upright before any reader saw them; no model was tried on the pages as they
  lie in the PDF.
- qwen2.5vl took about 5–10 seconds per page pair on the host in `ocr-how-we-test.md` (sample of 8);
  the full run was not timed.
