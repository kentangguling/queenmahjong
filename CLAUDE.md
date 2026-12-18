# Queen Mahjong — project notes for Claude

Live site: https://queenmahjong.vercel.app (Vercel deploys every push to `main` automatically, within ~1 minute).
Instagram: @queenmahjong.kendari (Kendari, Indonesia).

## About the owner and how to work with them
- The owner knows very little about coding. Explain in plain words, no jargon; give short step-by-step instructions when they must do something.
- They usually write in English or Indonesian; reply in the language of their latest message. All text ON the site is Indonesian (keep it that way) except the names below that stay in English.
- **Always show a preview before going live.** For visual changes: build the change, take phone-size screenshots (390px wide) and show them, and only push to `main` after they say "go". They may also want to try it themselves first — a private preview they can open on their phone works well.
- Their phone is their main device; everything must work well on a phone (check 320–430px widths, no horizontal scrolling, nothing hidden behind the bottom menu).

## Code layout
- The whole site is ONE self-contained file: `index.html` (inline CSS + JS, no build step, no framework). Keep it that way.
- Fonts from Google Fonts: Playfair Display (titles, faan numbers), Bricolage Grotesque (body), Noto Serif TC (Chinese tile characters).
- Hash routing: `#umum` (Common Hands, default), `#limit` (Limit hands), `#lain` (Faan Lainnya), `#skor` (Skor). Fixed bottom menu with 4 tabs in that order; swipe left/right and arrow keys switch pages (disabled on Skor).
- Instagram button (@queenmahjong.kendari, links to instagram.com/queenmahjong.kendari) sits at the top of every page above the title.
- Tiles are drawn by JS from short codes: `1m`–`9m` characters (萬), `1p`–`9p` circles (dots, SVG), `1s`–`9s` bamboo (SVG, 1s is a bird), winds `E S W N`, dragons `R` 中 `G` 發 `B` white (blue frame), flowers `J K L M` (1–4), seasons `T U V X` (1–4) with hand-drawn SVG pictures. Hand strings use spaces between sets, e.g. `'1p2p3p EEE RR'`.

## Theme (current: emerald green + gold, matching the Instagram logo)
- Background deep emerald (`--bg:#06241a`, radial glow `#0f4a36` at top), gold accents `#e6c46e` (`--faan`), borders `#c9a14a` (`--edge`), cream tiles `#faf3dc`, text cream `#f6ead2`, muted `#c8ab84`, lines `#1e5240`, tile felt strip `#0f5a42`.
- Bottom menu is near-black green `rgba(3,18,13,.95)` with gold border so it stands apart. Section headers (`.grp`) are gold-bordered bands with ◆.
- Earlier the site was maroon + gold; the owner switched to green + gold. Only one theme — no theme picker.

## Pages and content rules
- **Common Hands** (sorted lowest → highest faan): All in Chow 1, Mixed Orphans 1, All in Pong 3, Mixed one suit 3, Seven Pairs 4, Small Dragons 5, Small Winds 6, All one suit 7, Great Dragons 8. Each has an Indonesian description with key words in `<b>`, and an example hand where the defining sets glow gold (others dimmed), sets slightly spaced apart. Example tiles must fit on ONE line on a phone (sizes use container query units).
- **Limit hands**: All Honor Tiles 10, All Concealed Pong 10, All Terminals 10, Nine Gates 10, Great Winds 13, All Kongs 13, Thirteen Orphans 13. (Open question: HKMA caps at 10 faan; the page still shows 13 for some — the Skor page counts anything above 10 as 10. Ask the owner before changing.)
- **Faan Lainnya**: Indonesian titles (Angin Kursi, Angin Ronde, Naga, Tanpa Bunga/Musim, Bunga/Musim Angin Sendiri, Semua Bunga 2, Semua Musim 2, Ambil Sendiri, Tangan Tertutup, Merampas Kong, Menang dari Ubin Terakhir, Tangan Langit 13, Tangan Bumi 13). Faan number sits in its own column with a gold divider.
- Terminology the owner chose: "Angin Ronde" = prevailing wind, "Angin Kursi" = seat wind, "kehormatan" = honor tiles, keep "pair" (don't translate), "All in Pong" / "All Concealed Pong" (not "Triplets"), hand titles stay in English on Common/Limit pages.

## Skor page (score keeper)
- Saves to the browser's localStorage key `mj_skor_v1` (per device/browser).
- Leaderboard: #1 is a big gold "Juara 1" card, others listed by rank; names editable in place. Shows each player's Angin Kursi and who is dealer.
- Status card: Angin Ronde (東南西北 tile), "Ronde ke-N", dealer, empty seat (for 3 players).
- Buttons open bottom-sheet pop-ups: **Catat skor** (record round), **Hitung faan dari ubin** (faan calculator), **Riwayat ronde** (history, delete/undo), **Aturan HKMA** (conversion table), **Permainan baru** (new game: 2/3/4 players, choose each player's seat wind 東南西北 with "Acak" shuffle — East must be filled and is first dealer; dealer-stays rule: Tidak pernah (default) / Jika dealer menang / Jika dealer menang atau seri).
- Conversion (HKMA, half-spicy 半辣上, full-gun 全銃, min 3 faan, cap 10, no dealer multiplier) — [discard pays all, each opponent on self-draw]: 3: 32/16, 4: 64/32, 5: 96/48, 6: 128/64, 7: 192/96, 8: 256/128, 9: 384/192, 10+: 512/256. Self-draw winner gets each-amount × number of opponents.
- Seats: all 4 seat winds always exist; with 3 players one seat is empty and the dealer skips it. Prevailing wind goes Timur → Selatan → Barat → Utara then back to Timur forever (no round limit, shows "putaran angin ke-N").
- **Faan calculator**: tap 14 tiles (+1 per kong; enter all 4 tiles for a kong) and flowers, choose self-draw/discard, seat & round wind (pre-filled from the game), concealed, robbing kong, last tile, Heavenly/Earthly hand. Finds the best decomposition and lists each faan; warns under 3 faan and over 10. From the Catat skor form it can send the result back ("Pakai … faan"). Rule choices: all 4 flowers (or seasons) = 2 and the own-seat flower is not added on top; faan values match the site's pages.

## Other assets made
- QR codes for https://queenmahjong.vercel.app: a designed green/gold "Queen Mahjong" poster version and plain PNGs (white, black, green on transparent). If the site address ever changes, the QR codes must be remade.

## Possible future ideas (only if the owner asks)
- Photo → faan (needs an AI vision API key and a small server function; costs money per photo). The tap calculator was built first instead.
