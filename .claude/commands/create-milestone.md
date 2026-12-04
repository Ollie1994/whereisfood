# /create-milestone — Create a Milestone Plan

You are guiding the user through creating an explicit milestone plan for one phase of the Foodtruck Map Gothenburg project. The output is a plan doc saved to `.claude/plans/phase-X-<name>.md`.

Read `.claude/context/project-context.md` before starting.

---

## Process

Ask the questions below **one at a time**, in order. Wait for the user's answer before moving to the next question. Do not bundle questions together.

After all questions are answered, produce the plan doc. Then ask the user if they want to refine anything. Iterate until the user explicitly agrees the plan is done.

---

## Guided Questions

1. **Which phase is this plan for?**
   (Reference the Roadmap and Phase map in project-context.md — e.g. "Phase 5 — Schema reset")

2. **What does done look like for this phase?**
   (One sentence. If you can't say it in one sentence, the scope isn't clear yet.)

3. **What is explicitly out of scope for this phase?**
   (Things that might seem related but will be handled in a later phase.)

4. **What files will be touched or created?**
   (List every file. Reference the folder structure in project-context.md.)

5. **What functions or components need to be written?**
   (Name each one. For each: what does it do, what layer does it belong to.)

6. **What are the steps, in order, and what does each one need?**
   (First the steps: each names the file and function worked on. Then, for each step,
   which earlier steps it needs directly, and why. The needs become the plan's
   `| Step | Needs | Why |` table, its one statement of the steps' dependencies.)
   Don't ask about the plan's **closing steps**; the Output Format adds them.

7. **Why are the key decisions being made this way?**
   (For each non-obvious decision: what alternatives were considered and why was this chosen.)

8. **What are the acceptance criteria?**
   (For each item in scope: exactly what does passing look like? Be specific enough that it's unambiguous whether it's done or not.)

9. **What are the open decisions?**
   (Things that can't be resolved until coding starts. Name them so they're visible, not forgotten.)

---

## Output Format

Save the plan to `.claude/plans/phase-<N>-<short-name>.md` using this structure:

```markdown
# Phase <N> — <Name>

## Goal
<one sentence>

## Out of Scope
<list>

## Files
<every file touched or created, with a one-line description>

## Steps
<first, always: step 0, this plan file, and CLAUDE.md's bold "Current phase plan" line
naming it, where between phases it reads `none (the last one: <path>)`; only that
line changes>
<ordered list — each step names the file and function being worked on. Nothing else in
this section, neither a step's text nor prose around the steps, states which of steps 1
to n needs which; the closing steps are exempt, since the procedure gives their blocking
in their own text. A Rationale decision may say why the order is so, pointing to the
table rather than restating it>
<then, always: the closing steps of the milestone-retrospective procedure in
`.claude/process-log.md` ("How to use it"), as that procedure orders them>
<last, a table headed `| Step | Needs | Why |`: one row per step from 1 to the last before
the closing steps, naming the earlier steps it needs directly (or "none"; a step reached
through them is needed too) and why, in a few words. It is the plan's one statement of
its steps' dependencies, which `/create-issues` turns into each issue's "Blocked by" (the
Phase 11 retrospective, #591); the closing steps are blocked as that procedure says, not
by the table.>

## Rationale
<key decisions and why, numbered: one `### #N — <decision>` heading per decision.
These numbered decisions are where settled decisions live (CLAUDE.md, "Process Log"):
one settled mid-phase is appended with the next number. The first ones take up
the rows marked "between phases" in project-context.md's "Decisions carried forward"
table, as CLAUDE.md's "Process Log" says: those whose marker names no phase, or names
this one ("for Phase <N>"); a row for a later phase waits for that phase's plan.>

## Acceptance Criteria
<one bullet per item — specific and unambiguous>
<last bullet, always: the closing steps of that procedure are done>

## Open Decisions
<list — things to resolve during coding>
```

---

## After producing the doc

Ask: "Does this plan look right, or is there anything you want to change?"

Refine until the user explicitly says the plan is agreed.
