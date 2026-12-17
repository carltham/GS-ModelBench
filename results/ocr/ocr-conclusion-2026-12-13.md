# Conclusion — local OCR evaluation, 2026-12-13

**Scope:** 16 local OCR readers (seven conventional tools, four document transformer models, five
vision-language models via Ollama) in 19 configurations (docTR, TrOCR and GOT-OCR in two each),
transcribing five scanned
pages of Swedish typewritten text, 2 923 reference words.
**Sources:** the scorer's output for each reader; the raw output stays outside the repository.
**Method:** `ocr-how-we-test.md` in the parent folder.

## 1. Headline

**Tesseract + PaddleOCR + Surya 0.17** can be combined for two-of-three voting. All three are
conventional OCR tools that do not invent text, all three are at or below the Tesseract baseline,
and they share at most one wrong word in 2 923. That word is probably an error in the reference.

## 2. Results

Per page given as missing/added for pages 1 to 5.

| Reader | Missing or wrong | Added or wrong | Seconds per page | Per page | Verdict |
|---|---:|---:|---|---|---|
| **PaddleOCR** | **2** | **2** | 1–3 | 0/0 1/1 0/0 0/0 1/1 | pass, best |
| **Surya 0.17** | **3** | 9 | 2–13 | 0/0 1/1 2/2 0/0 0/6 | pass; the 6 added on page 5 are a dotted line and page numbers the reference leaves out |
| **Tesseract** | 9 | 7 | 1–6 | 3/2 2/2 1/1 3/2 0/0 | pass, baseline |
| qwen2.5vl:7b | 24 | 21 | 10–39 | 10/9 5/4 5/4 4/4 0/0 | pass |
| docTR, multilingual | 25 | 23 | 1–3 | 5/4 6/6 8/7 6/6 0/0 | pass |
| EasyOCR | 95 | 96 | 1–9 | 24/25 22/21 28/30 20/19 1/1 | weak |
| Granite-Docling | 77 | 587 | 54–779 | 21/21 16/17 21/20 4/3 15/526 | fail: loops on the short last page |
| GOT-OCR, plain | 167 | 167 | 4–69 | 67/68 48/45 44/45 7/7 1/2 | fail: invents words |
| GOT-OCR, patch | 655 | 983 | 4–93 | 281/235 193/552 46/23 133/171 2/2 | fail |
| MinerU 2.5 | 512 | 468 | 12–77 | 170/157 123/110 131/123 85/75 3/3 | fail: invents words, inserts foreign script |
| docTR, default | 712 | 710 | 1–3 | 201/200 197/197 199/198 110/110 5/5 | fail: vocabulary has no å |
| Kraken | 720 | 721 | 29–50 | 202/203 200/199 197/197 115/115 6/7 | fail: reads å as â; only historical print models available |
| TrOCR, handwritten | 1 365 | 1 523 | 1–13 | 391/443 351/384 419/454 194/227 10/15 | fail |
| Florence-2 | 2 716 | 766 | 3–100 | 784/288 734/72 855/142 338/259 5/5 | fail: skips most text |
| TrOCR, printed | 2 902 | 2 872 | 1–15 | 820/814 768/760 880/867 412/409 22/22 | fail: upper case only, no å ä ö |
| gemma3:4b | 1 474 | 637 | – | 470/163 392/179 522/154 89/141 1/0 | fail |
| gemma3:12b | 1 380 | 13 154 | up to 459 | 461/376 364/193 489/12533 66/52 0/0 | fail: repetition loop |
| minicpm-v:8b | 2 459 | 25 837 | up to 342 | 768/7779 617/8714 741/9263 325/55 8/26 | fail: invents text |
| llama3.2-vision:11b | 2 666 | 46 512 | up to 891 | 616/5594 763/1 855/20413 414/32 18/20472 | fail: invents text, loops |

## 3. Shared errors

Reference positions not reproduced exactly: Tesseract 9, PaddleOCR 2, Surya 3, docTR multilingual
25, qwen2.5vl 24, EasyOCR 95.

| Triple | All three wrong | At least two wrong |
|---|---:|---:|
| **Tesseract + PaddleOCR + Surya** | 1 | **1** |
| PaddleOCR + Surya + docTR | 1 | 1 |
| PaddleOCR + Surya + qwen2.5vl | 1 | 1 |
| Tesseract + PaddleOCR + qwen2.5vl | 1 | 2 |
| Tesseract + PaddleOCR + docTR | 1 | 3 |
| Tesseract + Surya + docTR | 1 | 3 |
| Tesseract + docTR + qwen2.5vl | 1 | 4 |
| Tesseract + PaddleOCR + EasyOCR | 1 | 5 |
| Tesseract + qwen2.5vl + EasyOCR | 1 | 6 |
| Tesseract + docTR + EasyOCR | 2 | 10 |

The single position all six passing readers miss is one word on page 2 where the reference has a
stray character and lacks an ä. All readers agree with each other and not with the reference.

## 4. What the numbers say

- The conventional tools beat the vision-language models on clean typewritten text: PaddleOCR,
  Surya and Tesseract make 2–9 errors; the best vision-language model, qwen2.5vl, makes 24.
- Every reader that failed did so in one of three ways: missing characters (å, ä, ö), invented
  text, or repetition loops. Only the last two are dangerous for evidence, because the output reads
  as plausible Swedish.
- Shared errors among the three best readers are almost nil, so a vote between them adds safety
  rather than repeating the same mistake.
- Speed is no obstacle: the three best readers need at most 13 seconds per page.

## 5. Recommendation

- Use **Tesseract + PaddleOCR + Surya 0.17** as the three voting readers.
- Keep **qwen2.5vl** to decide lines where the vote is split, not as a voter.
- Keep **docTR with the multilingual model** as a reserve reader.
- Remove the failed readers. Done on 2026-12-13: disk use fell from 41 GB to 21 GB.

## 6. Limits of this conclusion

- Only easy material: clean, typewritten running text. Not tested: handwriting, poor scans or phone
  photos, tables and forms, English pages, stamps and heavy headers.
- Five pages, one document. The ranking of the three best readers rests on a handful of errors each.
- Surya 2.5, the current release, was not run. It is a vision-language model built on Qwen3.5 and
  needs a vLLM or llama.cpp server. Surya 0.17.1 uses its own models.
- Quantisation and prompt wording for the Ollama models were not varied.
- The reference is derived from a Tesseract reading, which may favour Tesseract slightly.

## 7. Environment notes

- Surya 0.17 fails on transformers 5 with `SuryaDecoderConfig has no attribute pad_token_id`; it
  runs on transformers 4.57.6.
- docTR's default recognizer is trained with a French vocabulary; Swedish needs the multilingual
  parseq model.
- GOT-OCR on transformers 5 needs the pixel values cast to bf16 explicitly.
- TrOCR on transformers 5 leaves the sinusoidal position table on the meta device; it must be
  rebuilt and moved to the GPU after loading.
- Disk: about 41 GB for all readers, 21 GB after removing the failed ones. Each environment carries
  its own copy of PyTorch or PaddlePaddle.
- Transformers 5 downloaded small kernel code packages from the Hugging Face Hub on its own for some
  models.
