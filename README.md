# Villanyszámla

Egyszerű, nagy betűs segéd Antalnak: mikor érdemes mosni, mennyit eszik egy gép, és hol tart az éves áramkeret.

Nincs bejelentkezés. Az adatok a böngészőben maradnak. A Beállításokban egy fájlba menthetők, és a másik gépen beolvashatók. Telefonra kitehető, és internet nélkül is nyílik, ha egyszer már megnyitottad.

## Megnyitás

A mappában, ahol ez a fájl van:

```bash
python3 -m http.server 8080
```

Utána a böngészőben: [http://127.0.0.1:8080](http://127.0.0.1:8080)

Ne fájlként nyisd meg (a `file://` cím nem tudja a telepíthető, kapcsolat nélküli működést).

## Mi van benne

- **Mikor** – 24 órás sáv mosáshoz, mosogatáshoz, sütéshez, autóhoz, e-bike-hoz és telefonhoz. A1 tarifán őszintén megmondja, hogy az ár egész nap ugyanannyi.
- **Gépek** – szokásos háztartási gépek, nagy plusz és mínusz gombokkal. Kilowattóra és forint napra, hónapra, évre.
- **Óra** – villanyóra-állás nagy számbillentyűzettel, havi fogyasztás, ábra, összehasonlítás, és a 2 523 kWh-s keret.
- **Tippek** – rövid, gyakorlati tanácsok.
- **Beállítások** – tarifa, hálózati terület, napelem, átírható árak, mentés és beolvasás.

Az árak kiindulása a 2026. november 28-án ellenőrzött MVM Next lakossági lista. A saját számla felülírhatja.

A betű Atkinson Hyperlegible (SIL Open Font License, `fonts/OFL.txt`).
