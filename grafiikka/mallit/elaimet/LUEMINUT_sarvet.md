# Sarvipalat (sarvet.glb)

Generaattori on `generoi_sarvet.py`. Se kirjoittaa samaan kansioon tiedostot `sarvet.glb` ja `sarvet_esikatselu.png`.
Glb tehdään samalla numpy-tavalla kuin muut eläimet:
* metrit, +Y ylös, eteenpäin +Z
* värit `COLOR_0`-attribuutissa, tasasävytys, yksi materiaali

Värit ovat samat kuin aiemmissa sarvissa: hirvellä `#C2B497` ja kauriilla `#B49E7A`.

## Kiinnityskohdat eläimissä
`hirvi.glb` ja `kauris.glb` (pukki) ovat nyt ilman sarvia. Pään päällä on kaksi tyhjää nodea, `sarvi_v` ja `sarvi_o`. Ne ovat `paa`-noden lapsia ja seuraavat siksi pään liikettä.
Ne ovat solmulistan lopussa, joten muiden nodejen nimet ja järjestys ovat ennallaan. `kauris_naaras.glb` on muuttumaton.

| Malli | node | translation `paa`:sta | maailmakoordinaatti (lepoasento) |
|---|---|---|---|
| hirvi | sarvi_v / sarvi_o | (±0.100, −0.005, 0.080) | (±0.100, 1.735, 1.100) |
| kauris | sarvi_v / sarvi_o | (±0.032, 0.095, 0.020) | (±0.032, 0.975, 0.400) |

Nodeilla ei ole rotaatiota eikä skaalaa. Kirjain `v` tarkoittaa eläimen vasenta puolta, joka on +X.

## Palat
Jokainen pala on oma nodensa juurinoden `sarvet` alla, ja kaikkien translation on 0. Kloonaa pala nimellä.
**Palan origo on sen tyvessä**, ja mittakaava on luonnollinen (metreinä). Pala kiinnitetään sellaisenaan `sarvi_v`-nodeen: `position = 0`, ei skaalausta.

| Pala | Mitat x / y / z (m) | Kuvaus |
|---|---|---|
| hirvi_lapio_1 | −0.05…0.62 / −0.03…0.27 / −0.24…0.16 | Leveä, pyöreä lapio. Ulottuma noin 0.62 m, joten kärkiväli on noin 1.44 m. |
| hirvi_lapio_2 | −0.05…0.71 / −0.03…0.27 / −0.23…0.05 | Pitkä lapio, jonka reuna on sormimaisesti lovettu |
| hirvi_lapio_3 | −0.05…0.57 / −0.03…0.27 / −0.29…0.26 | Kaksoislapio: takalapio ja etulapio (kulmahaara) |
| hirvi_lapio_4 | −0.05…0.41 / −0.03…0.23 / −0.11…0.08 | Nuoren sonnin kapea lapio |
| hirvi_piikki_1 / 2 / 3 | pituus 0.10 / 0.15 / 0.20, tyven säde 0.020 / 0.024 / 0.028 | Kartiopiikki |
| kauris_runko_1 | korkeus 0.16 | Lyhyt ja suora |
| kauris_runko_2 | korkeus 0.21 | Lyyramaisesti kaartuva |
| kauris_runko_3 | korkeus 0.25 | Kaartuva, tyvessä helmeily |
| kauris_piikki_1 / 2 | pituus 0.045 / 0.070 | Lyhyt kartiopiikki |

* **Kasvusuunta:**
  * Rungot ja lapiot nousevat tyvestä +Y-suuntaan. Hirven lapio kasvaa lisäksi ulospäin +X-suuntaan noin 25° nousukulmassa.
  * Piikit kasvavat suoraan +Y-akselia pitkin, ja kärki on kohdassa (0, L, 0). Tyvi upotettu hieman (y = −0.004…−0.01), jotta sauma ei näy.
* **Peilaus:** palat on mallinnettu **vasemmalle puolelle (+X ulospäin)**.
  * Oikealle puolelle (`sarvi_o`) tulee sama pala, jolle asetetaan `scale.x = -1`.
  * Piikit liitetään palan lapsiksi ennen peilausta, jolloin peilaus koskee koko kokoonpanoa. Käytä samaa siementä molemmille puolille.
  * three.js kääntää negatiivisen skaalan kolmioiden kiertosuunnan automaattisesti, joten DoubleSide ei ole tarpeen.

## Piikkien kiinnityskohdat
Jokaisen lapio- ja runkonoden `extras.piikkikohdat` (three.js: `obj.userData.piikkikohdat`) on lista suositelluista kiinnityskohdista palan omissa koordinaateissa:
```
{"p": [x, y, z], "euler_xyz": [rx, 0, rz]}   // radiaanit; piikki.position.set(...p); piikki.rotation.set(rx, 0, rz)  (Euler 'XYZ')
```
Rotaatio kääntää piikin +Y-akselin suositeltuun kasvusuuntaan: lapiolla ylös ja ulospäin reunalta, kauriilla eteen tai taakse ja ylös.
Koodi voi jättää osan kohdista käyttämättä ja vaihdella rotaatiota hieman, esimerkiksi ±0.15 rad.

* **Hirven lapio:**
  * Kohdat ovat lapion ulkoreunalla takareunalta etureunalle: lapio_1:ssä 6, lapio_2:ssa 5 (lovien välissä), lapio_3:ssa 5 + 3 (takalapio ja etulapio) ja lapio_4:ssä 5.
  * Korkeusalue on palan koordinaateissa y ≈ 0.11…0.27 ja ulottuma x ≈ 0.20…0.65.
  * Sopiva määrä on 3–6 piikkiä. Lyhyet piikit (1–2) sopivat lapion takaosaan ja pitkät (2–3) ulkokärkeen.
* **Kauriin runko:**
  * Etupiikki on noin 45–55 %:n korkeudella (y ≈ 0.09–0.11) ja osoittaa eteen ja ylös.
  * Takapiikki on noin 75–80 %:n korkeudella (y ≈ 0.16–0.19) ja osoittaa taakse ja ylös. runko_1:ssä on vain etupiikin kohta.
  * Rungon kärki toimii kolmantena "piikkinä". Kuusipiikkinen pukki saadaan rungolla, jossa on etu- ja takapiikki.
* Piikit sopivat myös muualle rungon tai lapion pinnalle, kunhan tyvi on pinnan sisällä. Rotaatiossa positiivinen rx kallistaa kärkeä eteen (+Z) ja negatiivinen rz ulos (+X).

Esimerkkikokoonpanot ovat tiedostossa `sarvet_esikatselu.png`. Kuvassa ylärivillä ovat palat, keskellä hirvet ja kauriit sarvineen ja alarivillä päät edestä. Kokoonpanologiikka (`kokoa()` tiedostossa `generoi_sarvet.py`) vastaa sitä, mitä peli tekisi.
