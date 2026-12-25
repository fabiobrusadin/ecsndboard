# EC Soundboard

Web app (PWA) con Vite e TypeScript: un solo bottone, un suono a caso. Ogni suono uscito si sblocca e resta nell'elenco della seconda pagina.

    npm install
    npm run dev       # sviluppo
    npm run build     # produce dist/, da pubblicare su un hosting HTTPS
    npm run preview   # prova la build, offline compreso

## Aggiungere un suono

1. Copia il file (mp3, m4a o wav, massimo 30 secondi) in `suoni/`.
2. Aggiungi una voce in `suoni.yaml`:

       - { file: risata.mp3, nome: Risata, rarita: 4 }

Con `npm run dev` attivo la pagina si aggiorna da sola. Se in `suoni.yaml` c'è un errore, la build si ferma ed elenca che cosa correggere.

- **Primo suono:** `primo` indica il file che parte alla prima pressione dopo ogni apertura dell'app. Poi si va a caso.
- **Probabilità:** la `rarita` va da 1 (comune) a 5 (rarissimo). Ogni livello ha un `peso`, che vale per ciascun suono di quel livello. Un suono può averne uno proprio. Lo stesso suono non esce due volte di fila.
- **Altre proprietà:** `volume` (da 0 a 2) e `attivo: false` per togliere un suono senza cancellarlo.
- **Prontezza:** i prossimi due suoni sono estratti e preparati in anticipo, gli altri si scaricano in sottofondo. Finché non c'è un suono pronto il bottone è disattivato e mostra il caricamento. Il silenzio in testa ai file viene saltato. Per il primo avvio con rete lenta conviene tenere leggeri i file: mp3 a 128 kbps, circa 0,5 MB per 30 secondi.
- **Sorpresa:** nella build i file audio hanno nomi anonimi. I nomi dei suoni restano però leggibili nel codice della pagina.
- **Sblocchi:** sono salvati sul telefono di ciascuno e legati al nome del file in `suoni/`.
