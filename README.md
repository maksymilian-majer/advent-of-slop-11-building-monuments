# Kurierom tatrzańskim

[Zobacz pomnik na Giewoncie](https://maksymilian-majer.github.io/advent-of-slop-11-building-monuments/) · [Advent of AI Slop](https://advent-of-slop.quesma.com/), dzień 11 „Building monuments”

Dwie drewniane narty i biało-czerwona flaga upamiętniają kurierów, którzy podczas II wojny światowej przenosili przez Tatry wiadomości i przeprowadzali ludzi. Giewont jest tu punktem orientacyjnym. Jedna z tras opisanych przez Muzeum Tatrzańskie prowadziła przez Przełęcz Kondracką i Kopę Kondracką ku Dolinie Cichej.

Wybierz **Wypiętrz Tatry**, żeby zobaczyć, jak z płaskiego terenu wyłania się masyw. Przeciągnij widok, by obejrzeć go z innej strony. Przycisk **Dźwięk** włącza wiatr i niski pomruk towarzyszący wypiętrzeniu.

Jeśli głównym językiem przeglądarki jest polski, strona otwiera się po polsku. W pozostałych przypadkach wyświetla się po angielsku. Flagi w nagłówku pozwalają zmienić język w trakcie animacji. Przeglądarka zapamiętuje wybór, jeśli zezwala na zapis lokalny.

## Źródła

- Muzeum Tatrzańskie, [szlaki i działalność kurierów](https://muzeumtatrzanskie.pl/kurierzy-tatrzanscy-placowki-zwz-ak-zagroda-na-odcinku-tatrzanskim-1939-1945/) oraz [wspomnienie Józefa Krzeptowskiego „Ujka”](https://muzeumtatrzanskie.pl/pamieci-krola-kurierow-tatrzanskich-jozefowi-krzeptowskiemu-ujkowi-w-50-rocznice-smierci/).
- GUGiK, [Numeryczny Model Terenu](https://www.geoportal.gov.pl/pl/dane/numeryczny-model-terenu-nmt/) z [usługi WCS GRID1](https://mapy.geoportal.gov.pl/wss/service/PZGIK/NMT/GRID1/WCS/DigitalTerrainModelFormatTIFF?SERVICE=WCS&REQUEST=GetCapabilities). Wycinek współczesnego terenu o wymiarach 6,36 × 4,64 km próbkowano co 5 m, a w pobliżu szczytu co 1 m. Siatkę uproszczono, a krzyż powiększono dla czytelności.
- Kroje [Cormorant Garamond](https://fontsource.org/fonts/cormorant-garamond) i [DM Sans](https://fontsource.org/fonts/dm-sans) z Fontsource. [Pliki fontów](./src/fonts/) i [licencje SIL OFL](./public/fonts/) są w repozytorium.

## Jak powstał pomnik

Scena korzysta z [Three.js](https://threejs.org/) i [szablonu Quesmy](https://github.com/QuesmaOrg/advent-of-slop-template). Wypiętrzenie i inskrypcja to interpretacja artystyczna. Modele nart, wiązań i flagi, faktury skał, śnieg, mgła oraz dźwięk powstały proceduralnie.

Implementację przygotował Codex z modelem GPT‑6.3 Astra i trzema subagentami tego samego modelu. GPT‑6.3 Astra przeprowadził też dodatkową kontrolę jakości. Sol wspierał wstępne poszukiwania źródeł i pozyskanie danych.

Liczniki Codex dla implementacji przed wdrożeniem (12 grudnia 2026, 08:18:25 CET) wskazały 235 769 tokenów wejściowych bez pamięci podręcznej, 17 822 208 wejściowych z pamięci podręcznej i 64 005 wyjściowych. Zestawienie pomija osobną sesję kontroli jakości.

## Uruchomienie lokalne

```sh
pnpm install
pnpm dev
pnpm build
```
