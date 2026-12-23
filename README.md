# Τελευταία Προβολή

Πυγμαχία με την κάμερα, σε θερινό σινεμά. Στέκεσαι μπροστά στην οθόνη και ρίχνεις αληθινές γροθιές.

**Παίξε:** https://gfarma.github.io/teleftaia-provoli/

Παίζει σε Chrome και σε Safari. Χωρίς κάμερα παίζει με πληκτρολόγιο ή αφή. Η εικόνα της κάμερας αναλύεται μέσα στη συσκευή και δεν στέλνεται πουθενά.

## Για όποιον πειράζει τον κώδικα

```
npm install
npm run dev      # http://localhost:5183
npm test
```

Κάθε push στο `main` δημοσιεύεται μόνο του, αφού περάσουν τα tests. Το όραμα είναι στο [DESIGN.md](DESIGN.md), τα νούμερα στο `src/tuning.js`, τα κείμενα στο `src/words.js`, οι πηγές στο [CREDITS.md](CREDITS.md).

| Εργαλείο | Τι κάνει |
|---|---|
| `node test/score.mjs` | Πόσες κινήσεις αναγνωρίζει σε κάθε σενάριο, και ποιες χάνει |
| `node test/real.mjs test/data/real-g.json` | Το ίδιο με γροθιές αληθινών πυγμάχων, ανά είδος |
| `python tools/build_moves.py <bvh> --train`, `node tools/sim-real.mjs`, `node tools/dump_kind.mjs`, `python tools/train_kind.py` | Με αυτή τη σειρά: ξαναεκπαιδεύουν την αναγνώριση |
| `node tools/sim.mjs` | Ξαναφτιάχνει τα δεδομένα των δοκιμών |
| `node tools/live.mjs` | Ολόκληρο το παιχνίδι με ψεύτικη κάμερα |
| `node tools/shots.mjs <φάκελος>` | Φωτογραφίες από το παιχνίδι |
| `node tools/poses.mjs <αρχείο.jpg> strike` | Φιλμ με κάθε κίνηση του αντιπάλου (`strike`, `idle`, `react`) |
| `node tools/film.mjs <αρχείο.jpg>` | Το ίδιο από τα μάτια του παίκτη |
| `node tools/feet.mjs` | Μετρά αν γλιστρούν τα πόδια και αν βρίσκει ο στόχος |
| `python tools/build_moves.py <φάκελος bvh>` | Ξανακόβει τις κινήσεις από τις καταγραφές |
| `node tools/tour.mjs <αρχείο.jpg>` | Το σινεμά από διάφορα σημεία, και η επανάληψη στο πανί |
| `python tools/build_cinema.py <φάκελος>` | Ξανακατεβάζει και μικραίνει τα υλικά του σινεμά |
| `node tools/face.mjs <αρχείο.jpg> <dani, lina ή stathis>` | Πορτρέτα ενός αντιπάλου σε κάθε έκφραση |
| `node tools/play.mjs <πρόθεμα> 1280 720 lina` | Παίζει έναν αγώνα και φωτογραφίζει μενού, άμυνα, ζωή, τέλος |
| `node tools/rehearse.mjs <εικόνα.png>` | Παίζει την πρόβα της άμυνας με καταγραμμένες κινήσεις |
| `node tools/fps.mjs 1 lina` | Καρέ με ανοιχτή κάμερα, σε δυνατή (1) ή αδύναμη (0) κάρτα |
| `bash tools/build_models.sh <φάκελος υλικών>` | Ξαναφτιάχνει αντιπάλους, δέρματα, χέρια και γάντια. Ποιοι είναι και πώς παλεύουν: `src/foes.js` |
