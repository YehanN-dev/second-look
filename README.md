# Second Look

**If I gave you 100 reviews, would you be happy with 99?**

[**Try the 100 review limit ↗**](https://yehann-dev.github.io/second-look/#limit)　 · 　[Inspect missed errors](https://yehann-dev.github.io/second-look/#missed)　 · 　[Compare categories](https://yehann-dev.github.io/second-look/#strict)　 · 　[Run offline](#run-it-locally)

I’d probably ask where the last one went.

Second Look lets you decide which predictions a person should check before accepting the rest. I built it around a fashion catalogue with 1,200 simulated predictions, a confidence slider and a team with time to check just 100 items.

[![Second Look by Yehan Namarathna. A chart of 1,200 simulated fashion predictions at a 70% confidence cutoff.](cover.svg)](https://yehann-dev.github.io/second-look/)

## Where the question came from

In the [first version of DermaAI](https://github.com/YehanN-dev/DermaAI_DiagnosticTool_PUSL3190/blob/master/docs/MODEL_CARD_v1.md), my final year project, overall accuracy rose from **61.7% to 64.2%** after the last training step. On the same test set, melanoma recall fell from **66.3% to 43.5%**.

If I’d put only the first pair of numbers on a slide, I’d have told a very different story. I wanted someone looking at my next chart to be able to ask, *“Which ones did it miss?”* and see the individual examples.

I chose fashion because I can explain the difference between a blazer and a jacket without asking anyone to interpret a clinical image. The catalogue is fictional. [My simulation](demo.js) generates every label and score. No medical data goes into Second Look.

## Find the missing review

1. [Start with 100 slots](https://yehann-dev.github.io/second-look/#limit). **Fit to limit** picks 40%. You’ll see 99 items in the queue, including 66 mistakes.
2. Focus the **Confidence cutoff** slider and press the right arrow once. At 41%, nine more items enter the queue. You now need **108 slots**.
3. Select **Fit to limit** again. The queue returns to 99. The slider works in whole percentage points, so there’s no setting between 40% and 41%.

That spare slot is a consequence of the rule I chose. I could fill it by ranking individual items and breaking ties, but then the team would need a second rule to explain why one item got picked over another with the same score.

[**Open Missed at 70% ↗**](https://yehann-dev.github.io/second-look/#missed) and look at the first row.

<details>
<summary><b>What got through with 97.7% confidence?</b></summary>

Item **YN0672**. The prediction was *Trousers*. The reference label was *Jeans*. Even the [90% policy](https://yehann-dev.github.io/second-look/#strict) accepts it. That’s the item I’d bring to a conversation about what else the team should sample.

</details>

## My approach

| Question I asked | Design decision | What it costs |
| :--- | :--- | :--- |
| How can I compare two policies fairly? | [Generate the same catalogue](demo.js) with seed 1998 every time. Only the cutoff changes. | The generator uses the score itself to set the chance of being correct. Real models may behave very differently. |
| How do I respect a team’s capacity? | [Search for the highest whole percentage](engine.js) that fits. Everyone with the same score gets the same decision. | Some slots can stay empty. The rule gives every error equal weight. |
| How do I make a percentage easy to challenge? | Show the workload, coverage and missed rows alongside accepted accuracy. | Evaluating errors requires a known label for every row. |
| Why run it in the browser? | Parse the file and calculate the results locally. The app works offline. | There’s no shared queue or saved review history. Export anything you need to keep. |

### What changes when I move the slider?

The same 298 mistakes are present in every row. **Flagged** means a mistake reaches the queue. A reviewer still has to spot and correct it.

| Cutoff | Items to check | Errors flagged | Errors missed | Coverage | Accepted accuracy |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0% | 0 | 0 | 298 | 100% | 75.2% |
| 40% | 99 | 66 | 232 | 91.8% | 78.9% |
| 41% | 108 | 70 | 228 | 91.0% | 79.1% |
| 70% | 424 | 211 | 87 | 64.7% | 88.8% |
| 90% | 892 | 286 | 12 | 25.7% | 96.1% |

At 90%, **96.1%** of the accepted predictions are correct. Only **308 of 1,200** predictions are still in that group. Compared with 70%, would you spend **468 extra reviews** to flag **75 more mistakes**? I’d ask how long a review takes and what happens when a mistake reaches a customer.

## Software design

```mermaid
flowchart TD
    D["Seeded catalogue"] --> R["Labelled predictions"]
    C["CSV file"] --> V["Validate rows and scores"]
    V --> R
    R --> B["Fit cutoff to review capacity"]
    B --> T["Confidence cutoff"]
    S["Manual slider"] --> T
    T --> E["Evaluate each prediction"]
    R --> E
    E --> M["Metrics and histogram"]
    E --> A["Searchable rows and class totals"]
    E --> Q["Full review queue for export"]
```

| Component | Responsibility |
| :--- | :--- |
| [demo.js](demo.js) | Generate a reproducible catalogue with six pairs of labels. |
| [engine.js](engine.js) | Parse and export CSV, search cutoffs and calculate metrics without browser APIs. |
| [app.js](app.js) | Connect the controls, chart, scenarios, filters and downloads to the engine. |
| [index.html](index.html) and [style.css](style.css) | Structure the page, controls, tables and responsive layout. |

<details>
<summary><b>Inside the decision rule and binary search</b></summary>

A row goes to review when `confidence < cutoff / 100`. Equality stays accepted. A score of 1 still passes at 100%. The engine uses the original score even when the cutoff falls inside one of the 25 histogram bars.

**Coverage** divides the number accepted by the total. **Accepted accuracy** divides correct accepted predictions by all accepted predictions. If none are accepted, the interface shows **N/A**.

Raising the cutoff can only grow the queue or leave it unchanged. This lets `fitBudget` discard half the remaining candidates at each step. It takes at most seven scans to search 101 settings. The reference labels play no part in choosing the cutoff. I use them afterwards to measure the result.

</details>

## Use your own predictions

Select **Import CSV**. The sample download contains the entire demo. For your own run, use four columns in any order with a unique ID for each row.

```csv
id,predicted,actual,confidence
YN01,Blazer,Jacket,0.67
YN02,Coat,Coat,0.94
```

Use UTF 8, at most 5 MB and 50,000 rows, with up to 120 characters per field. Scores range from 0 to 1. Decimal and scientific notation are both supported, so a score of `0.0000001` can also be imported as `1e-7`. Labels are case sensitive after trimming. Use anonymised IDs. Files stay in the browser tab. Exported CSVs remain on your device. Text that could be read as a spreadsheet formula gets a leading apostrophe on export.

**Export queue** saves every flagged row, even when you’ve filtered the table. The search only changes what you see on screen.

## How I check a release

| What could go wrong? | How I check it |
| :--- | :--- |
| The fast search picks the wrong cutoff. | [The test suite](engine.test.js) compares it with all 101 cutoffs for every capacity from 0 to 1,200. A separate fixture checks ties. |
| The report shows a misleading percentage. | Tests cover equality at the cutoff, perfect scores, empty groups and histogram totals. |
| A file changes on export. | Tests cover quoted fields, tiny scores such as `1e-7`, duplicate IDs, malformed inputs and formula escaping. |
| A published example drifts. | Run the 11 Node tests, repeat the 40% to 41% experiment and check YN0672 in the live demo. |

**Release and recovery.** The [live demo](https://yehann-dev.github.io/second-look/) runs on GitHub Pages. Before publishing a change, I check the local copy and run the tests. If a release breaks, revert the offending commit, repeat the checks and verify the three public scenarios after deployment. Automating the Node tests on each push and monitoring uptime are still on my list.

**What I still want to test.** I’d compare the current rule with a policy that reserves a few of those 100 slots for random checks among confident predictions. I’d choose the policy on validation data and measure missed errors on separate labelled data. The simulation alone can’t tell me which approach would work better in a real catalogue.

## Run it locally

[Download the project](https://github.com/YehanN-dev/second-look/archive/refs/heads/main.zip), extract it and open `index.html` in your browser. The app needs no package installation or server.

For the tests, open the project folder in VS Code and run this in **Terminal → New Terminal** with Node.js 22 or later.

```sh
node --test
```

**Related work.** I also forked [ardagun’s outfit recommendation system](https://github.com/ardagun/Outfit-Recommendation-System). Second Look uses its own simulation and review logic.

Built by [Yehan Namarathna](https://github.com/YehanN-dev) in Sri Lanka with assistance from OpenAI Codex.
