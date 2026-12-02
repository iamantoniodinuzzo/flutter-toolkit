# Retro: casi rari di sessione

Letto dal Passo 0 di `SKILL.md` quando la sessione è già compattata, il transcript non è la conversazione corrente, l'agente è Codex, o l'header di `session-evidence.js` mostra `WARNING` o «no transcript found».

## Sessione compattata o non corrente

Se la sessione è **già stata compattata** quando parte la retro: dichiaralo apertamente nella risposta e limita Q5 a ciò che il Passo 0 conferma dal transcript — non riempire con ricordi plausibili del riassunto.

Q1, Q2, Q3, Q4 e Q6 richiedono la memoria del lavoro, che esiste solo per la conversazione corrente. Se il transcript analizzato non è la conversazione corrente — l'utente indica un'altra sessione, oppure il Passo 0 gira con `--session <id>` o `--transcript <path>` su una sessione non viva o sintetica (header `selected by:` che non è la sessione corrente, o `WARNING` di transcript obsoleto) — lavora solo sulle evidenze: Passo 0 (con `diff:`), Q5, blocco `Ambiente` e Ship handoff. Q1, Q2, Q3, Q4 e Q6 si dichiarano «non applicabile: richiedono la memoria del lavoro», senza risposte ricostruite. Conta l'identità con la conversazione corrente, non il flag: rilanciare la sessione corrente con `--transcript` o `--session` lascia le domande applicabili. Più sessioni insieme: fuori scope.

## Compatibilita della sessione

Passa `--agent claude` o `--agent codex` in base all'agente corrente; `--agent auto` riconosce transcript espliciti e identificativi disponibili. Codex usa `CODEX_HOME/sessions` (default `~/.codex/sessions`) e i metadati `session_meta.cwd` / `session_meta.id`; `CODEX_THREAD_ID` identifica la sessione quando presente. Se la selezione e ambigua, usa `--session <id>` o `--transcript <path>` senza indovinare. Non usare sessioni di altri progetti come prova del lavoro corrente.

Se manca Node.js, un transcript accessibile o un formato riconosciuto, usa solo le evidenze della conversazione e dichiara i controlli non verificati. Record malformati, strumenti non riconosciuti e dati obsoleti producono evidenza parziale o non verificata, mai una sessione certificata pulita.

## Selezione del transcript

Selezione del transcript, in ordine: `--transcript <path>`, `--session <id>`, variabile d'ambiente `CLAUDE_CODE_SESSION_ID` (esatta, indipendente dal cwd), poi l'euristica "più recente per mtime" sullo slug del cwd (con match a slug canonico se la directory derivata non esiste, ref #69). La riga `selected by:` dell'header dice quale ha deciso.

Solo l'euristica può sbagliare sessione, e dipende dal cwd: va lanciata dalla **working directory primaria della sessione** (nel blocco environment a inizio sessione). In un monorepo Melos c'è una project dir per app (`<slug>-apps-<app>`), quindi dal root si legge un'altra directory. Se l'ultimo evento del transcript scelto è più vecchio di `RETRO_STALE_HOURS` (default 6) l'output stampa `WARNING`, più l'elenco dei candidati (`--list` stampa solo l'header e i candidati, senza evidenza); rilancia con `--session <id>`.

Se non trova un transcript (nessuna directory, sessione non tracciata) stampa una riga sola ed esce con successo; se trova un transcript **stantio o di un'altra sessione** (`WARNING`, età incoerente, conteggio eventi implausibile) l'output sembra valido ma non lo è. In entrambi i casi **non è prova di una sessione pulita** ("0 errori, 0 ripetizioni" su un transcript sbagliato non significa nulla): dichiara nel report che non hai potuto verificare, non presentare il silenzio come "nessun problema".
