// The two prompts a run sends. Both agents get the same words; the skills are read from the repo by path,
// so a run works whether or not the plugin is installed in that agent.
import { join } from 'node:path';

const skills = (root) => `Skills (read them by path, in this order):
- ${join(root, 'skills/studio-look/RULES.md')}: the owner's locked rules. They override generic taste.
- ${join(root, 'skills/launch-video/SKILL.md')} and its references/: the procedure you follow.
- ${join(root, 'skills/app-capture/SKILL.md')}: how to capture real UI.
- ${join(root, 'node_modules/hyperframes/dist/skills/hyperframes/SKILL.md')}: the HyperFrames render contract.
The studio repo is ${root}. Its kit is in ${join(root, 'kit')}; run HyperFrames as ${join(root, 'node_modules/.bin/hyperframes')}.
Finished examples to learn from: ${join(root, 'projects/oduo-launch')} (Mac app, several scenes) and ${join(root, 'projects/tasks-launch')} (web app).`;

const headless = `You run headless inside the studio web app. Nobody can answer a question mid-run: where the skill says
to ask, take the answer from intake.md, or choose the sensible default and write the choice down.
Never download anything (music, fonts, packages). Never run "hyperframes events". Keep telemetry off as the skill says.
Work only inside the current directory, which is the project.`;

// Codex only: its sandbox cannot start Chromium, so browser work goes through the studio server.
const hostNote = (host) => host ? `
Your sandbox cannot start a browser. Every command that needs Chromium goes through the studio server instead:
  node ${host} capture                          (instead of node <repo>/kit/web-capture.mjs <project>)
  node ${host} sfx assets/sfx                   (instead of node <repo>/kit/sound/sfx.mjs …)
  node ${host} hyperframes check                (also lint, snapshot, beats, audio, keyframes, compare, info, compositions, timeline)
Run them from the project folder. Paths must stay inside the project. Anything else is refused. Do not try to
start Chromium or Playwright yourself, and never fall back to old captures from another project.
` : '';

export const planPrompt = ({ root, project, host }) => `${headless}
${hostNote(host)}

${skills(root)}

Task: steps 1 to 3 of launch-video for the product in ./intake.md. The project folder is ${project}.
1. Intake: the answers are in intake.md. Turn features into benefits.
2. Capture: real UI as app-capture says. Web UI: write web/capture.mjs and run
   node ${join(root, 'kit/web-capture.mjs')} ${project}. Supplied screenshots: copy them into shots/.
3. Write ./beats.md from the beat-sheet template: three hooks with one recommended, the beat table, the cut list.
   Check it against the rules before you finish.
Then stop. Do not build the film: the person approves or edits beats.md in the app first.
End with a short summary: the recommended hook, the total length, and anything you had to assume.`;

export const buildPrompt = ({ root, project, music, host }) => `${headless}
${hostNote(host)}

${skills(root)}

Task: steps 4, 5 and 5b of launch-video for the project in ${project}. The approved beat sheet is ./beats.md;
it may have been edited, and its edits win. Use the hook it marks as approved or recommended.
4. Build the film: index.html root plus one scene file per beat under compositions/, lib/ copied from the kit.
5. Review loop until clean: hyperframes check with 0 errors, snapshots at 3.0 s, every beat mid-point and every morph,
   look at them, fix. Write ./review.md: the checklist result and one line per deviation from the beat sheet.
5b. Sound: UI sounds from node ${join(root, 'kit/sound/sfx.mjs')} on their causes.
${music
  ? `   Background music: on. You may not download a track. Use ${join(root, 'projects/oduo-launch/assets/music/inspired.mp3')}
   (its licence record is ${join(root, 'projects/oduo-launch/credits.md')}; copy the record into ./credits.md),
   mark it data-role="music" and cut on its beats as sound.md says.`
  : '   Background music: off. No music element; UI sounds only.'}
Do not render the final MP4: the app does that. End with a short summary of the film and anything left rough.`;

export function intakeMarkdown(i, origin, root) {
  const ui = String(i.ui || '').replaceAll('{origin}', origin).replaceAll('{repo}', root);
  return `# Intake

1. **What it does, for whom:** ${i.product || ''}
2. **Benefits:** ${(i.benefits || []).filter(Boolean).map((b, n) => `\n   ${n === 0 ? '- (the one in 3 seconds) ' : '- '}${b}`).join('')}
3. **UI source:** ${ui}
4. **CTA:** ${i.cta || ''}
5. **Formats:** ${(i.formats || ['16:9']).join(', ')}
6. **Background music:** ${i.music === false ? 'no' : 'yes'}
${i.notes ? `\n## Notes\n\n${i.notes}\n` : ''}`;
}
