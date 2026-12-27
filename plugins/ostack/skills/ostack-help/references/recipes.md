# Recipes

Starting prompts for common situations when running in `coordinator` (or with `@ostack-mode`). Fill in the `<placeholders>`. Read [`prompting.md`](prompting.md) before adapting one to the user's case.

## Start a task

- `@recall <topic>` (load recent OpenCode session history and shared-record state before acting)
- `read <thread>. restate the underlying issue in your own words, in plain english.`
- `@how <subsystem or question>` (how the code works)
- `@why <file, symbol, or behavior>` (why it was built this way, from the record)
- `@teach <question or choice>` (a worked mental model or case, not a summary)
- `investigate why <symptom>. give me what we know, what data you used, and your best hypotheses. don't change any code yet.`

## Pick up in-flight work

- `take over this branch. read the decision log, find what's done, and continue. don't redo finished work.`

## Build and fix

- Bug: `<symptom>. repro first, then fix and verify.`
- Bug in an app: `repro this with @verify-<app>. if it repros on main, fix it and capture proof.`
- Bug with a cheap test: `repro <bug> first. if there's a cheap test path, @tdd it. then fix and rerun.`
- Feature: `add <behavior>. <current output> stays byte-identical. verify both.`
- Refactor: `move <code> into one module, zero behavior change. record the current output first and prove it's unchanged after.`
- Perf: `<operation> takes <time> on <fixture>. trace it, fix the measured cause, show me before and after.`

## Design and plan

- `prototype a few options for <feature>. capture screenshots for me to compare.`
- `we need <feature>. @architect it first, and answer open questions with prototypes. let me review before proceeding.`
- `write a tutorial for how i would use <new package> first. then @teach me why it beats the current one.`
- `@arena <task or design>` (competing attempts across model families, judged and grafted)
- `turn this design into a plan. small verifiable PRs, each with its own verification steps.`
- `plan the migration of <library> to <target>. small verifiable PRs. the result must match the original exactly, bugs included.`

## Review and verify

- `@interrogate review this diff.` (cross-family adversaries, proven findings only)
- `@blast-radius <PR, commit, or change>` (find what else it could break and prove the safety fact)
- `@no-comments` (strip unnecessary comments and workaround suppressions)
- `@create-verification-skill` (build `.opencode/skills/verify-<app>/` once for a repo)

## Ship

- `open the pr. small ordered commits, evidence in the description.`
- `babysit this pr. get it green.` For status only: `check on pr <number>. anything outstanding?`
- `land the stack.`

## Step away

- `im going to bed. <goal> in a fresh worktree off <base>. done means <checks>. keep a decision log. don't ask me before committing. set up an automation check until done. if you're truly stuck after a few hours, stop and write up why.`
- `@swarm <slices or checks to fan out in parallel>`
- `full autopilot on this queue. each item is independent.`
- `autopilot these changes, but don't merge. i'll land them.`
