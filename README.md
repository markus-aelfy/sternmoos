# Sternmoos

Ein gemütliches Bauspiel auf einem winzigen Mond. Du baust Häuser, Burgen, Mühlen, Märkte, Gewächshäuser und Rummel, ziehst Wege und formst Hügel, Seen und Flüsse. Der Mond kreist in einem kleinen Sonnensystem mit Stern, Ringplanet und Nachbarwelten.

Im Mittelpunkt stehen Kombinationen. Es gibt acht Haustypen mit eigenem Wesen: Gleiche wachsen in vier Stufen zu etwas Größerem zusammen (Backstube, Schmiede, Brauhaus …), zwei verschiedene ergeben etwas Drittes (28 Mischungen vom Teehaus bis zur Hexenstube), auch gestapelt. Burg, Mühle, Markt, Gewächshaus und Rummel gibt es in je einer Art. Sie übernehmen die Farben ihrer Nachbarn, und neben jedem Haustyp entsteht ein eigenes Handwerk. Form, Dach und Fassade würfeln sich beim Anbauen neu.

Auch sonst richtet sich alles nach der Umgebung: Dächer wachsen zusammen, Burgen bekommen Tore und Zugbrücken, Wege werden zu Gassen, Treppen oder Stegen. Wo gebaut wird, erwacht der Mond.

## Starten

`index.html` im Browser öffnen. Es gibt keinen Build-Schritt und keine Abhängigkeiten. Voraussetzung ist WebGL 2.

## Steuerung

Die Regel ist überall gleich: Greifen bewegt den Mond, mit zwei Fingern (oder rechts) schaust du dich um.

| Aktion | Trackpad | Maus | Touch |
|---|---|---|---|
| Bauen | Klick | Klick | Tippen |
| Abbauen | Zwei-Finger-Klick | Rechtsklick | Lange tippen |
| Mond bewegen | Klicken und ziehen | Links ziehen | Ein Finger |
| Blickwinkel ändern, drehen | Zwei Finger wischen | Rechts ziehen | Zwei Finger schieben |
| Zoomen | Zwei Finger spreizen | Mausrad | Zwei Finger spreizen |

Bei *Wege* und *Land* malt Ziehen, am Bildrand rollt der Mond dabei mit. Wer auf einer Stelle beginnt, die das Gewählte schon hat, nimmt es wieder weg. Taste `R` und ein Klick (Würfeln) gibt einem Gebäude oder Weg eine andere Laune. Hinter den drei Punkten öffnet der Augen-Knopf Regler für Blickwinkel und Blickhöhe. Dort lässt sich auch festlegen, ob Scrollen zoomt oder den Blick ändert, falls ein Gerät falsch erkannt wird.

Tastatur, alles optional: Pfeiltasten oder `WASD` bewegen, `Umschalt` mit `↑` `↓` neigt, `Q` `E` dreht, `+` `-` zoomt. `B` Haus, `P` Wege, `L` Land, `G` Spezialgebäude, `R` Würfeln, `X` Abriss, `1` bis `8` Haustyp, `Z` `Y` Rückgängig und Wiederholen, `C` Blick-Regler, `0` Blick zurücksetzen, `T` Tageszeit, `F` Foto.

Jeder der vier Monde speichert seine Siedlung im Browser. Der Teilen-Knopf packt die ganze Siedlung in einen Link.

## Veröffentlichung

Online spielen: https://markus-aelfy.github.io/sternmoos/

Jeder Push auf `main` wird automatisch geprüft und danach über GitHub Pages veröffentlicht (`.github/workflows/deploy.yml`). Schlägt die Prüfung fehl, bleibt die bisherige Fassung online. Pull Requests werden nur geprüft.

## Aufbau

| Datei | Inhalt |
|---|---|
| `js/math.js` | Vektoren, Matrizen, Zufall, Rauschen |
| `js/planet.js` | Wabenraster auf der Kugel, Gelände, Seen, die vier Monde |
| `js/props.js` | Netz-Baukasten und alle kleinen Modelle |
| `js/colony.js` | Bauregeln und Häuser |
| `js/buildings.js` | Burg, Mühle, Markt, Gewächshaus, Rummel und Hausdetails |
| `js/nature.js` | Wege, Bewuchs, Speicherformat, Entdeckungen und ihre Modelle |
| `js/kombi.js` | Haustypen, Wuchs, Mischungen und Nachbarschaft |
| `js/renderer.js` | WebGL-2-Renderer und Shader |
| `js/life.js` | Mooslinge, Mondbahn, Tiere, Frachter, Wolken, Funken |
| `js/audio.js` | Live erzeugte Musik und Klänge |
| `js/main.js` | Spielablauf, Kamera, Eingabe, Oberfläche |

Alle Modelle, Texturen, Klänge und Symbole entstehen aus dem Code dieses Projekts.
