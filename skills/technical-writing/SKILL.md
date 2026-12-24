---
name: technical-writing
description: Decide what technical text says, in what tone and in what format. Covers scope and level of detail, titles and summaries, sentences, evidence and uncertainty, choosing between prose, lists, tables, code and diagrams, and notes and references. Use when writing, revising or reviewing design docs, architecture proposals, reports, READMEs, runbooks, API docs, pull request descriptions, or the prose of a web document. Not for UI copy or marketing text.
---

# Technical Writing

Write so that a capable reader who was not there can understand the text once, trust it, and act on
it. The project's own style guide, the existing document and the user's instructions come first. These
are the defaults for everything they leave open.

## Before writing

1. **Name the reader and what they do next**: approve a design, run a procedure, fix a fault, decide
   whether to read on. This decides what belongs.
2. **Choose one kind of document and stay at its level.**

   | Kind                  | It answers                                                          | It leaves out                                         |
   | --------------------- | ------------------------------------------------------------------- | ----------------------------------------------------- |
   | Architecture proposal | Parts, responsibilities, connections, failure behaviour, trade-offs | Field names, migration steps, task lists              |
   | Implementation design | How each part is built and changed                                  | Background the architecture already covers            |
   | Report                | What was found, and how sure it is                                  | Method details that do not affect the finding         |
   | Runbook               | What to do, in order, and how to tell that it worked                | History and rationale, beyond what prevents a mistake |
   | Reference             | Exact behaviour, limits, defaults and errors                        | Persuasion and narrative                              |

   To decide on a detail in a design: if changing it would change the design, keep it. If only the
   implementer would notice, move it to the implementation document and link that once.
3. **Collect the facts first.** Know the source of each number and claim before writing the sentence.
   Do not invent a value to fill a table, or a reason to complete an argument.

Level does not mean length. An architecture document without protocols, ownership, ordering or failure
behaviour is an overview, and reviewers cannot approve an overview.

## Title, summary and headings

- **Title**: the name of the subject. No slogan, question or subtitle that restates it.
- **Status**: one word, such as "Proposal" or "Accepted", and a date. Do not add what the word already
  implies: a proposal is not implemented yet.
- **Summary**: one or two sentences for someone who knows nothing about the subject. Say what it is and
  how it works in principle. Leave out internal names, change lists and numbers, unless a number is the
  point.
- **Headings in designs and references** are noun phrases that name the topic precisely enough to
  choose from a table of contents.
- **Headings in reports** may state the finding.

| Instead of                                  | Write                              | Because                          |
| ------------------------------------------- | ---------------------------------- | -------------------------------- |
| How we deal with it when things go wrong    | Failure and disconnection handling | Spoken phrasing                  |
| Overview                                    | Architecture and responsibilities  | Names nothing                    |
| Making calls feel instant                   | Request path and latency           | Slogan                           |
| Connection setup, prewarm, retry and expiry | Connection lifecycle               | Lists the content of the section |

- **Group before splitting.** Four to six top-level sections suit most documents. A topic with one
  table or a few lines is a subsection of a related section. Do not number headings unless the format
  requires it.

## Tone and sentences

- **Lead with the point**, in the document, the section and the paragraph. Reasons follow it.
- Write in a neutral, written register: complete sentences, concrete nouns, active verbs. No greeting,
  praise, encouragement, rhetorical question, joke or exclamation mark.
- **Say who does what.** "The gateway rejects the request", not "the request is rejected", whenever the
  actor matters.
- Use one name for one thing, everywhere. A second name reads as a second thing. Define a new term
  where it first appears, and prefer a term the reader already uses over one you coin.
- State things directly. Avoid "not only … but also", "it is worth noting", "essentially", "robust",
  "seamless", "powerful", and claims such as "significantly faster" without the number.
- Write positively where possible. Contrast with a rejected idea only if the reader is likely to hold
  that idea.
- Do not compress. Dropped verbs, unexplained abbreviations, and arrows in place of words save
  characters and cost reading time.
- **Avoid parentheses.** Put the information in the sentence, give it its own sentence, or delete it.
  Keep them for expanding an abbreviation at first use. The same goes for asides between dashes.
- **A rewrite is not an expansion.** Add only what the reader needs in order to understand or trust the
  statement. If the new version is longer, check that each added word earns its place.
- Do not narrate the document, as in "this section will describe". Keep its history only where it
  explains the current decision.
- Delete closing paragraphs that repeat the section.

| Instead of                                                    | Write                                                                              |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| We've significantly optimized the pipeline for low latency.   | Sending each sentence as it completes cuts the first response from 2.4 s to 1.3 s. |
| It should be noted that retries may potentially cause issues. | A retry can charge the customer twice, because the endpoint is not idempotent.     |
| Router → cache miss → DB (P95 40 ms).                         | On a cache miss, the router reads the database, which takes 40 ms at P95.          |

See [references/rewrites.md](references/rewrites.md) for more examples.

## Evidence and uncertainty

- **Mark each number as measured, estimated or a target**, where it appears. Give the unit.
  Add the percentile, sample size, date or environment only when it changes what the number means, and
  write it as part of the sentence. Put the remaining conditions in a footnote.
- Use the precision the evidence supports. An estimate is "about 0.2 s", not "0.213 s".
- Do not add percentiles of consecutive steps and call the sum a percentile of the whole.
- Keep these apart: what was observed, what follows from it, what is assumed, what is unknown. Write
  "not measured" or "unconfirmed" plainly; one clear label is better than hedging every sentence.
- "The documentation does not list it" is not "it is unsupported". Write what the source says.
- **Separate decided, proposed and open.** For open points, say what would settle them.
- For each main decision, give the option rejected and the reason. State the cost of the chosen option
  too.
- When text and a figure, or two documents, give the same number, check that they agree after every
  change.

## Choosing the format

| Content                                  | Format                                     |
| ---------------------------------------- | ------------------------------------------ |
| Argument, cause, trade-off               | Prose                                      |
| Parallel items without shared attributes | Bulleted list                              |
| Steps where order matters                | Numbered list                              |
| Items compared on the same attributes    | Table                                      |
| Magnitude, trend, distribution           | Chart                                      |
| Connections, order, branching            | Diagram in Mermaid or SVG, never ASCII art |
| Text to copy or run                      | Fenced code block with its language        |

- **Show each fact once.** If a chart shows the values, the table goes and the prose explains them.
- **Lists**: keep items parallel in grammar and similar in length. Reasoning broken into bullets loses
  the words that connect it, so write it as a paragraph. Avoid lists nested more than two levels.
- **Tables**: short cells, units in the header, the compared item in the first column. Put
  explanations below the table. Do not leave a cell empty; write "none", "unknown" or "not applicable".
- **Diagrams**: left to right for a flow. Name parts as the text does, label the arrows, and mark system
  and vendor boundaries. Introduce the figure in the text, and use the caption for source and caveats.
- **Code and commands**: make examples run as written. Show placeholders clearly, and comment only on
  what is not obvious.
- **Bold** marks the few words a skimming reader needs. **Inline code** is for identifiers, commands,
  paths and literal values, not for product names or emphasis.

## Links, notes and references

- Link the source where the claim is made. Link text names the target: "[Retry policy](…)", not "here".
- Use footnotes for evidence, measurement conditions and sources that would interrupt the sentence.
  Anything the reader needs in order to understand the text stays in the text.
- Link a file at a fixed commit when the text depends on its current content, and give the date for a
  web page that may change.
- Check that every link opens for the intended readers. Do not cite an uncommitted file or a private
  conversation as if they could open it; say that it is not available yet.
- Before sharing outside the team, remove personal data, credentials, account IDs, internal addresses
  and local paths.

## Revising

- **Lose nothing silently.** When shortening or converting a document, each fact stays, moves to a
  linked document, or is reported as dropped. Keep units, caveats, and whether a value was measured.
- Fix the text that is there. Do not append a correction below a wrong statement.
- After a decision changes, search the whole document for the old one: summary, diagrams, tables,
  alternatives and open points.
- Match the surrounding document when editing a part of it.

## Before you finish

1. Read only the title, summary and headings. They must say what the document is about and in what
   order.
2. Read the first sentence of each section. Together they must carry the argument.
3. Check each number for its unit, source and measured or estimated status.
4. Look for one thing with two names, undefined abbreviations and words that add nothing.
5. Remove everything below the chosen level of detail, then check that no question a reviewer would ask
   has lost its answer.
6. Open the links and view the rendered output. Tables, footnotes and emphasis often
   break only there.

Report what was moved or dropped, and what could not be verified.
