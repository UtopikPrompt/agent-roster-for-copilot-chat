# Aro Optimization Proposals Aligned with VS Code AI-Agent Features

Status: **proposal document, not an approved implementation decision**
Review date: 2026-11-29
Scope: documentation only. No code, package metadata, README, or test changes are part of this document.

This document describes how Aro, the orchestrator in this roster, could stay token- and cost-efficient, smart, automated, and customizable inside VS Code Chat while reusing native VS Code AI-agent features instead of recreating them. It separates documented platform facts, Aro proposals, tradeoffs, inferences, and unknowns.

## Status Labels

| Label | Meaning |
| --- | --- |
| **Documented fact** | Stated in a VS Code official documentation page cited in this file, or observed in this repository. |
| **Proposal** | A candidate change for Aro or its roster. Not approved and not scheduled. |
| **Inference** | A reasoned conclusion not stated by a source. Requires validation. |
| **Unknown** | Not established by the sources reviewed. Must not be relied on. |

## Evidence Basis and Caveats

- **Official sources.** The VS Code documentation pages listed in [Source Index](#source-index) were supplied as the evidence basis for this review and are dated 2026-11-29.
- **Enumeration caveat.** The 70 URLs under `/docs/agents/` were enumerated manually from the sitemap and read in batches. Related customization pages outside that path were also reviewed. Manual enumeration can miss pages, so absence of a feature from this document is not proof that the platform lacks it.
- **No re-verification of external sources.** The cited URLs were not re-fetched when this document was saved, and no Aro, extension, or VS Code test was run. Any claim about a page should be re-checked against the live page before relying on it. Repository facts below were re-verified against the working tree on 2026-11-29.
- **No formal roadmap found.** No formal VS Code roadmap page was found in the reviewed `/docs/agents/` section. The one dated change is the planned removal of the Local agent harness in February 2027. Many capabilities are marked Preview or Experimental. Any broader direction in this document is an inference, not a platform commitment.
- **No measured savings.** This document does not claim that Aro reduces cost or improves quality. Such claims require the benchmark described in [Validation Approach](#validation-approach).

## Current Aro Baseline (Repository Facts)

Verified against the working tree on 2026-11-29.

- **Documented fact (repo).** [`agents/Aro.agent.md`](../agents/Aro.agent.md) declares the tools `vscode/askQuestions`, `agent`, and the extension-qualified tools `aroGetModelRecommendations`, `aroRecordModelOutcome`, and `aroGetSkillProcedure` (prefixed `UtopikPrompt.agent-roster-for-copilot-chat/`).
- **Documented fact (repo).** Aro's `agents` allowlist contains 51 subagents: 8 advisors (CodeDomainAdvisor, CodeFrontendAdvisor, CodeBackendAdvisor, InfraDevOpsAdvisor, DocsGovernanceAdvisor, BusinessKnowledgeAdvisor, UtilityAdvisor, ProjectAssessmentAdvisor) and 43 specialists and utility workers.
- **Documented fact (repo).** [`docs/agents.md`](./agents.md) states the contract: advisors select a worker without tools and recommend one worker only from the candidates Aro supplies; specialists execute within declared tools and never delegate; Aro sends only the minimum context the specialist needs.
- **Documented fact (repo).** Aro already has model-recommendation and outcome-recording tools. These are Aro-owned routing data.
- **Documented fact (repo).** Aro's routing sequence consults an advisor before every specialist call. This adds a model request per specialist dispatch, which bears on cost (see Proposal 3).

## Native VS Code Capabilities Relevant to Aro

### Agents, subagents, and harnesses

- **Documented fact.** VS Code distinguishes agents, subagents, and agent harnesses. Copilot harness subagents are invoked with `task`; the Local harness uses `runSubagent`. ([Agents concepts](https://code.visualstudio.com/docs/agents/concepts/agents); [Subagents](https://code.visualstudio.com/docs/agents/run/subagents); [Agent harnesses](https://code.visualstudio.com/docs/agents/run/agent-harnesses); [Move to Copilot](https://code.visualstudio.com/docs/agents/run/move-to-copilot))
- **Documented fact.** The Local harness is planned for removal in February 2027. ([Agent harnesses](https://code.visualstudio.com/docs/agents/run/agent-harnesses))
- **Documented fact.** Delegated subagents make separate model requests. Delegation is therefore not automatically cheaper in total tokens. ([Subagents](https://code.visualstudio.com/docs/agents/run/subagents))

### Context and tool controls

- **Documented fact.** Context is assembled from layers. Semantic indexing returns relevant snippets, not the whole workspace. Compaction and tool or path scoping can reduce input. Explicit handoffs matter. ([Context](https://code.visualstudio.com/docs/agents/concepts/context); [Tools](https://code.visualstudio.com/docs/agents/concepts/tools); [Optimize usage](https://code.visualstudio.com/docs/agents/guides/optimize-usage))

### Model selection

- **Documented fact.** Auto selects a model per request. Fusion can coordinate several models and may use more credits. ([Choose a model](https://code.visualstudio.com/docs/agents/guides/choose-a-model); [Language models](https://code.visualstudio.com/docs/agents/concepts/language-models))
- **Documented fact.** Model comparison is limited: it runs in the Agents window, supports 2 to 10 models, excludes Auto, and comparison runs use Allow all. ([Compare models](https://code.visualstudio.com/docs/agents/run/compare-models))

### Safety and review

- **Documented fact.** Prompts are not permission boundaries. Approvals and sandboxing are host-managed. Checkpoints do not undo terminal, network, or external effects. Copilot sandbox scope and platform limits apply. ([Approvals](https://code.visualstudio.com/docs/agents/run/approvals); [Agent sandboxing](https://code.visualstudio.com/docs/agents/run/agent-sandboxing); [Review code edits](https://code.visualstudio.com/docs/agents/run/review-code-edits); [Trust and safety](https://code.visualstudio.com/docs/agents/concepts/trust-and-safety))

### Planning, automation, and diagnostics

- **Documented fact.** Native Plan, automations, the Chat debug view, and the cache explorer exist. ([Planning](https://code.visualstudio.com/docs/agents/run/planning); [Automations](https://code.visualstudio.com/docs/agents/run/automations); [Chat debug view](https://code.visualstudio.com/docs/agents/agent-troubleshooting/chat-debug-view); [Cache explorer](https://code.visualstudio.com/docs/agents/agent-troubleshooting/cache-explorer))
- **Documented fact.** Cloud automations run on GitHub. Local automations need an active host. Cache diagnostics are not proof of billing. Debug exports may contain sensitive content.

### Customization and distribution

- **Documented fact.** Native custom agents, instructions, skills, hooks, and plugins exist. Hooks execute code. Plugin portability is partial. ([Customize Copilot](https://code.visualstudio.com/docs/agents/guides/customize-copilot-guide); [Custom agent file reference](https://code.visualstudio.com/docs/agents/reference/custom-agent-file-reference); [Agent plugin reference](https://code.visualstudio.com/docs/agents/reference/agent-plugin-reference); [Custom agents](https://code.visualstudio.com/docs/agent-customization/custom-agents))

## Proposals

Each proposal is a candidate, not an approved decision.

### Proposal 1: Keep Aro as the advisor-led router; leave runtime to the host

- **Status:** Proposal.
- **Idea.** Aro owns routing decisions: scoping the request, choosing advisors and workers, writing bounded briefs, and reconciling results. The native host owns execution, approvals, sandboxing, checkpoints, planning, and session state.
- **Reuse.** Use native approvals and sandboxing for enforcement. Do not build Aro-specific permission layers that imply a security boundary. Prompts are not permission boundaries (documented fact above).
- **Tradeoff.** Aro must avoid assuming it controls side effects it cannot enforce.

### Proposal 2: Native Auto or Fusion as baseline; Aro model learning as an optional, transparent policy

- **Status:** Proposal, with an unverified assumption (see Unknowns).
- **Idea.** Treat native Auto as the default model path. Keep Aro's `aroGetModelRecommendations` and `aroRecordModelOutcome` tools as an optional policy that can be turned on, inspected, and disabled. Record which policy chose each model.
- **Tradeoff.** Fusion can use more credits (documented fact), so routing to it is not automatically cheaper. Model comparison cannot exclude Auto and runs under Allow all, so it is a measurement tool, not a production policy.
- **Inference.** Learned routing needs enough outcome data to be better than Auto. Until measured, it should be described as a hypothesis.

### Proposal 3: Reduce aggregate tokens through minimal handoffs, context, and tool scopes

- **Status:** Proposal.
- **Idea.** Limit each brief to what the specialist needs, scope tools per specialist, and prefer path-scoped context over broad workspace reads. Use explicit handoffs so each dispatch carries a bounded delta rather than the full conversation.
- **Caution.** Each advisor consultation and each subagent run is a separate model request (documented fact). Delegation may increase total tokens even when each brief is small. Aro should measure advisor-step overhead. The suggestion to skip advisor consultation for single-worker requests conflicts with Aro's current routing requirement and should **not** be adopted without an explicit change to that requirement.
- **Inference.** Scoped tools and paths reduce input per request; they do not reduce the number of requests.

### Proposal 4: Reuse native tools, context, planning, automation, and review

- **Status:** Proposal.
- **Idea.** Use native Plan for multi-step work plans, native automations for recurring tasks (cloud for GitHub-hosted runs, local only when the host is active), and native review of edits. Do not duplicate planning UI, task scheduling, or diff review in Aro.
- **Tradeoff.** Local automations stop when the host is inactive. Aro documentation must not promise unattended local execution.

### Proposal 5: Delegate enforcement and durable session state to VS Code; keep only routing data in Aro

- **Status:** Proposal.
- **Idea.** Let VS Code persist conversation state, checkpoints, and approvals. Limit Aro's stored data to what routing needs: model recommendations and outcome records. Avoid storing transcripts or tool outputs in Aro-owned files.
- **Tradeoff.** Native session state is host-managed, so its retention and format are not under Aro's control.

### Proposal 6: Prioritize Copilot harness compatibility and feature detection; do not promise Local parity

- **Status:** Proposal.
- **Idea.** Target the Copilot harness (`task` for subagents) as the primary path. Detect feature availability at runtime rather than assuming it. Do not promise parity on the Local harness, which is planned for removal in February 2027 (documented fact).
- **Unknown.** Whether Aro's current `agent` tool invocations map to Copilot `task` in every host configuration has not been verified in this review.

### Proposal 7: Use native diagnostics for evaluation; protect sensitive logs

- **Status:** Proposal.
- **Idea.** Use the Chat debug view and cache explorer to inspect request flow and cache behavior during benchmarking. Treat cache diagnostics as performance evidence, not billing evidence.
- **Caution.** Debug exports may contain sensitive content. Exports should be redacted or excluded from committed repository files, and must not be placed in the repository.

### Proposal 8: Consider portable packaging only where it adds value; preserve extension and chat integration

- **Status:** Proposal, with an assumption that requires testing.
- **Idea.** Evaluate native plugin packaging for parts of the roster that are useful outside this extension, such as instructions or skills. Keep the extension's chat integration and Aro's custom tools as they are.
- **Tradeoff.** Plugin portability is partial (documented fact). Hooks execute code and need review before distribution. Do not migrate without testing.

## Tradeoffs Summary

| Area | Benefit | Cost or risk |
| --- | --- | --- |
| Advisor step before each specialist | Better worker selection | Extra model request per dispatch (documented fact) |
| Native Auto baseline | Platform-managed model choice | Less control over per-task model; Aro policy must prove value |
| Fusion | Multi-model coordination | May use more credits (documented fact) |
| Scoped tools and paths | Smaller inputs | Possible loss of needed context if scoped too narrowly |
| Native automations | Reuse platform scheduling | Local automations need an active host |
| Native diagnostics | Measurement without custom tooling | Exports may contain sensitive content |
| Native plugins | Portability | Partial portability; hooks execute code |

## Recommendations (Prioritized)

These are proposals for discussion. None is approved.

1. **Measure before changing routing.** Run the validation approach below to establish total task cost and quality for the current Aro flow and for a native-Auto baseline. Decide on Aro model-learning only from that evidence.
2. **Reduce per-dispatch overhead.** Define minimal brief and tool-scope templates per specialist. Preserve the advisor-before-specialist requirement while measuring its total token cost.
3. **Make Aro's model policy optional and visible.** Expose which policy chose each model. Allow users to fall back to native Auto.
4. **Adopt native planning, automation, and review.** Remove or avoid Aro-specific equivalents where native features cover the same need.
5. **Pin Copilot harness support and add feature detection.** Document Copilot `task` as the supported path. Do not promise Local harness behavior after February 2027.
6. **Set a data-handling rule for logs.** Redact or exclude debug exports and keep Aro's stored data limited to routing records.
7. **Evaluate plugin packaging as a separate, tested step.** Do not migrate existing agents until a portability test passes.

## Validation Approach

No test has been run for this document. The following approach is proposed.

1. **Define tasks.** Select a fixed set of representative requests (single-worker, multi-worker independent, and multi-worker dependent). Freeze acceptance criteria before running.
2. **Define arms.** Compare (a) current Aro flow and (b) native Auto without Aro routing. Record the model and policy used for each run. Do not bypass Aro's required advisor selection in a production flow.
3. **Measure cost.** Record total tokens and request counts per task, including advisor and subagent requests. Do not infer billing from cache diagnostics.
4. **Measure quality.** Score each output against the frozen acceptance criteria with a blind reviewer where possible.
5. **Record environment.** Record VS Code version, harness (Copilot or Local), model availability, and repository commit with clean or dirty status.
6. **Check sensitive data.** Confirm that exported debug data is redacted and not committed.
7. **Report results.** Report the numbers and their limitations. Do not claim savings unless the data supports them.

## Unknowns

- **Unknown.** Whether Aro's `agent` tool dispatch maps to Copilot `task` in all supported configurations.
- **Unknown.** Whether Aro outcome data is sufficient to improve on native Auto.
- **Unknown.** The actual token cost of each advisor consultation in typical use.
- **Unknown.** Whether any roadmap item beyond the Local harness removal exists outside the reviewed pages.
- **Unknown.** Whether native plugin packaging preserves Aro's custom tools and extension chat integration.

## Decision and Approval Status

- This document records **proposals only**.
- **Approval status:** not approved. No decision in this document is accepted. Accepting any proposal requires explicit approval from the repository's documented decision authority, which this document does not name.

## Source Index

All links are official VS Code documentation, reviewed 2026-11-29.

- [Agents concepts](https://code.visualstudio.com/docs/agents/concepts/agents)
- [Subagents](https://code.visualstudio.com/docs/agents/run/subagents)
- [Agent harnesses](https://code.visualstudio.com/docs/agents/run/agent-harnesses)
- [Move to Copilot](https://code.visualstudio.com/docs/agents/run/move-to-copilot)
- [Context](https://code.visualstudio.com/docs/agents/concepts/context)
- [Tools](https://code.visualstudio.com/docs/agents/concepts/tools)
- [Optimize usage](https://code.visualstudio.com/docs/agents/guides/optimize-usage)
- [Choose a model](https://code.visualstudio.com/docs/agents/guides/choose-a-model)
- [Language models](https://code.visualstudio.com/docs/agents/concepts/language-models)
- [Compare models](https://code.visualstudio.com/docs/agents/run/compare-models)
- [Approvals](https://code.visualstudio.com/docs/agents/run/approvals)
- [Agent sandboxing](https://code.visualstudio.com/docs/agents/run/agent-sandboxing)
- [Review code edits](https://code.visualstudio.com/docs/agents/run/review-code-edits)
- [Trust and safety](https://code.visualstudio.com/docs/agents/concepts/trust-and-safety)
- [Planning](https://code.visualstudio.com/docs/agents/run/planning)
- [Automations](https://code.visualstudio.com/docs/agents/run/automations)
- [Chat debug view](https://code.visualstudio.com/docs/agents/agent-troubleshooting/chat-debug-view)
- [Cache explorer](https://code.visualstudio.com/docs/agents/agent-troubleshooting/cache-explorer)
- [Customize Copilot](https://code.visualstudio.com/docs/agents/guides/customize-copilot-guide)
- [Custom agent file reference](https://code.visualstudio.com/docs/agents/reference/custom-agent-file-reference)
- [Agent plugin reference](https://code.visualstudio.com/docs/agents/reference/agent-plugin-reference)
- [Custom agents](https://code.visualstudio.com/docs/agent-customization/custom-agents)
