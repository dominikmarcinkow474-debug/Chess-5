# Chess Best Move

Eine responsive Schach-Web-App mit zwei Modi:

- **Human Training**: selbst spielen, ohne Engine-Zugvorschläge.
- **Stockfish Analysis**: Stockfish analysiert die Stellung und zeigt den besten Zug transparent an.

Das Projekt verwendet Unicode-Schachfiguren, damit keine externen Figurenbilder benötigt werden.

## Lokal starten

Voraussetzungen: Python 3.12 und Stockfish.

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Öffne anschließend http://127.0.0.1:8000

Wenn Stockfish nicht automatisch gefunden wird, setze `STOCKFISH_EXECUTABLE` auf den Pfad zur Engine.

## Render

Das Repository auf GitHub hochladen, in Render **New → Blueprint** wählen und das Repository verbinden. Render liest `render.yaml` und baut den Docker-Service.

## Hinweise

- Die Werbeeinblendung ist nur ein lokaler Test-Platzhalter, keine bezahlte Werbung.
- Human Training ist ein Trainingsmodus ohne Engine-Zugvorschläge. Er tarnt keine Engine-Züge und bietet keine Umgehung von Anti-Cheat-Systemen.
- Für die Stockfish-Analyse muss der Render-Service laufen.
- Ein kostenloser Render-Service kann nach Inaktivität einschlafen.
