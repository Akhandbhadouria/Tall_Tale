"""THE REAL REASON 10 PEOPLE ABANDONED THE MARY CELESTE (1872).
Combined 16:9 widescreen cinematic documentary (~6m 24s, 45 lines across 6 chapters).
Built around an Atlantic GeoMap in the center, flanked by authentic 1872 Wikimedia prints,
bespoke 16:9 forensic illustrations, and code-drawn admiralty / literary recreations.
"""
from engine import (
    HILITE, MUSTARD, RUST, TEAL, WHITE,
    BigText, Card, Counter, Film, GeoMap, PaperDoc, PenMark, Print,
    RegionFill, Route, Stamp, StringLine, XMarker,
)

K = 24000
LBL = dict(size=2.6, label_size=125)


def build_film(doc):
    L, E, W = doc.L, doc.E, doc.W
    res = doc.res()
    film = Film(doc.duration, fps=24, look="wall")
    cam, foc, cue = film.cam, film.focus, film.cue

    # Central Atlantic map (places computed at K=24000: NY=-13385,-1554; Azores=2977,13; Found=5603,-557; Gib=9584,360; Genoa=14361,-3104)
    atl = film.add(GeoMap(doc.map("atlantic"), K, look="explainer"))
    ny = atl.place("New York")
    az = atl.place("Santa Maria, Azores")
    found = atl.place("Found Adrift")
    gib = atl.place("Gibraltar")
    genoa = atl.place("Genoa")

    # ============================================================ T01 COLD OPEN (1-4)
    BX, BY = 2000, -9600
    film.add(BigText("DECEMBER 4, 1872", BX, BY - 1800, 420, L(1) - 0.1, t_out=L(5), type_on=0.5, bar=HILITE, bar_h=0.92, rgb=(30, 26, 22), shadow=False))
    ill01 = film.add(Print("ill01_empty_deck", BX - 1800, BY + 400, 3200, rot=-1.2, t_in=L(1) + 0.1,
                           label="ILLUSTRATION: MARY CELESTE ADRIFT", label_t=W(1, "abandon")))
    film.add(XMarker(*found, "400 MI EAST OF AZORES", t_in=W(2, "four"), side="right", **LBL))
    film.add(StringLine(found, (BX - 400, BY + 1800), t_in=L(2) + 0.2, dur=0.7, width=18, persist=True))
    engr = film.add(Print("p02_ship_engraving", BX + 1900, BY + 350, 2400, rot=1.6, t_in=L(3) + 0.1,
                          label="19TH-CENTURY ENGRAVING", label_t=W(3, "Mary")))
    film.add(Stamp("ZERO SOULS ABOARD", BX + 1900, BY + 1500, size=240, rot=-8, t_in=W(4, "silence") - 0.1))

    cam(0.0, BX - 1800, BY + 350, 0.85, -0.5)
    cam(W(1, "nothing"), BX - 1600, BY + 100, 0.65, 0.0)
    cam(L(2) + 0.6, 4400, -450, 0.36, 0.0)
    cam(L(3) + 0.4, BX + 1850, BY + 350, 0.92, 0.6)
    cam(L(4) + 0.5, BX + 1850, BY + 750, 0.78, -0.4)
    cam(E(4) + 0.3, BX + 200, BY + 350, 0.46, 0.0)
    foc(0.0, BX - 1800, BY + 350, 2600, 0.45)
    foc(L(2) + 0.5, 4400, -450, 5200, 0.3)
    foc(L(3) + 0.3, BX + 1850, BY + 350, 2400, 0.55)
    foc(L(4) + 0.4, BX + 1850, BY + 750, 2400, 0.55)

    # ============================================================ T02 VOYAGE & MISSING (5-12)
    NYX, NYY = -12500, -9600
    film.add(XMarker(*ny, "NEW YORK HARBOR", t_in=W(5, "New"), side="right", **LBL))
    film.add(Route(ny, az, t_in=W(5, "bound"), dur=1.4, width=22, bend=-0.08))
    film.add(XMarker(*genoa, "DEST: GENOA", t_in=W(5, "Genoa"), side="left", **LBL))
    film.add(RegionFill(atl, ["United States of America"], MUSTARD, W(5, "New") - 0.1))
    briggs_p = film.add(Print("p03_captain_briggs", NYX - 2400, NYY + 200, 1750, rot=-2.0, t_in=W(6, "Benjamin") - 0.1,
                              label="CAPT. BENJAMIN BRIGGS", label_t=W(6, "Briggs")))
    film.add(StringLine(ny, (NYX - 2400, NYY + 1250), t_in=L(6) + 0.1, dur=0.7, width=16, persist=True))
    c_bar = film.add(Counter(NYX - 200, NYY - 600, 620, 1701, W(7, "one") - 0.1, dur=1.1, caption="ALCOHOL BARRELS"))
    sarah_p = film.add(Print("p04_sarah_briggs", NYX - 200, NYY + 1450, 1150, rot=1.8, t_in=W(8, "Sarah") - 0.1,
                             label="SARAH BRIGGS", label_t=W(8, "Sarah") + 0.1))
    sophia_p = film.add(Print("p05_sophia_briggs", NYX + 1250, NYY + 1450, 1150, rot=-2.1, t_in=W(8, "Sophia") - 0.1,
                              label="SOPHIA (AGE 2)", label_t=W(8, "Sophia") + 0.1))
    prov_card = film.add(Card(NYX + 2900, NYY - 500, 2350, 1450, t_in=L(9) + 0.1, title="INTACT SUPPLIES",
                              lines=["1,701 Alcohol Barrels Intact", "Winter Coats in Chests", "6 Months Food & Fresh Water"]))
    log_doc = film.add(PaperDoc(NYX + 2900, NYY + 1450, 2100, 1650, rot=1.2, t_in=L(10) + 0.1, rows=11, sentence_row=4, sentence_size=76,
                                header=(("RECREATION: SHIP'S LOG", 100, "serif"), ("LAST ENTRY: NOV 25, 1872", 64, "mono")),
                                sentence="Found calmly open on the cabin table—zero distress entries."))
    miss_card = film.add(Card(NYX + 5550, NYY + 350, 2250, 1450, t_in=L(11) + 0.1, title="3 ITEMS GONE",
                              lines=["1. Navigation Sextant", "2. Ship Chronometer", "3. Single Wooden Lifeboat"], accent=RUST))
    film.add(Stamp("THEY CHOSE TO LEAVE", NYX + 5550, NYY + 1450, size=210, rot=-7, t_in=W(12, "deliberately") - 0.1))

    cam(L(5) + 0.4, -4000, -1800, 0.22, 0.0)
    cam(W(6, "Benjamin") + 0.3, NYX - 2400, NYY + 200, 0.92, -0.5)
    cam(L(7) + 0.4, NYX - 200, NYY - 500, 0.88, 0.0)
    cam(L(8) + 0.4, NYX + 500, NYY + 1400, 0.85, 0.2)
    cam(L(9) + 0.4, NYX + 2900, NYY - 450, 0.9, -0.3)
    cam(L(10) + 0.4, NYX + 2900, NYY + 1450, 0.92, 0.3)
    cam(L(11) + 0.4, NYX + 5550, NYY + 450, 0.88, -0.2)
    cam(L(12) + 0.4, NYX + 5550, NYY + 1000, 0.72, 0.0)
    foc(L(5) + 0.3, -4000, -1800, 8000, 0.25)
    foc(L(6) + 0.3, NYX - 2400, NYY + 200, 1800, 0.55)
    foc(L(7) + 0.3, NYX - 200, NYY - 500, 1900, 0.55)
    foc(L(8) + 0.3, NYX + 500, NYY + 1400, 2200, 0.5)
    foc(L(9) + 0.3, NYX + 2900, NYY - 450, 2000, 0.55)
    foc(L(10) + 0.3, NYX + 2900, NYY + 1450, 2000, 0.55)
    foc(L(11) + 0.3, NYX + 5550, NYY + 750, 2200, 0.55)

    # ============================================================ T03 GIBRALTAR TRIAL (13-19)
    GX, GY = 11500, -9600
    film.add(Route(found, gib, t_in=W(13, "seven"), dur=1.2, width=22, bend=0.08))
    film.add(XMarker(*gib, "GIBRALTAR COURT", t_in=W(13, "Gibraltar"), side="right", **LBL))
    film.add(RegionFill(atl, ["Spain", "Portugal"], RUST, W(14, "Solly") - 0.1, to_rgb=MUSTARD, t_change=L(20)))
    gib_st = film.add(Print("p08_gibraltar_stamp", GX - 2200, GY + 150, 1850, rot=-1.4, t_in=L(14) + 0.1,
                            label="GIBRALTAR INQUIRY 1872", label_t=W(14, "murder")))
    film.add(StringLine(gib, (GX - 2200, GY + 1100), t_in=L(14) + 0.2, dur=0.7, width=16, persist=True))
    az_ch = film.add(Print("p07_azores_chart", GX + 350, GY - 200, 2200, rot=1.1, t_in=L(16) + 0.1,
                           label="9 SILENT DAYS (NOV 25 -> DEC 4)", label_t=W(16, "nine")))
    nyt_p = film.add(Print("p06_nytimes_1873", GX + 3250, GY + 150, 1800, rot=-1.6, t_in=L(17) + 0.1,
                           label="NEW YORK TIMES (FEB 1873)", label_t=W(17, "sword")))
    lab_c = film.add(Card(GX + 350, GY + 1650, 2400, 1200, t_in=L(18) + 0.1, title="LAB REPORT",
                          lines=["Captain's Sword Tested", "Stains = Harmless Rust", "Zero Pirates · Zero Murder"], accent=TEAL))
    film.add(Stamp("RUST, NOT BLOOD", GX + 350, GY + 1950, size=220, rot=-6, rgb=TEAL, t_in=W(19, "rust") - 0.1))

    cam(L(13) + 0.3, 7800, 0, 0.42, 0.0)
    cam(L(14) + 0.4, GX - 2100, GY + 150, 0.9, -0.4)
    cam(L(15) + 0.3, GX - 900, GY, 0.58, 0.0)
    cam(L(16) + 0.4, GX + 350, GY - 150, 0.88, 0.4)
    cam(L(17) + 0.4, GX + 3250, GY + 150, 0.92, -0.5)
    cam(L(18) + 0.4, GX + 350, GY + 1600, 0.9, 0.2)
    cam(L(19) + 0.4, GX + 350, GY + 1750, 0.8, 0.0)
    foc(L(13) + 0.3, 7800, 0, 4600, 0.35)
    foc(L(14) + 0.3, GX - 2100, GY + 150, 1900, 0.55)
    foc(L(16) + 0.3, GX + 350, GY - 150, 2200, 0.5)
    foc(L(17) + 0.3, GX + 3250, GY + 150, 1900, 0.55)
    foc(L(18) + 0.3, GX + 350, GY + 1650, 2200, 0.55)

    # ============================================================ T04 MYTH VS REAL CLUES (20-26)
    MX, MY = -9500, 9200
    doyle_doc = film.add(PaperDoc(MX - 1900, MY - 200, 2400, 2500, rot=-1.4, t_in=L(20) + 0.1, rows=13, sentence_row=5, sentence_size=82,
                                  header=(("CORNHILL MAGAZINE · JAN 1884", 110, "serif"), ("ARTHUR CONAN DOYLE (FICTION)", 68, "mono")),
                                  sentence="Invented the spelling 'Marie Celeste'—and popular warm-tea folklore."))
    film.add(Stamp("NO WARM TEA", MX - 1900, MY + 250, size=240, rot=-11, rgb=RUST, t_in=W(21, "never") - 0.1))
    spans = doyle_doc.phrase_spans(res, "'Marie Celeste'")
    for k, ((hx, hy), hw) in enumerate(spans):
        film.add(PenMark("strike", hx, hy - 20, hw + 50, 0, t_in=W(22, "Marie") - 0.15, dur=0.45, width=32, rgb=RUST))
    clues_card = film.add(Card(MX + 950, MY - 700, 2400, 1300, t_in=L(23) + 0.1, title="1872 SURVEY",
                               lines=["3.5 Feet Water in Hold", "Dismantled Pump & Sounding Rod", "9 / 1,701 Red-Oak Casks Empty"]))
    hold_ill = film.add(Print("ill02_dark_hold", MX + 4100, MY + 100, 3100, rot=1.0, t_in=L(24) + 0.1,
                              label="ILLUSTRATION: CARGO HOLD & 9 RED-OAK CASKS", label_t=W(26, "nine")))
    c_nine = film.add(Counter(MX + 950, MY + 1200, 580, 9, W(26, "nine") - 0.1, dur=0.9, caption="EMPTY RED-OAK BARRELS"))

    cam(L(20) + 0.4, MX - 1900, MY - 200, 0.78, -0.4)
    cam(L(21) + 0.3, MX - 1900, MY + 100, 0.88, 0.0)
    cam(L(22) + 0.3, MX - 1900, MY - 50, 0.95, 0.3)
    cam(L(23) + 0.4, MX + 950, MY - 650, 0.9, -0.3)
    cam(L(24) + 0.4, MX + 4100, MY + 100, 0.85, 0.3)
    cam(L(25) + 0.3, MX + 950, MY - 450, 0.88, 0.0)
    cam(L(26) + 0.4, MX + 2500, MY + 650, 0.65, -0.2)
    foc(L(20) + 0.3, MX - 1900, MY - 200, 2300, 0.55)
    foc(L(23) + 0.3, MX + 950, MY - 650, 2100, 0.55)
    foc(L(24) + 0.3, MX + 4100, MY + 100, 2600, 0.55)
    foc(L(26) + 0.3, MX + 2500, MY + 650, 3200, 0.5)

    # ============================================================ T05 NOV 25 STORM (27-33)
    SX, SY = 2000, 9200
    film.add(XMarker(*az, "SANTA MARIA (NOV 25)", t_in=W(27, "Santa"), side="left", **LBL))
    film.add(StringLine(az, (SX - 1000, SY - 1400), t_in=L(27) + 0.2, dur=0.7, width=16, persist=True))
    amaz = film.add(Print("p01_amazon_painting", SX - 1100, SY + 100, 2500, rot=-1.3, t_in=L(28) + 0.1,
                          label="THE SHIP IN EARLIER YEARS (1861)", label_t=W(28, "brigantine")))
    storm_c = film.add(Card(SX + 1900, SY - 600, 2400, 1400, t_in=L(29) + 0.1, title="NOV 25 CHAIN",
                            lines=["Fouled Bilge Pump Taken Apart", "False High Water Sounding Reading", "Warm Air Expands Ethanol Fumes"], accent=MUSTARD))
    paradox_c = film.add(Card(SX + 1900, SY + 1250, 2400, 1100, t_in=W(33, "explode") - 0.2, title="THE PARADOX",
                              lines=["Huge Hatch-Lifting Roar...", "...Yet ZERO Fire or Char Marks?"], accent=RUST))

    cam(L(27) + 0.4, 2900, 1500, 0.36, 0.0)
    cam(L(28) + 0.4, SX - 1100, SY + 100, 0.88, -0.4)
    cam(L(29) + 0.4, SX + 1900, SY - 600, 0.9, 0.3)
    cam(L(30) + 0.4, SX - 400, SY - 200, 0.7, -0.2)
    cam(L(31) + 0.4, MX + 4100, MY + 100, 1.05, 0.4)
    cam(L(32) + 0.4, SX + 1900, SY + 800, 0.82, 0.0)
    cam(L(33) + 0.3, SX + 1900, SY + 1250, 0.92, -0.3)
    foc(L(27) + 0.3, 2900, 1500, 5000, 0.3)
    foc(L(28) + 0.3, SX - 1100, SY + 100, 2300, 0.55)
    foc(L(29) + 0.3, SX + 1900, SY - 600, 2200, 0.55)
    foc(L(31) + 0.3, MX + 4100, MY + 100, 2400, 0.55)
    foc(L(33) + 0.3, SX + 1900, SY + 1250, 2200, 0.55)

    # ============================================================ T06 UCL LAB & SNAPPED ROPE (34-45)
    FX, FY = 11500, 9200
    ucl = film.add(Print("ill03_vapor_flash", FX - 1900, FY - 200, 3100, rot=-1.0, t_in=L(34) + 0.1,
                         label="ILLUSTRATION: FIRELESS ETHANOL FLASH (UCL)", label_t=W(36, "unburned")))
    film.add(Stamp("ZERO CHAR MARKS", FX - 1900, FY + 1150, size=220, rot=-6, rgb=TEAL, t_in=W(36, "completely") - 0.1))
    cue("boom", W(36, "deafening") - 0.05, 0.65)
    yawl = film.add(Print("ill04_snapped_yawl", FX + 2100, FY - 150, 3200, rot=1.2, t_in=L(38) + 0.1,
                          label="ILLUSTRATION: TETHERED YAWL & PARTED ROPE", label_t=W(42, "halyard")))
    film.add(Stamp("HALYARD PARTED", FX + 2100, FY + 1150, size=230, rot=-9, rgb=RUST, t_in=W(42, "snapped") - 0.1))
    cue("impact", W(42, "snapped") - 0.05, 0.6)
    final_card = film.add(Card(FX + 100, FY - 2200, 4200, 920, t_in=L(44) + 0.1, title="SOLVED BY PHYSICS",
                               lines=["Broken Pump + 9 Leaking Red-Oak Casks -> Fireless Hatch Blast -> Parted Rope"], accent=HILITE))

    cam(L(34) + 0.4, FX - 1900, FY - 200, 0.78, -0.3)
    cam(L(35) + 0.3, FX - 1900, FY - 150, 0.94, 0.2)
    cam(L(36) + 0.4, FX - 1900, FY + 250, 0.88, 0.0)
    cam(L(38) + 0.4, FX - 1800, FY + 50, 0.76, -0.2)
    cam(L(39) + 0.4, FX + 2100, FY - 150, 0.85, 0.3)
    cam(L(41) + 0.3, FX + 2100, FY + 100, 0.96, -0.4)
    cam(L(42) + 0.3, FX + 2100, FY + 350, 0.88, 0.0)
    cam(L(43) + 0.4, FX + 2100, FY - 100, 0.72, 0.2)
    cam(L(44) + 0.5, 1000, -200, 0.092, 0.0)
    cam(E(45) + 0.2, 1000, -200, 0.088, 0.0)
    foc(L(34) + 0.3, FX - 1900, FY - 150, 2600, 0.55)
    foc(L(39) + 0.3, FX + 2100, FY - 150, 2800, 0.55)
    foc(L(44) + 0.3, 1000, -200, 26000, 0.16)

    return film
