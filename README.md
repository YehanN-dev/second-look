[![Second Look by Yehan Namarathna. A chart of 1,200 simulated fashion predictions at a 70% confidence cutoff.](cover.svg)](https://yehann-dev.github.io/second-look/)

# Second Look

[**▶ Open the live demo**](https://yehann-dev.github.io/second-look/)　 · 　[100 reviews](https://yehann-dev.github.io/second-look/#limit)　 · 　[Missed at 70%](https://yehann-dev.github.io/second-look/#missed)　 · 　[90% by class](https://yehann-dev.github.io/second-look/#strict)

**A model tags 1,200 items in a fashion catalogue. Your team can check 100. Which ones do you send back for a second look?**

In my final year project, [DermaAI](https://github.com/YehanN-dev/DermaAI_DiagnosticTool_PUSL3190/blob/master/MODEL_CARD.md), the last training step raised overall accuracy from 61.7% to 64.2% while melanoma recall fell from 66.3% to 43.5%. Reading those two numbers together changed the question I wanted to ask. **Which mistakes would we miss if we only looked at the headline score?**

I chose fashion for a separate experiment. A blazer can look like a jacket. A model can assign the wrong label with a very high score. If a team only checks uncertain items, how many confident mistakes get through?

For related work, see [ardagun’s outfit recommendation system](https://github.com/ardagun/Outfit-Recommendation-System), which I forked on GitHub. Second Look generates its own simulated predictions in [demo.js](demo.js).

Second Look lets you test a review policy on labelled classification results. You can see how many errors it flags, which errors slip through, and how much work it creates for a team.

## Try it in a minute

1. [Start in your browser](https://yehann-dev.github.io/second-look/) or [download the project](https://github.com/YehanN-dev/second-look/archive/refs/heads/main.zip), extract it and open `index.html` offline.
2. Select **Fit to limit** with the default capacity of 100. The cutoff moves to 40%. The queue contains 99 items, including 66 mistakes.
3. Open **Missed errors**. The most confident mistakes appear first. Search for a label or switch to **By class** to compare predicted categories.
4. Raise the cutoff to 90%. The comparison below the chart shows how many extra reviews and errors flagged that adds against the 70% baseline. **Export queue** saves every flagged row, even if you have filtered the table.

## What the demo shows

The seeded simulation has 298 errors. The same predictions appear in every row below.

| Cutoff | Items to check | Errors flagged | Errors missed | Coverage | Accepted accuracy |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0% | 0 | 0 | 298 | 100% | 75.2% |
| 40% | 99 | 66 | 232 | 91.8% | 78.9% |
| 70% | 424 | 211 | 87 | 64.7% | 88.8% |
| 90% | 892 | 286 | 12 | 25.7% | 96.1% |

At 90%, the automatically accepted set looks impressive. It also covers just 308 items. Moving from 70% to 90% adds 468 reviews to catch 75 more errors. Whether that is worthwhile depends on the cost of a mistake and the time each review takes.

## Use your own predictions

Select **Import CSV**. The sample download contains the entire demo. For your own run, use four columns in any order with a unique ID for each row.

```csv
id,predicted,actual,confidence
YN01,Blazer,Jacket,0.67
YN02,Coat,Coat,0.94
```

Use UTF 8, at most 5 MB and 50,000 rows, with up to 120 characters per field. Scores range from 0 to 1. Decimal and scientific notation are both supported, so a score of `0.0000001` can also be imported as `1e-7`. Labels are case sensitive after trimming. Use anonymised IDs. Files stay in the browser tab. Exported CSVs remain on your device. Text that could be read as a spreadsheet formula gets a leading apostrophe on export.

## How the decision works

* A score below the cutoff goes to the review queue. A score equal to it stays accepted, including a perfect score at a 100% cutoff.
* **Coverage** is the share accepted automatically. **Accepted accuracy** is correct accepted predictions divided by all accepted predictions. An empty accepted set displays N/A.
* **Fit to limit** uses binary search over the 101 whole percentage cutoffs. It selects the highest one within capacity, keeping tied scores together. This maximises queue size under that rule. It does not optimise for the severity of different errors.
* The histogram groups scores into 25 intervals. Counts use each original score, so the cutoff can split a bar.

These examples use simulated labels and scores. The tool evaluates existing predictions. It does not train a model, correct errors or establish that confidence is calibrated. Choose a cutoff on validation data, then evaluate it on an independent test set. The demo contains no medical data and has no clinical use.

## Development

Plain JavaScript, HTML and CSS. The browser loads local assets only. Run the tests with Node.js 22 or later.

```sh
node --test
```

| File | Responsibility |
| --- | --- |
| `engine.js` | Metrics, capacity search, CSV parsing and export |
| `demo.js` | Reproducible fashion catalogue simulation |
| `app.js` | Chart, controls, filtering and pagination |
| `engine.test.js` | Boundary conditions, CSV validation and exhaustive budget comparison |

Built by [Yehan Namarathna](https://github.com/YehanN-dev) in Sri Lanka with assistance from OpenAI Codex.
