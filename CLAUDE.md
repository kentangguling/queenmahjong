# Queen Mahjong — project notes for Claude

Live site: https://queenmahjong.vercel.app (Vercel deploys every push to `main` automatically, within ~1 minute).
Instagram: @queenmahjong.kendari (Kendari, Indonesia).

## About the owner and how to work with them
- The owner knows very little about coding. Explain in plain words, no jargon; give short step-by-step instructions when they must do something.
- They usually write in English or Indonesian; reply in the language of their latest message. All text ON the site is Indonesian (keep it that way) except the names below that stay in English.
- **Always show a preview before going live.** For visual changes: build the change, take phone-size screenshots (390px wide) and show them, and only push to `main` after they say "go". They may also want to try it themselves first — a private preview they can open on their phone works well.
- Their phone is their main device; everything must work well on a phone (check 320–430px widths, no horizontal scrolling, nothing hidden behind the bottom menu).

## Code layout
- The whole site is ONE self-contained file: `index.html` (inline CSS + JS, no build step, no framework). Keep it that way. The only other code is `api/meja.js`, a tiny Vercel serverless function for the shared table (see below). The QR generator (qrcode-generator 1.4.4, MIT) is pasted minified into its own `<script>` in `index.html`.
- Fonts from Google Fonts: Bricolage Grotesque (all text), Playfair Display (only the shared QR picture), Noto Serif TC (Chinese tile characters).
- Hash routing: rules pages `#umum` (Common Hands, default front page), `#limit` (Limit hands), `#lain` (Faan Lainnya); game page `#main` (old `#skor` links go there; `#meja=CODE` joins a table). Fixed bottom menu: the 3 rules tabs + a separate-looking ▶ "Mulai permainan" button ("Lanjut permainan" when this phone has a role). On the game page the menu is replaced by one "← Aturan main" button. Swipe/arrow keys switch rules pages only.
- Instagram button (@queenmahjong.kendari, links to instagram.com/queenmahjong.kendari) sits at the top of every page above the title.
- Tiles are drawn by JS from short codes: `1m`–`9m` characters (萬), `1p`–`9p` circles (dots, SVG), `1s`–`9s` bamboo (SVG, 1s is a bird), winds `E S W N`, dragons `R` 中 `G` 發 `B` white (blue frame), flowers `J K L M` (1–4), seasons `T U V X` (1–4) with hand-drawn SVG pictures. Hand strings use spaces between sets, e.g. `'1p2p3p EEE RR'`.

## Theme (current: modern minimalist cards, dark green + gold; owner's choice)
- Flat and plain: solid background `#0a1b15`, every section sits in its own flat card (`--card:#132a21`, 18px corners, no border, no shadow), controls `#24473a`, text `#f3f1e8`, muted `#9fb3a9`. No ornaments, no glow, titles left-aligned, one typeface (Bricolage Grotesque).
- Gold `#e6c46e` (`--faan`) is mainly for faan numbers, the active choice, main buttons, links and the "Juara 1" card.
- Example hands: defining sets stay bright with a thin gold base, the others are dimmed.
- Bottom menu is near-black `#040c09` with a thin border so it stands apart from the cards.
- The CSS is layered: the original theme, then the "Tampilan card" block, then the "Gaya modern minimalis" block at the end of `<style>`, which wins. Change the look there.
- Earlier looks: maroon + gold, then ornate emerald + gold. Only one theme, no theme picker.

## Pages and content rules
- **Common Hands** (sorted lowest → highest faan): All in Chow 1, Mixed Orphans 1, All in Pong 3, Mixed one suit 3, Seven Pairs 4, Small Dragons 5, Small Winds 6, All one suit 7, Great Dragons 8. Each has an Indonesian description with key words in `<b>`, and an example hand where the defining sets stay bright (others dimmed), sets slightly spaced apart. Example tiles must fit on ONE line on a phone (sizes use container query units).
- **Limit hands**: All Honor Tiles 10, All Concealed Pong 10, All Terminals 10, Nine Gates 10, Great Winds 13, All Kongs 13, Thirteen Orphans 13. (The Skor page now allows up to 13 faan, so these values match it.)
- **Faan Lainnya**: Indonesian titles (Angin Kursi, Angin Ronde, Naga, Tanpa Bunga/Musim, Bunga/Musim Angin Sendiri, Semua Bunga 2, Semua Musim 2, Ambil Sendiri, Tangan Tertutup, Merampas Kong, Menang dari Ubin Terakhir, Tangan Langit 13, Tangan Bumi 13). Faan number sits in its own column on the right.
- Terminology the owner chose: "Angin Ronde" = prevailing wind, "Angin Kursi" = seat wind, "kehormatan" = honor tiles, keep "pair" (don't translate), "All in Pong" / "All Concealed Pong" (not "Triplets"), hand titles stay in English on Common/Limit pages.

## Admin page (`#admin`)
- Ways in: a small faint "Admin" link at the very bottom of every page (owner asked: not eye-catching; hidden on the admin page itself), or press and hold the Instagram button at the top for ~1.5 s (touch events, survives Android's link long-press; a normal tap still opens Instagram), or the URL.
- Only the ADMIN can create tables (owner's choice). Admin opens `<site>/#admin`, logs in with a password (letters/numbers, owner's choice over a numeric PIN) stored in Vercel env var `ADMIN_PASSWORD` (old name `ADMIN_PIN` also accepted; checked on the server; NOT remembered: asked every time the admin page is opened, forgotten when leaving it or reloading (owner's choice); localStorage `mj_admin_v1` keeps only the list of tables; wrong password waits ~1 s). Never put the password in the repo or chat.
- "Buat meja baru": optional name (only on the admin's phone), time limit chips 1/2/3 hari (default 1 hari; max 3 days — owner's choice). The new table card shows QR + code + "Berlaku sampai HH.MM" and buttons: "Kirim lewat WhatsApp" (wa.me link with code, end time and join link), "Bagikan gambar QR" (PNG via the phone's share sheet, download as fallback), "Masuk ke meja ini".
- "Meja aktif" lists tables made on this phone with WA / QR / Tutup (close now = deletes the table). "Keluar dari admin" forgets the password.

## Game page (Permainan, `#main`) — separate from the rules
- Lobby (only when this phone is not at a table): just "Gabung meja" (type the code, or open a QR/WA link `<site>/#meja=CODE`). Customers cannot create tables. Once at a table there is NO leave button; a link to another table switches tables.
- EVERYONE at the table can record, delete rounds, rename players and press "Permainan baru" (resets that table for all phones, same code). A brand-new table shows a hint to press "Permainan baru" to fill in names and seat winds.
- When the time limit passes (or admin closes it), the table is gone: the phone notices (local check every 30 s, or a 404 on refresh/save) and returns to the lobby with "Meja … sudah berakhir … Minta kode meja baru dari admin." The lede shows "Meja berlaku sampai HH.MM".
- Compact table bar at the top: CODE · ● last-update time (e.g. 17.48) + "QR" button (the "Meja" label hides under 400px).
- The big gold "⟳ Perbarui skor" button sits in the fixed bottom bar next to "← Aturan main" (always visible, thumb reach, 52px tall). While loading the icon spins ("Memuat…"), then it turns green "Sudah terbaru" for ~2 s; screen readers get "Skor sudah diperbarui." It is hidden in the lobby and when the table has no code. The QR pop-up is compact: QR (150px) beside the code and "Salin link".
- The QR pop-up (players can share too) has "Kirim lewat WhatsApp" and "Salin link" under the QR.
- Sync: each phone keeps the last server state + a queue of its own changes (add round / delete round by id / rename / new game) in localStorage `mj_meja2_v1`. NO background polling (owner chose the button to save Upstash commands, the DB is shared with another project "bertiga"): it fetches only when "Perbarui skor" is tapped and when the game page opens — NOT when the phone comes back to the tab/app (owner's choice: players must tap Perbarui). It saves with a version check; if another phone saved first (409) it re-applies its queued changes on the newer state, so simultaneous entries are both kept. Quick typing in a name is merged into one queued change, but never into a change that is already being sent (`sent` in `act`/`flush`), otherwise the last letters get lost. Rounds have ids; the game has an id `g`.
- `/api/meja` (Vercel function) stores tables in Upstash Redis (env `KV_REST_API_URL`/`KV_REST_API_TOKEN` or `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`, added via Vercel → Storage); the version check runs as a small Lua script (EVAL). Creating/closing needs the admin password; anyone with the 4-character code can change that table's scores. A table lives exactly as long as the admin chose (max 72 h); saves keep the remaining time (Redis KEEPTTL). The version string is `<end ms>-<save ms>`, so phones know the end time without an extra command. Without the storage the API answers 503 and the page says "Berbagi skor belum aktif" while scoring still works on that phone.

## Skor (score keeper, inside the game page)
- The current table is also cached in localStorage `mj_skor_v1`.
- Leaderboard: #1 is a big gold "Juara 1" card, others listed by rank; names editable in place. Shows each player's Angin Kursi and who is dealer.
- Status card: Angin Ronde (東南西北 tile), "Ronde ke-N", dealer, empty seat (for 3 players).
- Buttons open bottom-sheet pop-ups: **Catat skor** (record round; the faan calculator opens only from its link "Belum tahu? Hitung faan dari ubin", shown once a winner is picked), **Riwayat ronde** (history, delete/undo), **Permainan baru** (new game: 2/3/4 players, choose each player's seat wind 東南西北 with "Acak" shuffle — East must be filled and is first dealer; dealer-stays rule, in this order: Jika dealer menang (default, pre-selected every time the form opens) / Tidak pernah / Jika dealer menang atau seri).
- Scoring is in FAAN, not points (owner's choice, replaced the HKMA points table): winner gets +their faan (min 3, max 13; buttons 3–13); on a discard win the discarder gets −1; on self-draw nobody else loses anything. Totals add up across rounds. Old saved games are recalculated from each round's faan when loaded.
- Seats: all 4 seat winds always exist; with 3 players one seat is empty and the dealer skips it. Prevailing wind goes Timur → Selatan → Barat → Utara then back to Timur forever (no round limit, shows "putaran angin ke-N").
- **Faan calculator** (only from Catat skor): tap 14 tiles (+1 per kong; enter all 4 tiles for a kong) and flowers. The hand is shown grouped into sets with a gap between them (unfinished loose tiles come last, dimmed). A win needs 4 sets + 1 pair, except Seven Pairs, Nine Gates and Thirteen Orphans; Tangan Langit/Bumi also need a winning hand. Each kong has a Terbuka/Tertutup switch: an open kong turns "Tangan tertutup" off, and turning that on makes every kong closed. Angin, Naga, Bunga and Musim each have their own box, and chosen flowers sit in a card apart from the hand. Self-draw/discard, the winner's seat wind and the round wind are NOT chosen in the calculator; they come from the Catat skor form and the game (shown as a "Dari Catat skor" summary). Still chosen there: concealed, robbing kong (only shown for a discard win), last tile, Heavenly/Earthly hand. Finds the best decomposition and lists each faan; warns under 3 faan and caps at 13. "Pakai … faan" sends the result back to the form; "Tutup" also returns to the form. Rule choices: all 4 flowers (or seasons) = 2 and the own-seat flower is not added on top; faan values match the site's pages.

## Other assets made
- QR codes for https://queenmahjong.vercel.app: a designed green/gold "Queen Mahjong" poster version and plain PNGs (white, black, green on transparent). If the site address ever changes, the QR codes must be remade.

## Possible future ideas (only if the owner asks)
- Photo → faan (needs an AI vision API key and a small server function; costs money per photo). The tap calculator was built first instead.
