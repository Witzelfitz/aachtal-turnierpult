# Aachtal Turnierpult

Retimed- und Mario-Kart-Runden mit allen vier Teams gleichzeitig, plus Zeitplan und Regie für den 3. Dezember 2026. Der Regie-Tab folgt dem bereitgestellten PDF (13:30–16:30, sechs Runden, Stationen und Schlussfragen).

## Start

Node.js 24 oder neuer: `npm ci`, dann `npm start`. Standardport 3000; `PORT` überschreibt ihn.

SQLite liegt in `data/aachtal.sqlite`; `DATA_DIR` überschreibt den Datenordner. Im Deployment muss dieser Ordner persistent eingebunden sein. Nie mehrere Instanzen auf unterschiedliche lokale Datenbanken verteilen.

`npm test` prüft beide Spielarten, Teamnamen, Bearbeiten, Serverneustart sowie den Schutz gegen ungültige und veraltete Schreibvorgänge.

## Bedienung

In beiden Spielen alle vier Teams in Platzierungsreihenfolge antippen. Platz 1 erhält 5 Punkte, Platz 2 erhält 3, Platz 3 erhält 2 und Platz 4 erhält 1 Punkt. Die Rangliste addiert die Gesamtpunkte. Jede Runde muss alle vier Teams genau einmal enthalten.

Teamnamen und Ergebnisse werden gemeinsam auf dem Server gespeichert. Nach einem Gerätewechsel neu laden. Ältere Browserstände werden beim Speichern abgewiesen; neu laden, bevor weiter eingetragen wird. Bei Serverfehlern erscheint eine Meldung, nicht eine falsche Speicherbestätigung.

«Offline-Kopie laden» exportiert ein einzelnes HTML-Dokument mit dem aktuellen Stand. Änderungen in dieser Datei bleiben lokal und werden nicht automatisch mit dem Server zusammengeführt.

Die Anwendung hat wie die gelieferte Vorlage keinen Login. Wer die URL kennt, kann Ergebnisse ändern. Keine persönlichen Daten eintragen.

## Hosting

GitHub: https://github.com/Witzelfitz/aachtal-turnierpult
Domain: https://liga.mmacodeclub.ch
Coolify: Dockerfile (Node 24), Port 3000, Healthcheck `/health`, persistentes Volume `/app/data`. Auto-Deploy ist nicht eingerichtet.
