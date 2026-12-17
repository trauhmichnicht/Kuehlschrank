# Kühlschrank – Vorrat & Einkaufsliste

Eine offlinefähige Web-App fürs iPhone. Du scannst den Barcode eines Produkts. Die App merkt sich, wie lange es haltbar ist, wie viel noch da ist und wo es liegt. Außerdem enthält sie eine Einkaufsliste, die nach dem Weg durch eine Lidl- oder Aldi-Filiale sortiert ist. Die App braucht keinen Build-Schritt, keine Pakete und keinen Server.

## Funktionen

- **Barcode scannen:** Tippe auf den runden Knopf unten. Die App holt Name, Marke und Kategorie aus der freien Datenbank [Open Food Facts](https://de.openfoodfacts.org).
- **MHD scannen:** Nach dem Barcode bleibt die Kamera an. Der Rahmen wird zu einem gelben Streifen, in den du das aufgedruckte MHD hältst. Die App liest das Datum per Texterkennung ([Tesseract.js](https://tesseract.projectnaptha.com)) und übernimmt es, sobald sie es zweimal gleich erkannt hat. Sie versteht z. B. „20.12.26“, „20.12.2026“, „12.2027“ (Monatsende), „12/20/26“ (amerikanisch) und „DEC 20 2026“. Mit „Überspringen“ gehst du ohne Datum weiter. Im Formular kannst du das MHD jederzeit über „📷 Scannen“ neu lesen lassen. Die Texterkennung wird beim ersten Mal aus dem Internet geladen (einige MB).
- **MHD direkt aus dem Code:** Der normale Strichcode enthält nur die Produktnummer. Manche Produkte, z. B. Fleisch oder Käse, tragen aber einen GS1-Code mit Datum (DataMatrix, QR-Code, GS1-128 oder DataBar). Dann übernimmt die App das MHD direkt, und der zweite Schritt entfällt.
- **Ohne Scan:** Das MHD lässt sich auch per Datumsfeld oder Schnellknopf wie „+1 Woche“ eingeben. Beim nächsten Einräumen desselben Produkts schlägt die App die Haltbarkeit vom letzten Mal vor.
- **Ohne Barcode:** Für lose Ware wie Äpfel tippst du oben auf das „+“ oder im Scanner auf „Ohne Barcode“. Kennt die Datenbank ein Produkt nicht, gibst du den Namen einmal ein. Danach erkennt die App den Barcode auch ohne Internet.
- **Gleiche Produkte zusammengefasst:** Hast du zwei Joghurts, steht dort „Joghurt 2x · MHD: 20.12.26“ mit dem nächsten Ablaufdatum. Antippen klappt die Zeile auf und zeigt jede Packung mit eigenem MHD.
- **Füllstand als Kreisdiagramm:** Tippe auf das Kreisdiagramm, zum Beispiel nach dem Kochen, und stelle mit dem Schieberegler ein, wie viel noch da ist. Grün heißt viel, Orange halb und Rot fast leer. Bei 0 % oder „Aufgebraucht“ verschwindet die Packung. Bei der letzten Packung bietet die App an, das Produkt auf die Einkaufsliste zu setzen.
- **Ampel fürs MHD:** Rot heißt abgelaufen, Orange läuft in höchstens 2 Tagen ab. Oben steht eine Zusammenfassung.
- **Lagerorte:** Kühlschrank, Gefrierfach und Vorratsschrank, jeweils mit eigenem Filter.
- **Einkaufsliste:** Einträge mit optionaler Menge und Einheit, z. B. „500 g“ oder „6 Stk“. Sie werden automatisch nach Kategorie in Supermarkt-Reihenfolge sortiert. Liegt ein Produkt noch zu Hause, zeigt die Liste daneben ein kleines Kreisdiagramm mit dem Füllstand. Fast leere Produkte erscheinen oben unter „Wird knapp“. Räumst du ein Produkt ein, das auf der Liste steht, wird es dort automatisch abgehakt.
- **Emojis:** Die App errät aus dem Namen ein passendes Emoji. Du kannst es antippen und ändern.

## Auf GitHub Pages veröffentlichen

GitHub Pages ist für **öffentliche** Repositorys kostenlos. Für private Repositorys brauchst du ein kostenpflichtiges GitHub-Konto. „Öffentlich“ betrifft nur den Programmcode. Deine Vorräte und Listen liegen nur auf deinem iPhone und landen nie auf GitHub.

1. Auf [github.com](https://github.com) anmelden und oben rechts **+ › New repository** wählen. Einen Namen vergeben, z. B. `kuehlschrank`, **Public** auswählen und **Create repository** klicken.
2. Auf der Seite des neuen Repositorys **uploading an existing file** anklicken. Alle Dateien aus `App2` in das Fenster ziehen oder über „choose your files“ auswählen. Die App hat keine Unterordner, alle Dateien liegen nebeneinander. Dann **Commit changes** klicken.
3. Im Repository **Settings › Pages** öffnen. Unter **Branch** `main` und `/ (root)` wählen und **Save** klicken.
4. Nach ein bis zwei Minuten steht oben die Adresse, z. B. `https://DEINNAME.github.io/kuehlschrank/`.

## Auf dem iPhone installieren

1. Die Adresse in **Safari** öffnen.
2. **Teilen** antippen und **Zum Home-Bildschirm** wählen.
3. Die App über das neue Symbol starten. Beim ersten Scannen fragt das iPhone nach der Kamera: **Erlauben** antippen.

Hinweise:

- Die Kamera funktioniert nur über `https://`. GitHub Pages liefert das automatisch.
- iOS fragt bei Web-Apps vom Home-Bildschirm manchmal erneut nach der Kamera-Erlaubnis. Das ist eine Eigenheit von iOS, kein Fehler der App.
- Die Produktsuche braucht Internet. Scannen, Einräumen und die Liste funktionieren auch offline. Bereits bekannte Produkte werden dann sofort erkannt.

## Wenn der Scanner nicht lädt

Die App probiert nacheinander mehrere Wege, Barcodes zu lesen. Erst die Scanner-Dateien der App, dann dieselben Bibliotheken aus dem Internet, zuletzt eine langsamere Ersatz-Bibliothek, die auch ohne WebAssembly läuft (z. B. im Blockierungsmodus von iOS). Klappt keiner davon, zeigt der Scanner kleingedruckt die Gründe an.

- **„… konnte nicht geladen werden“:** Auf der Startseite des Repositorys prüfen, ob `barcode-detector.js`, `zxing_reader.wasm` und `zxing-library.min.js` direkt neben `index.html` liegen, nicht in einem Unterordner. Fehlende Dateien hochladen.
- **Alle Wege schlagen fehl:** Die App ganz schließen (vom unteren Rand nach oben wischen und wegschieben) und mit Internet neu öffnen.

## Deine Daten

Alles wird lokal im Speicher der App auf dem iPhone abgelegt. Es gibt kein Konto und keine Synchronisierung zwischen Geräten. Unter **Einstellungen (Zahnrad) › Datensicherung** kannst du alles als Datei sichern, z. B. in iCloud Drive, und später wieder laden. Das empfiehlt sich vor einem Gerätewechsel oder wenn du die App vom Home-Bildschirm löschst, denn dabei gehen die Daten verloren.

## Anpassen

- **Reihenfolge der Gänge:** In der App unter Einstellungen mit den Pfeilen, passend zu deiner Filiale.
- **Kategorien, Emojis, Stichwörter:** In `data.js`. Dort steht auch, wie die Stichwort-Regeln funktionieren.
- **Nach jeder Änderung an den Dateien** die Versionsnummer `CACHE_NAME` in `sw.js` erhöhen. Sonst lädt die installierte App weiter die alte Version. Wenn du `app.js`, `data.js` oder `styles.css` änderst, zähle außerdem das `?v=1` in `index.html` und `sw.js` hoch.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `index.html` | Grundgerüst der Seite |
| `styles.css` | Aussehen, inklusive Dunkelmodus |
| `data.js` | Kategorien in Supermarkt-Reihenfolge, Emoji-Regeln, MHD-Schnellknöpfe |
| `app.js` | Programmlogik: Vorrat, Einkaufsliste, Scanner, Speichern |
| `sw.js` | Service Worker, damit die App offline startet |
| `site.webmanifest`, `icon.svg`, `apple-touch-icon.png`, `icon-512.png` | App-Name und Symbole für den Home-Bildschirm |
| `barcode-detector.js`, `zxing_reader.wasm` | Barcode-Erkennung: [barcode-detector](https://github.com/Sec-ant/barcode-detector) 3.2.6 und [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) 3.1.9 (MIT-Lizenz) |
| `zxing-library.min.js` | Ersatz-Erkennung ohne WebAssembly: [@zxing/library](https://github.com/zxing-js/library) 0.23.0 (Apache-2.0-Lizenz) |
| `*-LICENSE.txt` | Lizenztexte der drei Bibliotheken |

Die Texterkennung fürs MHD ([Tesseract.js](https://github.com/naptha/tesseract.js) 7.0.0, Apache-2.0-Lizenz) liegt nicht in der App. Sie wird beim ersten MHD-Scan von jsDelivr geladen und danach vom iPhone zwischengespeichert.

Produktdaten: © Open Food Facts contributors, Lizenz [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).
