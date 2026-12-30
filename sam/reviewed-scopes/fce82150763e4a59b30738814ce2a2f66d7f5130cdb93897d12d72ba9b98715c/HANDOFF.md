# Pending independent review — 258

This is a bounded candidate for the face location and false eye proposals.
It does not complete the whole-piece annotation or authorize bank use.

## Sources inspected

- Original `collections/aahub-mlt/0c/0c9c032ed7bbbc5ca01dbc0a1b46843a.json.gz`,
  `aa[258].value`, all 30 native rows, and
  `collections/aahub/sonota-doubutsu/resK-258.png` and its text.
- The source page is その他動物キャラ. The saved source context supplies no
  preceding heading. R18 is printed in the drawing. The category does not
  establish the depicted anatomy.
- The full SAM source PNG, actual `frames/00000.jpg`, and positive overlays
  q00, q01, q03 and q30 in
  `docs/corpus-labelling-review-20261207/sam31-20261216/batch940/queue-49667`.
  Metadata and NPZ files were read or bound by hash as recorded in
  `sam-corrections.json`. Only q00 and q01 receive semantic dispositions here.
- The reconciliation row has no human decisions. The agent caption at
  `collections/aahub/sonota-doubutsu/resK-258.render.json#caption` says
  “Explicit adult content: exclude from all banks and Y8 reference sets. No structure is taken from it.”
  Its subject field describes an adult-tagged anthropomorphic animal pose.
  This is an agent caption with no stated author. Its exclusion is historical
  agent evidence, and no operator approval or current bank decision follows.
- The rotated inspection image is a 90-degree counterclockwise view of the
  same source, retained as `inspection-ccw.png`. All spans and boxes remain
  in the original orientation.

## Reading and corrections

The two q00 eye masks sit at the upper-right raised end, one over the curved
interior mark and the other over the outside curl. Neither lies on the
lower-right head. The q01 nose proposal repeats the inner turn and is also
unsupported as a facial feature. The raised end may read as a foot-like
extremity when turned, but its exact identity and laterality remain uncertain.
The face is in the lower-right head beside the diagonal fringe. Turning the
page makes the head easier to read. Individual eyes and their exact boundaries
are not sufficiently clear for a confident separate label.

Rows 1–4 combine shallow caps, the broad /'⌒ヽ turn and a lower sloping
return. The colon field continues inside the taper. In the head, rows 20–27
leave open paper between the sparse facial turns and the denser diagonal fringe.
The fringe's staggered slashes, colons and short horizontal endings continue
across rows 19–29. These observations are the annotator's interpretation.
The skill comparisons in the passages refer to
`ascii-art-authoring/references/art-construction.md#21-observation-construction-and-mark-hierarchy`,
`construction-examples.md#split-stroke-ownership`,
`glyphs-materials-tone.md#4-glyph-vocabulary` and
`proportional-sjis.md` §15.6. No original hand note supplies these readings.

## Production and checks

The semantic groups, spans and descriptions were written in native
`apply_patch` calls after viewing the source. The session log is recorded in
the annotation provenance. The same existing corpus layout and drawing
functions rendered the local media. The generated PNG is pixel-identical
to the SAM source. The existing annotation renderer produced `boxed.html`
from the final annotation hash using the local media root.

- Annotation SHA-256 `fce82150763e4a59b30738814ce2a2f66d7f5130cdb93897d12d72ba9b98715c`
- Boxed HTML SHA-256 `5297313ccf52905b324f7ea6e5e1bd9e513d93841ddc3cda54b6a044c35114b1`
- SAM correction SHA-256 `d18fb4f0f7b58414dcb78eec81457f3ed0f4f404f7c2e0a9c54e957bc44c40f7`
- Existing annotation validator returned no structural errors. Native log
  includes the actual image output and successful native file changes.

The remaining body, overlap ownership, other masks, complete passage coverage
and any exact eye identification require a different reviewer. No canonical
integration or independent approval has occurred.
