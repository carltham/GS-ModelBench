# How we test — splitting scanned bundles into documents and entries

Ruleset for measuring how accurately local methods find where a document starts in a scanned bundle,
and where a journal entry starts inside a journal. It covers the split evaluation in this folder only.
The classifier evaluation is described in `how-we-test.md`, the OCR evaluation in `ocr-how-we-test.md`.

## 1. What is measured

The split is measured at three levels against a hand-built reference:

| Level | Unit | Question |
|---|---|---|
| 1 | Case group | Where does a new case group start in a bundle? |
| 2 | Document | Where does a new document start (letter, decision, form, e-mail, attachment, journal)? |
| 3 | Journal entry | Where does a new entry start inside a journal document? |

Levels 1 and 2 are scored per page: each method says, for every page, whether a new document starts
on it. The first page of a bundle is always a start and is left out of the counts.

| Figure | Meaning |
|---|---|
| TP, FP, FN | Document starts found, false starts, starts missed (level 2). |
| Precision, recall, F1 | From TP, FP and FN. |
| Whole documents | Documents cut exactly right: the start found, no false start inside, and the next start found. |
| Case-group starts | Level-1 starts found. The methods cannot tell a case-group start from a document start; this is recall only. |

Level 3 is scored per journal page, given the right documents (the level-2 reference). An entry is
matched by page and date.

| Figure | Meaning |
|---|---|
| TP, FP, FN, precision, recall | Entries matched, extra, missed. |
| Type right | Matched entries whose type field is also exact. |
| Pages right | Journal pages where the set of entry dates is exactly right. |

## 2. Fixed inputs

- **Material:** three scanned bundles of Swedish social-services case files, 375 pages: 300 dpi
  grey scans, plus pages with screenshots, faxes, photos and printed e-mail. Rendered at 150 dpi grey
  for the methods.
- **Reference:** built by hand from page signatures (page counter, first lines, header block) and a
  visual check of every uncertain page. Level 1: 23 case groups. Level 2: 131 documents. Level 3:
  181 entries in 11 journal documents, 67 pages.
- **Text:** each page is read once by Tesseract and once by PaddleOCR (see `ocr-how-we-test.md`);
  the methods use that text, nothing is read again.
- **Confidentiality:** the material is confidential. Page images, text, reference and model answers
  stay outside this repository.
- **Host:** as in `ocr-how-we-test.md`.

Changing the reference or a method's rule or prompt starts a new run.

## 3. Methods

### Levels 1–2

| Method | Rule |
|---|---|
| A Page counter | A counter such as "1(7)", "Sida 1 av 7" or "1/7" on the page. Start when the counter is 1, when the previous page had no counter, was its last page, or had another total, or when the previous page was last of its count and this page has none. |
| B Header change | The words in the top 15 % of the page compared with the previous page; start when the Jaccard overlap is below 0.3. |
| C Text similarity | TF-IDF cosine between the whole page and the previous page; start below 0.15. |
| D Counter, else header | A where either page has a counter, B otherwise. |
| E qwen2.5vl:7b, page pair | The previous and the current page as two images; the answer SAMMA (same) or NYTT (new). |
| F Two of three | Start when at least two of A, B and E say start. |

Thresholds were set before the run and not tuned on the reference.

### Level 3

| Method | Rule |
|---|---|
| Date block, Tesseract | A line "Datum <date>"; the type from the following lines. |
| Date block, PaddleOCR | A box "Datum" with a date to its right on the same row; the type one row below. |
| qwen2.5vl:7b | The page image; the model lists every Datum/Typ/Rubrik block as JSON. |

### Vision models compared

The page-pair and entry prompts were also run, unchanged, with every other vision model that took part
in the OCR evaluation and runs in the current Ollama: gemma3:4b, gemma3:12b and minicpm-v:8b.
llama3.2-vision:11b needs an older Ollama and was not run.

### Prompts (Ollama, temperature 0, context 8 192)

Both prompts were written and tried on qwen2.5vl:7b only (the page-pair prompt on 8 pairs), and then
given to the other models without trying them there. The comparison therefore favours qwen2.5vl.

- Page pair: "Bild 1 och bild 2 är två sidor som ligger efter varandra i en bunt med handlingar. Är
  bild 2 en fortsättning på samma dokument som bild 1, eller börjar ett NYTT dokument på bild 2 (nytt
  brev, nytt beslut, nytt formulär, ny e-post, ny bilaga)? Svara med exakt ett ord: SAMMA eller NYTT."
- Entries: "På sidan finns journalanteckningar. Varje anteckning börjar med ett block med fälten
  Datum, Typ, Rubrik och Upprättad av. Lista varje sådant block som finns på sidan, i ordning
  uppifrån. Svara bara med JSON: [{"datum":"ÅÅÅÅ-MM-DD","typ":"...","rubrik":"..."}]. Finns inget
  block, svara []."

## 4. Run procedure

1. Render every page at 150 dpi grey and check the count against the page map. The pages must be
   upright: the scans lie on their side in the PDF, and every reader fails on them as they lie.
2. Read every page once with PaddleOCR and keep the boxes.
3. Run each vision model with the same images, prompts and settings, one model at a time; answers
   are written one line per page so a stopped run resumes.
4. Score levels 1–2 and level 3 with the same scorers for all methods.
5. List every miss and false start of the best method and look at the pages.

## 5. Outputs and naming

- Conclusion: `results/split/split-conclusion-<YYYY-MM-DD>.md`, dated by the run.
- Scripts, page text, model answers and the reference stay with the private project that holds the
  material, because they contain or point to it.
- The conclusion names methods and counts only.

## 6. Reporting rules

- Report only what the scorers printed.
- Say which methods took part in building the reference. Their figures are not an independent test.
- State plainly which methods were tried and dropped, and why.

## 7. Interpreting results

- At levels 1–2, "whole documents" matters more than F1: one false start inside a document spoils
  it as much as a missed start.
- A method that says "start" on almost every page has high recall and no value; look at the false
  starts. The reverse holds too: about two thirds of all page pairs are continuations, so a model
  that always answers "same" looks reasonable on accuracy and finds nothing. Count its "new" answers.
- Pages without a page counter (e-mail, fax, photo, attachment) are where rules fail; check those
  separately.

## 8. Known limits

- One case file, one authority, one journal layout. Another layout needs its own reference.
- The page counter is also one of the signatures the reference was built from, so method A is
  somewhat favoured.
- The level-3 date-block methods were used to build the level-3 reference and are not independent;
  only the vision model is.
- No method tells a case-group start from a document start.
- The prompts were tuned on qwen2.5vl:7b only. A fair comparison gives every model the same chance to
  try a few wordings on the same small sample before the full run. This was not done.
- Quantisation was not varied.
