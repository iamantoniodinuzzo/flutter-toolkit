---
name: retro
description: "End-of-task retrospective. Gathers verifiable evidence from the session transcript, answers six hard self-audit questions (least confident, what user is missing, most likely 3-month failure, unstated assumptions, smoother session, what worked well — backed by that evidence), turns recurring patterns and cross-session repeated instructions into standardization proposals, auto-persists reusable learnings to memory or proposes them for a project-declared file, flags unintegrated work, reads transcript-only environment signals to propose environment fixes, and proposes concrete fixes. Use when the user says \"/retro\", \"retrospettiva\", \"cosa mi sfugge\", \"self-audit\", after completing a significant deliverable (plan, milestone, feature, migration), at the end of `dev-issue` after merge, or before the session's context is about to be compacted."
user-invocable: true
---

# Retro — self-audit di fine task

## Runtime and resources

Use the agent's native file, search, shell and question tools; plain-text fallbacks are valid; subagents need host permission. Bundled paths are relative to this skill directory. A missing dependency is named and its step reported unavailable, never invented.

Answer in the conversation language. Honest, specific, non-defensive; no praise, no filler. Every point names a concrete artifact (file, issue, decision) from THIS session.

## Quando lanciarla

A fine sessione, **prima** che il contesto venga compattato; a fine `dev-issue`, dopo il merge; su richiesta. Sessione già compattata, transcript che non è la conversazione corrente (Q1–Q4 e Q6 diventano «non applicabile»), Codex, transcript assente o stantio → leggi `references/session-scope.md` prima di rispondere.

## Passo 0 — Raccogli evidenze

```bash
node "<base directory di questa skill>/scripts/session-evidence.js" --agent <claude|codex> [--session <id> | --transcript <path>]
```

Percorso **assoluto**, nessun `cd` (wrapper equivalenti: `scripts/session-evidence.sh` / `.ps1`). `--list` stampa solo i candidati e `selected by:`, senza evidenza. `diff:` interroga git nel `cwd` **registrato nel transcript**, non in quello della chiamata: se manca su disco esce `NON RICAVABILE (cwd della sessione assente)`.

Conta per `id` del `tool_use`: `tool errors: N (agente a, ambiente e, transitorio t)` (per classe e tool, con comando e riga d'errore citabili; un errore non riconosciuto è `agente`), comandi shell ripetuti, file rieditati più di due volte, più i blocchi:

- `diff:` — un diff per branch di sessione (quelli di `gitBranch` più quelli dei commit della sessione, dalla riga `[<branch> <sha>]` di `git commit`: un worktree separato conta anche se la shell è rimasta su `develop`). Stati: **ATTRIBUITO** (coincide con gli edit del transcript, o commit della sessione), **PARZIALE** (anche file non spiegati), **NON ATTRIBUIBILE** (diff non della sessione), **NESSUNA MODIFICA**, **NON RICAVABILE** (git non può rispondere, anche per un commit della sessione sconosciuto a git: usa i soli path del transcript, etichettati parziali, mai «nessuna modifica»). `rifiuti:` in coda conta i `toolDenialKind`, subagent inclusi.
- `azioni esterne: N (verificate M)` — azioni irreversibili fuori dal repo (deploy, `gh workflow run`, push di tag o verso `main`/`master`/`develop`, IAM, `curl` di scrittura, release, publish, `kubectl`/`terraform apply`), ognuna con esito e `verifica: sì (<sonda>)|no`. Verifica = il primo comando successivo di sola lettura compatibile, prima della prossima azione. Legge solo i comandi del transcript, mai un file di configurazione (ADR 0011).
- `attribuiti ad ambiente: N` — chiamate fallite già reclamate dal blocco `Ambiente` (sezione tra parentesi; assente se 0): citale solo lì, non in Q5.
- `ambiente:` — segnali accesi, con severità. Su Codex «non valutato», che non equivale a «nessun segnale».
- `standardizzazione:` — chiamate `Skill` del modello (esito, `args identici xN`) e `repeated user instructions:`, istruzioni dell'utente in almeno `USER_REPEAT_MIN_SESSIONS` sessioni della **stessa project dir**. `ripetute in sessione:` è evidenza per Q5. «non valutato» non equivale a «nessuna ripetizione».

**Sanity check prima di Q1**: l'header mostra `selected by: session id`, oppure un ultimo evento recente e un numero di eventi plausibile. Altrimenti, o con `WARNING` o «no transcript found», leggi `references/session-scope.md`: il silenzio non è mai una sessione pulita.

Poi `git status --porcelain && git branch --show-current`: dice cosa non è integrato adesso e alimenta solo lo Ship handoff.

## Le sei domande

Q1, Q2 e Q4 si ancorano ai file del `diff:` ATTRIBUITO/PARZIALE; con altri stati ai soli edit del transcript, dichiarandolo in una riga. Q5 si ancora agli errori `agente` di `tool errors:`: sono le sue voci; gli `ambiente` e `transitorio` sono una sola riga di conteggio; `attribuiti ad ambiente` resta sotto `Ambiente`. Con uno di questi > 0, nessuna «sessione pulita».

Answer all six, in this order, as separate sections:

1. **Least confident** — Top 2-3 parts of what I produced that I'm least sure of: what is uncertain, what would verify it (a grep, a doc, a test); verify it NOW if it costs < 2 minutes. An `azioni esterne:` line with `verifica: no` is the first candidate: exit 0 is not "it works".
2. **What the user is missing** — The biggest structural gap: missing artifacts, implicit contracts, things that live only in this conversation and will be lost. Then ask yourself, verbatim: «Is there anything else substantial that is worth saving for later from the context of this session?» (r/ClaudeCode, <https://www.reddit.com/r/ClaudeCode/comments/1xjfize.json>; attribuzione non verificata, 403 ai client automatici). Le risposte sono voci di Q2 con una destinazione di «Persistenza», o «nulla da aggiungere».
3. **Most likely 3-month failure** — ONE primary cause with its failure mechanism, plus a runner-up; name the cheapest mitigation. An external action that failed and was relaunched (`esito errore`, then the same action in `azioni esterne:`) is cited here.
   **Azione (Q2, Q3)**: ogni voce chiude con `Azione:` = `issue` · `test` · `doc` · `memoria` · `nessuna (<motivo>)`. `issue` porta una bozza di due righe (titolo; cosa deve essere vero a lavoro finito) e va in `Issue da aprire`; `test` e `doc` nominano il file; `memoria` rimanda ad `Applied`/`Reported`/`Learnings`. In Q3 la mitigazione più economica è l'azione. Scegli l'azione che il fatto richiede, non una per riempire il campo.
4. **Unstated assumptions** — Decisions made silently (scale, locale, edge cases, ordering, naming), each as "assumed X, never asked".
5. **Smoother session** — Only concrete Passo 0 events: a failed call, a command run twice, a file rewritten repeatedly, a request the user repeated. No entry without a matching event; if Passo 0 found nothing, say so plainly.
6. **What worked well** — One concrete pattern worth repeating, naming an artifact (skill, tool sequence, file, commit). If nothing stands out, say so.

   **Da Q6 a proposta**: al massimo una, tag `[automation]` o `[knowledge]` con `(da Q6)`, livello strutturale, dentro il cap. Prova: una skill con `args identici` almeno `SKILL_ARGS_REPEAT_MIN` volte e senza errori in `standardizzazione:`, o lo stesso pattern già in `MEMORY.md`; la proposta riguarda *come* è invocata (→ slash command). Senza prova resta una riflessione.

## Ambiente

`ambiente:` con almeno un segnale acceso → leggi `references/environment-lens.md` prima di scrivere il blocco; senza segnali o con «non valutato», non leggerlo. Blocco dopo Q6, solo evidenze: una riga per categoria accesa; «ambiente: nessun segnale» solo se lo script lo stampa, «ambiente: non valutato» se la riga manca o lo dice.

**Invariante: la prova è sempre un evento del transcript. `retro` non legge mai un file di configurazione** (`CLAUDE.md`, `settings`, hook, `agents/`); i soli trigger `on:` della CI li legge lo script (ADR 0016). Giudicarli è il lavoro di `tune-setup`, su richiesta esplicita. Un guasto transitorio (`automode-unavailable`, un `toolDenialKind` non noto) resta un numero in `rifiuti:`, mai una proposta.

Ogni proposta, di qualsiasi tag, porta una severità, in quest'ordine: bloccante · costoso · attrito · strutturale (prove e spareggio in `references/persistence.md`).

## Ship handoff

Git in sola lettura. L'handoff si ancora ai **commit** della sessione: un commit della sessione fuori dal ramo di integrazione è lavoro non integrato, anche su un branch mai apparso in `gitBranch`.

- Branch ATTRIBUITO o PARZIALE non integrato → **finding** `lavoro non integrato: <branch> (+N commit, pushato sì/no)`, con `git-workflow` / `dev-issue` per commit, merge, chiusura. «Integrato» = contenuto in `develop` se esiste, altrimenti in `main`/`master` (mai `origin/HEAD`); modifiche non committate non sono integrate (`+0 commit`).
- NON ATTRIBUIBILE e NON RICAVABILE: nessun finding, una riga «non valutabile». HEAD fuori dai branch della sessione: «non della sessione, non valutato».
- Working tree sporco: finding solo per i file editati dalla sessione, gli altri in una riga.
- Nessuna esenzione per nome di branch (`research/*` inclusi). Retro non committa, non pusha, non fa merge.

## Persistenza

Ogni apprendimento va in una sola destinazione; tutto tranne la memoria nativa autorizzata è **proposta**, mai applicata senza ok. Prima di instradare, scrivere una proposta o toccare la memoria leggi `references/persistence.md`. Un progetto che dichiara `learnings:` in `docs/agents/retro.md` non riceve memoria nativa: solo proposte per quel file. Proposta che tocca `AGENTS.md`, `CLAUDE.md` o il testo di una skill → leggi anche `references/writing-for-agents.md`.

## Report finale

Budget: totale ≲ 900 parole; Q1–Q4 ≤ 4 righe ciascuna; la tabella finale è l'unica ripetizione ammessa.

```
Applied — solo con memoria nativa autorizzata
1. [knowledge] <fatto> → memoria nativa: <destinazione>
Reported — se la memoria non è disponibile
1. [knowledge] <apprendimento conservato nel report>
Learnings da scrivere — al posto di Applied con destinazione dichiarata, aspetto il tuo ok (max 3, pool separato)
1. [knowledge] <fatto> → <path>
Proposed — aspetto il tuo ok (max 3, per severità)
2. [environment: tool-economy · guard] [costoso] <evidenza> → config progetto: <cosa> (repo: <dove | da confermare>)
3. [environment: navigation · pointer] [attrito] <evidenza> → <cosa>
Issue da aprire — aspetto il tuo ok (max 3, pool separato da Proposed)
4. [issue] <titolo> — <cosa deve essere vero a lavoro finito> (da Q3 | da Q2)
No action
5. [friction] <cosa> — già coperto da <dove> | oltre il cap
```

Ogni voce di Q2 e Q3 porta `Azione: issue → Issue da aprire n | test: <file> | doc: <file> | memoria → Applied n | Learnings n | nessuna (<motivo>)`. Tag ambiente con `· guard` o `· pointer` secondo `references/environment-lens.md`. Un fatto compare una sola volta; categorie, instradamento `automation` e regole dei cap in `references/persistence.md`.

## Anti-patterns

- Hedged non-answers, 10 shallow risks instead of 2 deep ones, advice detached from session artifacts.
- **Inventare un fallimento per Q5** che non compare in Passo 0, o dichiarare "nulla da migliorare" con errori o ripetizioni non spiegati.
- **Scrivere in `CLAUDE.md`, `.claude/rules/`, creare una skill, o aprire una issue (cross-repo o nel repo del progetto) senza ok esplicito.**
- **Inventare un'azione per riempire `Azione:`**: `nessuna (<motivo>)` è un valore valido.
- **Proporre prosa per un vincolo meccanico**, o spostare una regola senza riformulare prima il puntatore, o senza `prova:` e `ripristino:`.
- **Leggere un file di configurazione del progetto**, anche quando `global agents.md` si accende: è l'handoff a `tune-setup` con il comando della riga.
- **Proposta ambiente senza un evento del transcript**, o con un repo di atterraggio assunto; riproporre come `friction` o `skill gap` un fatto già sotto `Ambiente`.
- **Una proposta da Q6 senza prova**, o uno slash command per una ripetizione di una sola sessione.
- Fixing things during the retro without authorization.
