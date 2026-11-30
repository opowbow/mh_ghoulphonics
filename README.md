# Monster High GhoulPhonics! 10-Level Phonic Spelling & Story App

An interactive Monster High phonics, spelling, and story-reading game styled in a gothic **purple-and-black palette** with **4 Monster High-themed user profiles** and **10 progressive levels**.

## Features
- **User Dropdown List, Separate `Tasks` Tab & Monster Name Generator**:
  - Select from the 4 starter ghouls (**Chilli Fang**, **Bam-Boo!**, **Lotus de Nile**, **Manghoul**) or any custom user via the **dropdown list**.
  - Open the separate **📋 Tasks** tab to add new users and automatically generate (and remix) a **Monster High name** from their name, click **💾 Save progress** to persist to Google Cloud Storage (`gs://op-agents-001-monsterhigh-progress/monsterhigh-progress.json`), and click **▶ Resume** on any user to continue right at the exact level they were on before their session ended.
- **Audio-First Phonic-Group Spelling (No Visual Spoilers!)**:
  1. **Sounds out the full word first**, then sounds out each **phonetic group** in order.
  2. Displays **letter spaces** grouped inside each phonetic sound pod (with individual `🔊` buttons on every phonic group).
  3. Lets players **add & edit letters** via on-screen tiles, drag-and-drop, or keyboard.
  4. Players **click the word they make** to verify their spelling.
  5. On a wrong spelling, highlights which letters/phonic groups need attention without spoiling the word and encourages pressing the buttons to hear the whole word and individual phonic groupings again.
- **10 Progressive Levels Mixing Confusable Spellings & Sounds (80 Collectible Cards)**:
  - **Level 1 — Little Fangs**: `-ang` / `-ank` & `-ink` / `-ing` nasal blends (`fang`, `bang`, `sang`, `bank`, `pink`, `wink`, `sink`, `wing`)
  - **Level 2 — Digraph Sparks**: `sh` / `ch` & `-ock` / `-ill` / `-ell` (`shock`, `clock`, `flock`, `chill`, `still`, `shell`, `spell`, `smell`)
  - **Level 3 — Velvet Shadows**: Long `A` Magic-E vs `ai` (`cape`, `shade`, `stage`, `flame`, `chain`, `brain`, `trail`, `paint`)
  - **Level 4 — Moon Howlers**: `ow` vs `ou` vs `oo` (`howl`, `prowl`, `crown`, `hound`, `count`, `hoot`, `gloom`, `broom`)
  - **Level 5 — Scarrier Reef**: R-controlled `ar`, `or`, `ur`, `ir` (`spark`, `shark`, `charm`, `scarf`, `storm`, `thorn`, `surf`, `swirl`)
  - **Level 6 — Haunted Knights**: `-igh-` & silent letters `kn`, `gh`, `wr` (`fright`, `flight`, `bright`, `knight`, `knock`, `ghost`, `ghoul`, `wreath`)
  - **Level 7 — Monster Crew**: 2-syllable double consonants & `-er`/`-ey` (`coffin`, `kitten`, `mummy`, `Catty`, `Abbey`, `monster`, `shiver`, `silver`)
  - **Level 8 — Mad Science**: `ph`, `-tion` vs `-sion`, and `-tch` (`phantom`, `trophy`, `potion`, `motion`, `mansion`, `vision`, `stitch`, `switch`)
  - **Level 9 — Catacombs Lore**: 3-syllable `-ire`, `-cal`, & compounds (`vampire`, `bonfire`, `skeleton`, `amulet`, `magical`, `musical`, `catacombs`, `casketball`)
  - **Level 10 — Headmistress**: 3–4 syllable Monster High epics (`chandelier`, `fabulous`, `mysterious`, `labyrinth`, `Headmistress`, `Frankenstein`, `Creepateria`, `Draculaura`)
- **End-of-Level Drag-and-Drop Monster High Stories**:
  - Completing a level's words unlocks a custom Monster High mini-story made up of that level's words where players drag the right words into the story blanks!

## Run Locally
```bash
npm start
```
Open `http://localhost:8080` in your browser.

## Run Tests
```bash
npm test
```

## Deploy to Cloud Run
```bash
gcloud beta run deploy monsterhigh --source=. --no-build --base-image=us-central1-docker.pkg.dev/serverless-runtimes/google-24/runtimes/nodejs24 --command=node --args=server.js --set-env-vars=GCS_BUCKET=op-agents-001-monsterhigh-progress --region=us-central1 --allow-unauthenticated --port=8080 --project=op-agents-001 --quiet
```

