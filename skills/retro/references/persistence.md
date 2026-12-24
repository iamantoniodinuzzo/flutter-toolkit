# Retro: persistenza, forma delle proposte, categorie e cap

Letto da `SKILL.md` («Persistenza») prima di instradare un apprendimento, scrivere una proposta o toccare la memoria nativa.

## Destinazione dichiarata dal progetto

Prima di instradare, leggi `docs/agents/retro.md` nella root del progetto della sessione. Il file è la dichiarazione, una riga:

```
- learnings: docs/learnings.md
```

Con quella riga, per gli apprendimenti (destinazione «memoria nativa» qui sotto):

1. Nessuna scrittura nella memoria nativa, indice compreso.
2. Ogni apprendimento è una proposta nel blocco `Learnings da scrivere`, che nomina il path dichiarato. Pool proprio, max 3: gli altri vanno in `No action` con il motivo. Si scrive solo dopo l'ok.
3. Leggi prima il file dichiarato e, se una voce copre già il fatto, proponi di aggiornarla. Se il file manca, la proposta lo crea.
4. Path tra i file che `retro` non legge mai (per esempio `CLAUDE.md`): proponi senza aprirlo e dichiara che la dedup non è stata fatta.
5. Valore vuoto o path fuori dal progetto: ancora nessuna memoria nativa; gli apprendimenti restano in `Reported` con il motivo.
6. Le preferenze personali dell'utente restano in `Reported`: il file è versionato e condiviso.
7. Dove il testo accetta una voce in `MEMORY.md` come prova (Q6, `automation`), vale anche una voce del file dichiarato.

Senza il file, o senza la riga `learnings:`, il resto di questo file vale invariato.

## Destinazioni

Le configurazioni del progetto includono `AGENTS.md` e `.codex/config.toml` per Codex; le relative modifiche restano proposte finche non autorizzate.

Proposta che tocca `AGENTS.md`, `CLAUDE.md` o il testo di una skill, nuova o esistente → leggi `references/writing-for-agents.md` prima di scriverla.

Route each learning to exactly one destination:

| Destinazione | Quando | Chi approva |
|---|---|---|
| Memoria nativa autorizzata; apprendimenti nel report se assente | Default, senza destinazione dichiarata. Serve *a volte*, dipende dal contesto della sessione (pattern scoperto, gotcha, preferenza) | Solo se consentito dall'host e dalle autorizzazioni correnti |
| Config del progetto target (`CLAUDE.md` / `.claude/settings.json` / hooks / `agents/`) | Convenzione permanente che deve guidare *ogni* sessione futura su questo repo | Proposta — aspetta l'ok |
| Automation spec (skill / hook / slash command / subagent) | Pattern ripetuto che dovrebbe diventare automazione riutilizzabile | Proposta — aspetta l'ok |
| Issue cross-repo su `iamantoniodinuzzo/flutter-toolkit` | L'attrito risale a una skill del toolkit stesso, non al progetto target | Proposta — aspetta l'ok |
| Issue nel repo del progetto | Lavoro sul deliverable scoperto da Q2 (inclusa la domanda finale) o da Q3 | Proposta — aspetta l'ok |

`.claude/rules/` con frontmatter `paths:` **non** è una destinazione a basso costo: viene caricato all'avvio indipendentemente dallo scoping ([claude-code#16299](https://github.com/anthropics/claude-code/issues/16299)), quindi non risparmia contesto rispetto a `CLAUDE.md`. Non instradarci nulla per motivi di token.

**Issue cross-repo**: `gh issue create --repo iamantoniodinuzzo/flutter-toolkit`, con `--repo` **sempre esplicito** — non va mai dedotto dal `git remote` locale, che punta al progetto target, non al toolkit. Sempre "Proposta — aspetta l'ok": aprire una issue pubblica su un altro repo non è mai un default silenzioso. `tune-setup` può produrre la stessa destinazione in modo indipendente, sulla propria evidenza — non c'è canale di handoff tra le due skill.

## Forma della proposta

Queste regole danno forma a una proposta `config` o `knowledge` che ha già il suo evento del transcript; non ne creano una.

1. **Vincolo meccanico → controllo.** Classifica prima la violazione. Meccanica (un tetto numerico, un pattern fisso, un percorso) → la proposta è un hook, uno script o un job CI. Un giudizio → prosa in `CLAUDE.md` o memoria.
2. **Puntatore prima del contenuto.** Se la regola esisteva e non è scattata, la proposta riformula prima il puntatore, con il caso e la condizione (vedi «Context pointers» in `references/writing-for-agents.md`); sposta il contenuto solo se la riformulazione non basta.
3. **Regola spostata: prova e ripristino.** Una proposta che sposta una regola da sempre-caricata a skill o on-demand porta `prova:` (una domanda da porre in una sessione nuova, con il comportamento atteso) e `ripristino:` (come tornare indietro).

**Prima di scrivere nella memoria nativa** (mai con una destinazione dichiarata):
Usa solo una destinazione offerta dall'agente e autorizzata. Se assente, lascia gli apprendimenti nel report; non creare `MEMORY.md` o altri sostituti. I passi seguenti su `MEMORY.md` si applicano solo alla memoria Claude quando presente.
1. Leggi `MEMORY.md`. Se una voce esistente copre già il fatto, **aggiorna quel file** (segui il formato già in uso lì — spesso più fatti correlati nello stesso file, separati da `---`) invece di crearne uno nuovo.
2. Se l'indice è cresciuto e più voci coprono lo stesso tema, consolidale in una.
3. Nessun cap numerico rigido — la cifra "solo le prime 200 righe si caricano" circola su Reddit ma non è verificata in questo ambiente; non progettare intorno a un numero che non hai controllato.

**Issue nel repo del progetto**: retro presenta titolo e bozza e non esegue `gh issue create`; non legge nemmeno i template di issue del progetto (invariante di «Ambiente»). La crea l'utente o la sua skill di issue. Non è la issue cross-repo: quella riguarda l'attrito di una skill del toolkit.

Le proposte per config del progetto, automation spec, issue cross-repo o issue nel repo del progetto restano **proposte**: presentale, non applicarle senza ok esplicito. Le proposte `environment` non sono mai «Applied» e dichiarano il repo di atterraggio (`repo: da confermare` se il transcript non lo dice).

Per un audit più ampio della configurazione (CLAUDE.md, settings, hooks, agents/, skill-trigger-miss), fuori dal perimetro di questa skill: esegui `tune-setup` — su richiesta esplicita, non da qui.

## Severità

Ogni proposta porta un livello di severità, in questo ordine (spareggio: più eventi del transcript a sostegno, poi meno righe di prova):

| Livello | Prova misurabile nel transcript |
|---|---|
| bloccante | accesso o permesso negato che ha fermato l'agente |
| costoso | una chiamata o una riga di contesto sopra soglia, o ripetuta |
| attrito | ricerca a vuoto, check fallito, Read su path inesistente |
| strutturale | proprietà costante misurata nel transcript (es. dimensione delle istruzioni caricate) |

La tabella vale per **tutte** le proposte, anche dei tag non ambiente.

## Proposta che sposta una regola

Nel report una proposta che sposta una regola porta una riga in più:

```
   [knowledge] [strutturale] <vincolo meccanico> → hook: <cosa>
      prova: <domanda in sessione nuova → comportamento atteso> · ripristino: <come tornare indietro>
```

## Categorie

Categorie: `skill gap` (l'agente ha sbagliato o ha impiegato più tentativi) · `friction` (passo manuale ripetuto, cosa chiesta esplicitamente che doveva essere automatica) · `knowledge` (fatto su progetto/preferenze che l'agente non sapeva) · `automation` (pattern ripetuto che potrebbe diventare skill/hook/slash command/subagent — include esplicitamente: istruzioni ripetute che potrebbero diventare uno slash command, un workflow che dovrebbe diventare una skill o un subagent dedicato; instradamento: istruzione in `repeated user instructions:` o skill con `args identici` → slash command · workflow ripetuto → skill · competenza di dominio ricorrente → subagent · convenzione di progetto → `[knowledge]` verso config progetto; solo il primo ha un contatore, gli altri richiedono una voce già in `MEMORY.md` più l'evento di sessione) · `environment` (solo con prova dal blocco `Ambiente`, sottocategoria tra parentesi: `tool-economy`, `navigation`, `automated-checks`, `information-access`, `global-agents-md`), con `· guard` o `· pointer` nel tag secondo `references/environment-lens.md`.

## Cap e un fatto una sola volta

Cap unico: **max 3 proposte** in "Proposed", ambiente incluso: restano le 3 di severità maggiore, le altre vanno in `No action` con il motivo. Un `automation` senza costo misurato è «strutturale». Più segnali che portano a una sola proposta contano una voce. Le scritture autorizzate "Applied" nella memoria nativa non contano nel cap — sono già fatte, non richiedono slot di attenzione dell'utente.

Le bozze `issue` hanno un pool proprio: **max 3** in `Issue da aprire`, nell'ordine di provenienza Q3, Q2; le altre vanno in `No action` con il motivo. Il pool non consuma slot del cap di `Proposed` e viceversa. Lo stesso vale per il pool `Learnings da scrivere` (max 3).

Un fatto compare **una sola volta** nel report: un punto già in `Proposed`, `Applied`, `Reported` o `Learnings da scrivere` non diventa anche bozza di issue. Come proposta vince `Ambiente`: Q1 può nominarlo (verificarlo ora non è una proposta), Q5 tiene solo il comportamento dell'agente. Un'istruzione che è sia in `ripetute in sessione:` sia in `repeated user instructions:` è la proposta `automation`: Q5 non la riconta.
