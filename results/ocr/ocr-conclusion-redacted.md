# Conclusion — local OCR evaluation, current

The running conclusion: updated after every run. Dated files beside it are snapshots of a single
run and are not changed: `ocr-conclusion-2026-12-13.md`.

Filtered copy of `results/sensitive/ocr/ocr-conclusion.md`: quoted page content and reader output are
replaced by descriptions. Everything else is unchanged.

**Last updated:** 2026-12-17.
**Scope:** 23 local OCR readers in 26 configurations, 25 of them run on 2026-12-13 and on
2026-12-16/17 (Phi-4 on page 1 only, Surya 2.5 not run),
transcribing five scanned pages of Swedish typewritten text, 2 923 reference words.
**Sources:** the scorer's output for each reader; the raw output stays outside the repository.
**Method:** `ocr-how-we-test.md` in the parent folder.

## 1. Headline

**Tesseract + PaddleOCR + Surya 0.17** remain the three voting readers. None of the six models
added on 2026-12-16/17 beats them. The best new model, Unlimited-OCR, makes 20 errors against 2–9
for the three. Unlimited-OCR and GLM-OCR are better tie-breakers than qwen2.5vl: on the 12 words
where at least one of the three is wrong, each gets none wrong, against 1 for qwen2.5vl, once the
error in the reference is left out.

## 2. Results

Per page given as missing/added for pages 1 to 5. Run: 12-13 = 2026-12-13, 12-16 = 2026-12-16/17.

| Reader | Run | Missing or wrong | Added or wrong | Seconds per page | Per page | Verdict |
|---|---|---:|---:|---|---|---|
| **PaddleOCR** | 12-13 | **2** | **2** | 1–3 | 0/0 1/1 0/0 0/0 1/1 | pass, best |
| **Surya 0.17** | 12-13 | **3** | 9 | 2–13 | 0/0 1/1 2/2 0/0 0/6 | pass; the 6 added on page 5 are a dotted line and page numbers the reference leaves out |
| **Tesseract** | 12-13 | 9 | 7 | 1–6 | 3/2 2/2 1/1 3/2 0/0 | pass, baseline |
| Unlimited-OCR | 12-16 | 20 | 20 | 18–132 | 6/6 3/3 3/3 7/7 1/1 | pass; errors mostly å read as ä |
| qwen2.5vl:7b | 12-13 | 24 | 21 | 10–39 | 10/9 5/4 5/4 4/4 0/0 | pass |
| docTR, multilingual | 12-13 | 25 | 23 | 1–3 | 5/4 6/6 8/7 6/6 0/0 | pass |
| Unlimited-OCR-2 | 12-16 | 26 | 26 | 27–196 | 6/6 7/7 3/3 8/8 2/2 | pass; errors mostly å/ä, a capital Å read as A, and one misspelt word |
| GLM-OCR | 12-16 | 28 | 22 | 7–61 | 4/3 13/12 8/7 1/0 2/0 | pass; drops page numbers |
| DeepSeek-OCR | 12-16 | 36 | 25 | 5–101 | 14/8 10/8 7/6 4/3 1/0 | pass, with care: corrects the original's spelling, drops the possessive -s from one word seven times (six on page 2), drops the first line of page 1 |
| EasyOCR | 12-13 | 95 | 96 | 1–9 | 24/25 22/21 28/30 20/19 1/1 | weak |
| Granite-Docling | 12-13 | 77 | 587 | 54–779 | 21/21 16/17 21/20 4/3 15/526 | fail: loops on the short last page |
| GOT-OCR, plain | 12-13 | 167 | 167 | 4–69 | 67/68 48/45 44/45 7/7 1/2 | fail: invents words |
| GOT-OCR, patch | 12-13 | 655 | 983 | 4–93 | 281/235 193/552 46/23 133/171 2/2 | fail |
| MinerU 2.5 | 12-13 | 512 | 468 | 12–77 | 170/157 123/110 131/123 85/75 3/3 | fail: invents words, inserts foreign script |
| docTR, default | 12-13 | 712 | 710 | 1–3 | 201/200 197/197 199/198 110/110 5/5 | fail: vocabulary has no å |
| Kraken | 12-13 | 720 | 721 | 29–50 | 202/203 200/199 197/197 115/115 6/7 | fail: reads å as â; only historical print models available |
| TrOCR, handwritten | 12-13 | 1 365 | 1 523 | 1–13 | 391/443 351/384 419/454 194/227 10/15 | fail |
| Florence-2 | 12-13 | 2 716 | 766 | 3–100 | 784/288 734/72 855/142 338/259 5/5 | fail: skips most text |
| TrOCR, printed | 12-13 | 2 902 | 2 872 | 1–15 | 820/814 768/760 880/867 412/409 22/22 | fail: upper case only, no å ä ö |
| SmolVLM-Instruct | 12-16 | 2 900 | 1 828 | 1–161 | 826/0 764/1812 874/14 417/0 19/2 | fail: nearly empty on four pages, invents text on one |
| Phi-4-multimodal | 12-16 | 636 of 827 | 46 | over an hour | 636/46 on page 1, pages 2–5 not run | fail, run stopped: replaces words with similar Swedish words, some of which change the meaning, then repeats a word fragment to the token limit |
| gemma3:4b | 12-13 | 1 474 | 637 | – | 470/163 392/179 522/154 89/141 1/0 | fail |
| gemma3:12b | 12-13 | 1 380 | 13 154 | up to 459 | 461/376 364/193 489/12533 66/52 0/0 | fail: repetition loop |
| minicpm-v:8b | 12-13 | 2 459 | 25 837 | up to 342 | 768/7779 617/8714 741/9263 325/55 8/26 | fail: invents text |
| llama3.2-vision:11b | 12-13 | 2 666 | 46 512 | up to 891 | 616/5594 763/1 855/20413 414/32 18/20472 | fail: invents text, loops |
| Surya 2.5 | – | – | – | – | – | not run: needs a vLLM or llama.cpp server |

## 3. Shared errors

Reference positions not reproduced exactly: Tesseract 9, PaddleOCR 2, Surya 3, Unlimited-OCR 20,
qwen2.5vl 24, docTR multilingual 25, Unlimited-OCR-2 26, GLM-OCR 28, DeepSeek-OCR 36, EasyOCR 95.

| Triple | All three wrong | At least two wrong |
|---|---:|---:|
| **Tesseract + PaddleOCR + Surya** | 1 | **1** |
| PaddleOCR + Surya + Unlimited-OCR | 1 | 1 |
| PaddleOCR + Surya + GLM-OCR | 1 | 1 |
| PaddleOCR + Surya + DeepSeek-OCR | 1 | 1 |
| PaddleOCR + Surya + docTR | 1 | 1 |
| PaddleOCR + Surya + qwen2.5vl | 1 | 1 |
| Tesseract + PaddleOCR + qwen2.5vl | 1 | 2 |
| Tesseract + PaddleOCR + docTR | 1 | 3 |
| Tesseract + Surya + docTR | 1 | 3 |
| docTR + qwen2.5vl + Unlimited-OCR-2 | 1 | 2 |
| docTR + qwen2.5vl + Unlimited-OCR | 1 | 6 |
| docTR + GLM-OCR + DeepSeek-OCR | 1 | 12 |

The single position all readers miss is one word on page 2 where the reference has a stray
character and lacks an ä. All readers agree with each other and not with the reference.

**Tie-breaker.** Tesseract, PaddleOCR and Surya together get 12 reference words wrong, where at
least one of them is wrong. A tie-breaker reading those 12 words:

| Tie-breaker | Wrong of the 12 | Without the reference error |
|---|---:|---:|
| Unlimited-OCR | 1 | 0 |
| GLM-OCR | 1 | 0 |
| DeepSeek-OCR | 1 | 0 |
| qwen2.5vl | 2 | 1 |
| Unlimited-OCR-2 | 2 | 1 |
| docTR, multilingual | 3 | 2 |

## 4. What the numbers say

- The conventional tools beat the vision-language models on clean typewritten text: PaddleOCR,
  Surya and Tesseract make 2–9 errors; the best vision-language model, Unlimited-OCR, makes 20.
- The dedicated OCR models released since the first run (Unlimited-OCR, GLM-OCR, DeepSeek-OCR) come
  closer to the conventional tools than the general vision-language models: 20–36 errors, against
  2–9 for the conventional tools, 24 for qwen2.5vl and hundreds or thousands for the other
  vision-language models. Only Unlimited-OCR beats qwen2.5vl.
- Their remaining errors are mostly å, ä and ö. They read Swedish, but were not trained on it.
- Every reader that failed did so in one of three ways: missing characters (å, ä, ö), invented
  text, or repetition loops. Only the last two are dangerous for evidence, because the output reads
  as plausible Swedish. A fourth kind of error appears in Phi-4, which failed,
  and DeepSeek-OCR, which passed: they correct or replace words, which changes the document while
  it still reads well.
- Shared errors among the three best readers are almost nil, so a vote between them adds safety
  rather than repeating the same mistake.
- Speed is no obstacle for the three best readers: at most 13 seconds per page. The new OCR models
  need 5–196 seconds per page on an RTX 3060.

## 5. Recommendation

- Use **Tesseract + PaddleOCR + Surya 0.17** as the three voting readers.
- Use **Unlimited-OCR** or **GLM-OCR** to decide lines where the vote is split, instead of
  qwen2.5vl. GLM-OCR is the faster of the two (7–61 seconds per page against 18–132) and runs on
  the current transformers version.
- Do not use **DeepSeek-OCR** for evidence: it corrects the original's spelling.
- Keep **docTR with the multilingual model** as a reserve reader.
- Remove the failed readers. Done on 2026-12-13 for the first run: disk use fell from 41 GB to
  21 GB. Not yet done for SmolVLM-Instruct (4.5 GB) and Phi-4-multimodal (12.8 GB).

## 6. Limits of this conclusion

- Only easy material: clean, typewritten running text. Not tested: handwriting, poor scans or phone
  photos, tables and forms, English pages, stamps and heavy headers.
- Five pages, one document. The ranking of the best readers rests on a handful of errors each.
- Surya 2.5, the current release, was not run. It is a vision-language model built on Qwen3.5 and
  needs a vLLM or llama.cpp server. Surya 0.17.1 uses its own models.
- Quantisation and prompt wording for the Ollama models were not varied. The new models were run
  with one prompt each: "Free OCR." for DeepSeek-OCR, "document parsing." for Unlimited-OCR, the
  built-in multi-page prompt for Unlimited-OCR-2, "Text Recognition:" for GLM-OCR, and a request
  to transcribe verbatim for SmolVLM and Phi-4.
- Phi-4 ran with 16 image tiles instead of its default 36, and with part of the model in system
  memory, because the default did not fit in 12 GB. Only page 1 finished.
- Unlimited-OCR and Unlimited-OCR-2 write layout labels with coordinates ("text[126, 68, 501, 83]",
  "title<LEVEL1>[…]") and markdown emphasis. These are removed before scoring.
- The reference is derived from a Tesseract reading, which may favour Tesseract slightly.

## 7. Environment notes

- Surya 0.17 fails on transformers 5 with `SuryaDecoderConfig has no attribute pad_token_id`; it
  runs on transformers 4.57.6.
- docTR's default recognizer is trained with a French vocabulary; Swedish needs the multilingual
  parseq model.
- GOT-OCR on transformers 5 needs the pixel values cast to bf16 explicitly.
- TrOCR on transformers 5 leaves the sinusoidal position table on the meta device; it must be
  rebuilt and moved to the GPU after loading.
- GLM-OCR and SmolVLM run in the `mer-ml` environment on transformers 5.27. GLM-OCR offline needs
  `USE_HUB_KERNELS=NO`; otherwise transformers tries to fetch a kernel package from the Hub.
- The remote-code models need older transformers, in the environment `ocr-legacy`:
  DeepSeek-OCR 4.46.3 exactly, Phi-4-multimodal 4.48.2, Unlimited-OCR and Unlimited-OCR-2 4.57.1.
  The environment holds one version at a time; it was left on 4.46.3.
- Unlimited-OCR-2 compiles Triton kernels that use block pointers, removed in Triton 3.9; it needs
  Triton 3.7.1 next to PyTorch 2.15.
- Models larger than the GPU are loaded with part of the weights in system memory
  (`device_map='auto'` with a memory limit). This works, but a page then takes many minutes.
- Disk: about 41 GB for all readers of the first run, 21 GB after removing the failed ones. Each
  environment carries its own copy of PyTorch or PaddlePaddle; `ocr-legacy` is 5.7 GB.
- Transformers 5 downloaded small kernel code packages from the Hugging Face Hub on its own for some
  models.
