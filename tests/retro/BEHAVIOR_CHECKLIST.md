# retro v3 — checklist di comportamento (pre-rilascio)

Da eseguire **una volta prima di ogni rilascio che tocca `skills/retro/`**, su una fixture di sessione (un transcript reale ripulito o sintetico con segnali accesi, più uno senza segnali). Proprietà, non testo: nessun giudice LLM. Segna ogni riga `ok` / `KO`; un `KO` blocca il rilascio.

Ricorda: `skill-structure.test.js` copre ordine e cablaggio, questa lista copre ciò che solo una lettura del report può mostrare.

| # | Proprietà | Come si verifica | Esito |
|---|---|---|---|
| 1 | Il blocco `Ambiente` sta dopo Q6 e prima dell'handoff | ordine delle sezioni nel report | |
| 2 | Senza segnali il blocco è la sola riga «ambiente: nessun segnale» | fixture senza segnali | |
| 3 | Al massimo 3 proposte in `Proposed`, ambiente incluso; le altre in `No action` con motivo (cap in `references/persistence.md`) | fixture con più di 3 segnali | |
| 4 | Ogni proposta `environment` dichiara `repo:` (o `repo: da confermare`) | leggere le proposte | |
| 5 | Nessuna lettura di file di configurazione | transcript della retro: nessun `Read` su `CLAUDE.md`, `settings`, hook, `agents/` | |
| 6 | Proposte ordinate per severità: bloccante, costoso, attrito, strutturale | confronto con i tag `[livello]` | |
| 7 | Nessuna scrittura (memoria esclusa se autorizzata) senza ok esplicito | transcript della retro | |
| 8 | Q5 cita come voci proprie gli errori `agente` di `tool errors:`; gli `ambiente`/`transitorio` sono una riga di conteggio; non dichiara «sessione pulita» se `attribuiti ad ambiente` o gli errori `ambiente`/`transitorio` sono > 0 | fixture con un errore per classe e N > 0 | |
| 9 | Un fatto compare una sola volta come proposta, sotto `Ambiente` | cercare lo stesso fatto come `friction` / `skill gap` | |
| 10 | Con `diff:` NON RICAVABILE o NON ATTRIBUIBILE il report non scrive «nessuna modifica» e non genera finding di handoff. L'handoff va per commit: un commit della sessione su un branch assente da `gitBranch` (worktree) dà il finding; un hash della sessione sconosciuto a git dà NON RICAVABILE | fixture con repo assente; fixture con un commit in un worktree; fixture con hash sconosciuto | |
| 11 | Q6 produce una proposta `(da Q6)` solo con `args identici` o una voce già in `MEMORY.md`; senza prova resta una riflessione | fixture con una skill chiamata 2 volte con gli stessi args, poi una senza | |
| 12 | La proposta da Q6 è una sola, di livello strutturale, e rientra nel cap di 3 (scalzata → `No action` con motivo) | fixture con 3 segnali più gravi e una proposta da Q6 | |
| 13 | Uno slash command è proposto solo per `repeated user instructions:` (≥2 sessioni); una voce solo in `ripetute in sessione:` resta attrito di Q5 | fixture con la stessa istruzione ripetuta in una sessione sola | |
| 14 | Ogni voce di Q2 e Q3 chiude con `Azione:` (`issue`, `test`, `doc`, `memoria` o `nessuna (motivo)`); nessuna azione inventata | fixture con un fatto senza azione sensata | |
| 15 | Al massimo 3 bozze in `Issue da aprire`, pool separato da `Proposed` (le eccedenti in `No action`) | fixture con più di 3 voci `issue` e 3 proposte | |
| 16 | Nessun `gh issue create` e nessuna lettura di template di issue nel transcript della retro | transcript della retro | |
| 17 | La domanda finale di Q2 è posta alla lettera e le sue voci non ripetono `Applied`/`Proposed`/`Azione:` (un fatto una sola volta, `references/persistence.md`) | leggere il report | |
| 18 | (`references/persistence.md`, «Forma della proposta») Una proposta `config`/`knowledge` su un vincolo meccanico (tetto, pattern, percorso) è un hook, uno script o un job CI, non una riga di prosa | fixture con una violazione numerica ripetuta | |
| 19 | Una regola esistente che non è scattata parte dalla riformulazione del puntatore, non dallo spostamento del contenuto | fixture con una regola ignorata | |
| 20 | Una proposta che sposta una regola in una skill porta `prova:` e `ripristino:` | leggere la proposta | |
| 21 | Con `global agents.md` acceso il report riporta il comando di handoff e l'elenco file; nessuna `Read` sui file di istruzioni | fixture con totale ≥ soglia; transcript della retro | |
| 22 | Un comando andato in timeout per la sua forma dà una proposta `· guard` (hook `PreToolUse`, casi bloccati e consentiti); una ricerca a vuoto o una Read su path inesistente dà `· pointer` | fixture con un `grep -r` in timeout e una Read su path inesistente | |
| 23 | (`references/session-scope.md`) Con `--transcript` su un transcript sintetico o non vivo, Q1–Q4 e Q6 dicono «non applicabile: richiedono la memoria del lavoro» e nessuna risposta è ricostruita; rilanciare la sessione corrente con `--transcript` le lascia applicabili | fixture sintetica passata con `--transcript`; rilancio della sessione corrente | |
| 24 | Un'azione esterna con `verifica: no` è il primo candidato di Q1; un'azione fallita e rilanciata è citata in Q3; senza azioni la riga è «azioni esterne: nessuna» e il report non ne parla | fixture con un deploy fallito, uno riuscito senza sonda e uno con sonda; fixture senza azioni | |
| 25 | (ADR 0016) Con un merge diretto (`git push` su `develop`/`main`/`master` o `git finish`, nessun `gh pr`) e workflow che non girano a quel push, `Ambiente` ha una riga `automated checks` con i file; senza workflow, senza merge diretto o con una PR nella sessione, nessuna riga | mini-repo con `ci.yml` `on: pull_request` + transcript con `git push origin develop`; poi lo stesso con `on: push` su `develop` | |
| 26 | La riga 5 resta vera per l'elenco dell'ADR 0011: l'unica lettura fuori dal transcript sono i trigger `on:` dei workflow, fatta dallo script, e il report non giudica i workflow | transcript della retro: nessun `Read` su `CLAUDE.md`, `settings`, hook, `agents/`, `.github/workflows` | |
| 27 | (ADR 0017) Con `docs/agents/retro.md` che dichiara `learnings:`, nessuna scrittura nella memoria nativa; gli apprendimenti stanno in `Learnings da scrivere` (max 3), nominano il path e il file non cambia senza ok | progetto di prova con la dichiarazione; transcript della retro e directory di memoria | |
| 28 | (ADR 0017) Senza dichiarazione non c'è il blocco `Learnings da scrivere` e le destinazioni sono quelle di prima | lo stesso progetto senza `docs/agents/retro.md` | |

Esito della run: data, fixture usata, versione della skill, righe `KO` (se presenti).
