# COURSE-READ 1.0

One read page for every school's course. A school adds its course with two files and nothing else:

1. `course-read.json`: the course (the one in this folder is a small example).
2. The school's tokens file (`tokens.json`): its colors, type and spacing. The script reads every color from it. No color is typed in the script.

`index.html` and `course-read.js` never change. To run the page, put the four things in one folder (`index.html`, `course-read.js`, `course-read.json`, `tokens.json`, plus a `pictures/` folder) and publish it as one artifact.

## What goes in course-read.json

| Key | What it holds |
|---|---|
| `course` | `name` and `slug` |
| `date` | The date shown in the footer's build line |
| `tokens` | The file name of the school's tokens |
| `fonts` | One font stylesheet link (optional) |
| `who` | `note` and `rule`: who may write notes and who may choose a picture. `viewer` is anyone with the link. `editor` and `owner` close the control until the page confirms the person |
| `keep` | Where choices and notes are kept: `notes`, `choice` (a `{key}` stands for the unit or place), plus `localNotes` and `localChoice` for the browser's own copy |
| `band` | The dark band: `eyebrow`, `title`, `sub`, `road` |
| `nav` | The links before the unit links, each `href` and `label` |
| `hero` | The opening card, as HTML |
| `cover` | The course page picture: `file`, `alt`, `kicker`, `title`, `blurb`, `stripAlt` |
| `pictures` | `heading` and `places`. Each place has `key`, `label`, `unit`, `review` (`ran`, `on`), `takes` and `pick` |
| `notes` | The notes box defaults: `title` (`{label}` is the unit's name), `hint`, `placeholder`, `rows` |
| `units` | The course in order. Each has `key`, `label` and `html`, with optional `notes` overrides and a `confirm` field |
| `footer` | Paragraphs above the build line |
| `text` | Optional. Replaces any of the page's stock lines |

A take is `{ "n": 1, "file": "pictures/x.jpg", "passed": true, "reason": "one line" }`. A pick is `{ "take": 1, "reason": "one line" }`.

## The picture rules the script keeps

- A take with `"passed": false` is never drawn, never listed and never chosen.
- If `review.ran` is not `true`, the place says it is being drawn and shows no pick.
- A pick shows only when it names a take that passed, after a review that ran. A saved choice that names a failed take is ignored.
- Put `data-place="<key>"` on a figure in the unit's HTML to place that unit's pictures there. A place with no figure is added by the script (`place.caption` and `place.after` say where).

## Colors

In the unit HTML, write a color as `{{token:<name>}}` and the script puts in the hex from the tokens file. Page tints that are not in the design system go in `tokens.json` under `page.tints` as `{ "name": "land-mid", "value": "#5c5340" }`.

## Kept choices

Notes are kept at `notes/<unit>`. A chosen picture is kept at `notes/pic2-<key>` as `{ take, at }`. These paths are fixed by the artifact's database rules, so a school's saved work stays when the page is republished to the same address.

## Checks before a school's page goes out

Run at 390px and 1440px in every state (before review, picks shown, chosen, ruled): nothing scrolls sideways; every tap is 44px or more; text meets 4.5:1 and marks 3:1; every control does something; no script errors. Then a fresh reader's five-second read.
