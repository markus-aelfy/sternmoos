# Sternmoos Reisen

**[Im Browser spielen](https://markus-aelfy.github.io/sternmoos-reisen/)**

Ein Fork von [Sternmoos](https://github.com/markus-aelfy/sternmoos). Neu sind der Alltag der Mooslinge, Raumhäfen mit Fähren zwischen den Monden und ein Begleitmodus, in dem du jemandem durch den Tag folgst oder ihn selbst steuerst.

Ein gemütliches Bauspiel auf einem winzigen Mond. Du baust Häuser, Burgen, Mühlen, Märkte, Gewächshäuser und Rummel, ziehst Wege und formst Hügel, Seen und Flüsse. Der Mond kreist in einem kleinen Sonnensystem mit Stern, Ringplanet und Nachbarwelten.

Im Mittelpunkt stehen Kombinationen. Es gibt acht Haustypen mit eigenem Wesen: Gleiche wachsen in vier Stufen zu etwas Größerem zusammen (Backstube, Schmiede, Brauhaus …), zwei verschiedene ergeben etwas Drittes (28 Mischungen vom Teehaus bis zur Hexenstube), auch gestapelt. Burg, Mühle, Markt, Gewächshaus und Rummel gibt es in je einer Art. Sie übernehmen die Farben ihrer Nachbarn, und neben jedem Haustyp entsteht ein eigenes Handwerk. Form, Dach und Fassade würfeln sich beim Anbauen neu.

Auch sonst richtet sich alles nach der Umgebung: Dächer wachsen zusammen, Burgen bekommen Tore und Zugbrücken, Wege werden zu Gassen, Treppen oder Stegen. Wo gebaut wird, erwacht der Mond.

## Alltag, Reisen und Begleiten

Jeder Moosling hat eine Wohnung und eine Arbeit. Er schläft, frühstückt, geht zur Arbeit, spaziert danach herum und kehrt abends heim. Manche arbeiten auf einem anderen Mond und pendeln.

**Raumhafen:** Unter *Spezial* gibt es ein Terminal, an dem Fähren landen. Auch die einfachen Landeplätze größerer Siedlungen werden angeflogen. Auf Monden, auf denen du noch nichts gebaut hast, steht ein Vorposten. Gespeichert wird er erst, wenn du dort etwas baust.

**Begleiten:** Klick einen Moosling an oder öffne *Bewohner* hinter den drei Punkten (`M`). Die Kamera folgt ihm durch die Stadt, in seine Wohnung, zur Arbeit und in der Fähre bis auf den anderen Mond. Die Sonne richtet sich dabei nach seiner Uhr.

Unterwegs plaudern Mooslinge miteinander, ruhen sich auf Bänken aus und warten geduldig am Bahnsteig. Wer im Flug aus dem Fenster schaut, sieht mit etwas Glück einen Sternenwal. Und wer durch die Augen einer schlafenden Figur blickt, träumt vom Fliegen.

| Taste | Wirkung |
|---|---|
| `V` | über der Schulter oder durch die Augen |
| `Eingabe` | selbst steuern oder wieder loslassen |
| `WASD`, Pfeile | laufen, `Umschalt` rennt, Leertaste hüpft |
| `E` | Tür öffnen, etwas benutzen, grüßen, Fähre nehmen |
| `K` | Kino: die Kamera gleitet von selbst durch ruhige Einstellungen |
| `T` / `N` | Zeit schneller / nächster Moosling |
| Ziehen, Mausrad | umsehen, Abstand |
| `Esc` | zurück zum Mond |

Auf Touchgeräten erscheint beim Steuern ein kleiner Stick.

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

Jeder der vier Monde speichert seine Siedlung im Browser. Siedlungen aus dem Original werden beim ersten Start übernommen, das Original bleibt unverändert. Der Teilen-Knopf packt die ganze Siedlung in einen Link.

## Veröffentlichung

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
| `js/life.js` | Bewegung der Mooslinge, Mondbahn, Tiere, Wolken, Funken |
| `js/bewegung.js` | Federn für weiche Bewegung, Begegnungen, Bänke |
| `js/kleinleben.js` | Mondspatzen, Katzen, Falter, Glühwürmchen, Blätter und Flocken |
| `js/alltag.js` | Tagesablauf, Wegfindung, Fährverkehr, Buchhaltung über alle Monde |
| `js/begleiten.js` | Begleitkamera, Selbststeuern, Anzeige |
| `js/hafen.js` | Raumhafen, Fähre, Kabine, Handdinge |
| `js/raum.js` | Wohnungen und Arbeitsplätze von innen |
| `js/raumleben.js` | Was sich drinnen bewegt: Feuer, Uhren, Räder, Fische, Werkzeug am Werkstück |
| `js/audio.js` | Live erzeugte Musik und Klänge |
| `js/main.js` | Spielablauf, Kamera, Eingabe, Oberfläche |

Alle Modelle, Texturen, Klänge und Symbole entstehen aus dem Code dieses Projekts.
