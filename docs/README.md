# Driving Scenario Review

Open `index.html` in Chrome or Edge to review the saved results. Keep the `videos` folder next to `index.html`. The dashboard needs no server or model to run locally.

The three columns show the saved outputs of our system, InternVideo2 and RefProg for 62 queries over 100 clips. **Browse all 62 queries** displays the full benchmark query list. Badges come from the revised clip-level annotations. RefProg positions use the export order. The default system run uses Opus tag selection at a cutoff of 0.30 and VideoJev-35B at 4 fps with 2-second max-pooled DP windows and a gap penalty of 0.05.

Open **Temporal grounding** to inspect any clip or use **Show grounding** on a result card. The chart uses the saved VideoJev scores and dynamic-programming windows for the selected query and clip, including when opening it from a baseline column. Click the plot or use the timestamp buttons to seek. **Link to this example** opens the same query and clip. The viewer supports the benchmark query set. An imported rankings CSV changes the system column only.

The chart follows the event curves and DP tracks in `code/gui/common.js` from the project repository at `a886fab`. The traces and alignments are precomputed on the 100-clip corpus. Clip annotations are independent of the plotted output.

## Publish to GitHub Pages

1. In a repository with GitHub Pages enabled, copy the contents of this folder, including `.nojekyll` and `videos/`, into `docs/`. Keep `index.html` directly under `docs/`.
2. Commit and push the files. In **Settings → Pages**, choose **Deploy from a branch**, select your branch and `/docs`, then save.
3. Open the URL shown by GitHub Pages. Verify that a clip plays and a timestamp button seeks. Paste that URL into `\GroundingDemoURL` in the report preamble.

If you use a dedicated demo repository, follow the same steps so the project repository can retain its own visibility settings.

## Video attribution

The playback previews are trimmed and re-encoded excerpts from the [Argoverse 2 dataset](https://www.argoverse.org/av2.html), © 2021 Argo AI, LLC. The video excerpts are provided under the [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International Public License](https://creativecommons.org/licenses/by-nc-sa/4.0/). See the [Argoverse terms of use](https://www.argoverse.org/about.html).
