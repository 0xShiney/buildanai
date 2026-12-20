import type { MessageKey } from "./en";

/**
 * Indonesian locale (casual lo/gue). Technical terms stay in English:
 * GPU, training, inference, benchmark, compute, latency, dan sejenisnya.
 */
export const id: Record<MessageKey, string> = {
  "notice.loan.bridge":
    "Bridge loan bank disetujui: $10,000. Jangan sampai minus lagi.",
  "notice.loan.gameOver": "Bank udah angkat tangan. Lab lo bangkrut.",
  "notice.release.first":
    "Model lo udah live. User sekarang bisa daftar gratis.",
  "notice.release.migrate":
    "User lagi pindah ke model baru. Growth turun 10% selama 2 hari.",
  "notice.funding.accepted": "Duit investor udah masuk.",
  "notice.funding.declined": "Offer ditahan. Kadaluarsa dalam {days} hari.",
  "notice.funding.expired": "Investornya cabut. Offer kadaluarsa.",
  "notice.training.completed":
    "Training selesai. Benchmark reveal udah siap.",
  "notice.decision.rollback":
    "Rollback ke checkpoint. Progres training +{percent}%.",
  "notice.decision.continueSafe":
    "Lo lewatin spike-nya. Nggak ada score yang hilang.",
  "notice.decision.continueHit": "Spike-nya ngerusak weights. Score −{penalty}.",
  "notice.decision.clean":
    "Data dibersihin. Progres training +{percent}%, score +{bonus}.",
  "notice.decision.ignore": "Data kotor tetap masuk. Score −{penalty}.",
  "notice.power.breakerTripped":
    "Breaker trip. Kurangin load atau upgrade daya, terus nyalain lagi.",
  "notice.power.breakerReset": "Breaker nyala lagi. Compute jalan.",
  "notice.power.switchedOff": "Breaker dimatiin. Compute berhenti.",
  "notice.power.upgraded":
    "Kapasitas daya sekarang 4.0 kW. Nyalain breaker kalau sempat trip.",
  "notice.cooling.cracInstalled": "CRAC terpasang. Rack lebih dingin.",
  "notice.heat.shutdown":
    "Rack mati: suhu nembus 95°C. Kurangin load atau ganti cooling.",
  "notice.heat.recovered": "Rack udah dingin. Shutdown dibatalin.",
  "notice.goal.reached": "8,000 user. Milestone 1 selesai.",
  "notice.hype.teaser": "Teaser keluar. Hype +{hype}.",
  "notice.hype.demoDay": "Demo day penuh. Hype +{hype}.",
  "notice.hype.announced":
    "Tanggal dijanjiin. Hype +{hype}. Rilis sebelum hari {day}.",
  "notice.hype.onTime": "Lo rilis tepat waktu. Hype +{hype}.",
  "notice.hype.disappointment": "Kebanyakan janji. User sadar.",
  "notice.hype.priceDrop": "Potongan harga diumumin. Hype +{hype}.",
  "notice.hype.topThree": "Tiga besar di leaderboard. Hype +{hype}.",
  "notice.distill.started":
    "Distill versi mini. Jalan sebagai training job.",
  "notice.distill.completed":
    "Model mini siap. Pasang ke Free buat nurunin biaya serving.",
  "notice.models.deprecated":
    "Model di-deprecate. Drain compute-nya hilang.",
  "notice.models.deprecateChurn":
    "Model di-deprecate. Free ganti model dan churn 5% sekali.",
  "notice.models.servingChanged": "Model serving Free diganti.",
  "notice.leaderboard.unlocked":
    "ClosedAI rilis model baru. Leaderboard aktif.",
  "notice.staff.hired":
    "Karyawan baru gabung. Gaji {salary}/hari, fee rekrut {fee}.",
  "notice.staff.fired": "Anggota tim dilepas. Payroll turun.",
  "notice.staff.poachMatched":
    "Counter-offer diterima. Gaji sekarang {salary}/hari, efek −{pct}%.",
  "notice.staff.poached":
    "Rival ngerebut anggota tim. Efeknya hilang.",
  "notice.incident.triggered":
    "Insiden! Model lo bermasalah. Tanggapi sebelum trust user makin turun.",
  "notice.incident.postmortem":
    "Postmortem dipublikasi. Biaya {cost}, trust +{trust}, hype −5.",
  "notice.incident.denied": "No comment. Ceritanya nggak bocor.",
  "notice.incident.leak": "Cover-up-nya bocor. Trust −{trust} lagi.",
  "notice.cloud.rented":
    "Sewa {units} cloud compute-day. Tagihan cloud sekarang {cost}/hari.",
  "notice.cloud.canceled":
    "Sewa cloud dikurangin. Tagihan cloud sekarang {cost}/hari.",
  "notice.regions.dcBuilt":
    "Data center jadi dengan biaya {cost}. User lokal sekarang dapat latency rendah.",
  "notice.rivals.release": "{lab} rilis model baru. Score {score}.",
  "notice.rivals.passedYou":
    "{lab} nyalip lo dengan model {score}. Hype −{hype}.",
  "notice.rivals.priceCut":
    "{lab} motong harga {segment}. Konversi −{pct}% selama {days} hari.",
  "notice.rivals.priceMatched":
    "Harga disamain. {pct}% lebih murah selama {days} hari.",
  "notice.rivals.priceHeld":
    "Harga lo tahan. Konversi kena dampaknya.",
  "notice.rivals.poach":
    "{lab} mau salah satu orang lo. Tawaran gaji {salary}/hari.",
  "notice.rivals.openDc":
    "{lab} buka data center. Growth lo di sana melambat sampai lo jawab.",
  "notice.rivals.openWeights":
    "{lab} rilis open weights. Hype −10, growth Free −{pct}% selama {days} hari.",
  "notice.rivals.weightsShipped":
    "Lo rilis open weights. Trust +{trust}, Hype +{hype}.",
  "notice.redteam.done":
    "Red team eval selesai, biaya {cost}. Kemampuan asli kebuka. Gap {gap}.",
  "notice.funding.pitched":
    "Lo pitch lebih awal. Cek lebih kecil, equity lebih besar.",
  "notice.funding.kpiHit":
    "Janji ditepati. Board trust +{trust}, cash round berikutnya +25%.",
  "notice.funding.kpiMiss":
    "Janji meleset. Board trust −{trust}. Round berikutnya down round.",
  "notice.funding.ipo": "Lo gebrak lonceng. IPO dapat {amount}.",
  "notice.enterprise.signed": "{client} tanda tangan kontrak senilai {value}.",
  "notice.enterprise.walked":
    "{client} cabut. Counter +{pct}% lo kemahalan.",
  "notice.enterprise.declined": "Lo nolak {client}.",
  "notice.enterprise.renewed":
    "{client} perpanjang di 80% dari tarif awal.",
  "notice.enterprise.ended":
    "Kontrak {client} berakhir. Mereka bisa nego lagi nanti.",
  "notice.enterprise.voided":
    "{client} batalin perpanjangan. Trust terlalu rendah.",
  "notice.enterprise.churned": "{client} churn. Trust terlalu rendah.",
  "notice.business.unlocked":
    "Business dibuka. Perusahaan bisa beli seat.",
  "notice.world.chipShortage":
    "Kelangkaan chip: harga GPU +{pct}% selama {days} hari.",
  "notice.world.exportControls":
    "Kontrol ekspor: chip T4 dan T5 diblokir di {region} selama {days} hari.",
  "notice.world.heatWave":
    "Gelombang panas: ambient +{bonus}°C selama {days} hari.",
  "notice.world.dataLawsuit":
    "Gugatan data atas data web-crawl. Trust −{trust}. Denda sampai {fine}.",
  "notice.world.gridOutage":
    "{region} offline selama {days} hari. Pilih apa yang dikorbankan.",
  "notice.world.chipOver":
    "Kelangkaan chip selesai. Harga GPU normal lagi.",
  "notice.world.exportOver":
    "Kontrol ekspor dicabut. T4 dan T5 bisa dibeli lagi.",
  "notice.world.heatWaveOver":
    "Gelombang panas selesai. Suhu ambient normal lagi.",
  "notice.world.lawsuitWon":
    "Lo menang di pengadilan. Trust +{trust}, tanpa denda.",
  "notice.world.lawsuitLost":
    "Lo kalah di pengadilan. Denda {fine} dibayar.",
  "notice.world.lawsuitSettled":
    "Lo damai di luar pengadilan sebesar {fine}.",
  "notice.world.stockUp": "Beli satu T2 dengan harga kelangkaan {price}.",
  "notice.world.throttled": "Satu GPU dimatiin buat nurunin panas.",
  "notice.board.coup":
    "Board ilang kepercayaan dan mau ambil alih kendali.",
  "notice.board.stepAside":
    "Lo mundur. Lab jalan aman selama {days} hari.",
  "notice.board.stepAsideDone":
    "Lo kembali pegang kendali. Board trust direset ke 45.",
  "notice.board.promise":
    "Lo janji target berat ke board dalam {days} hari.",
  "notice.board.promiseHit": "Janji ditepati. Board dukung lo lagi.",
  "notice.board.promiseMiss": "Janji meleset. Board paksa jual.",
  "notice.board.fightWon": "Lo menang voting board. Board trust 55.",
  "notice.board.fightLost":
    "Lo kalah voting board. Ada tawaran akuisisi paksa di meja.",
  "notice.board.disappointment":
    "Board sadar kekecewaannya. Board trust −{trust}.",
  "notice.acquisition.offer":
    "Ada tawaran akuisisi di meja: {amount}.",
  "notice.acquisition.accepted":
    "Lo jual lab seharga {amount}. Mode sandbox aktif.",
  "notice.acquisition.refused": "Lo tolak akuisisi. Balik kerja.",
  "notice.ppa.started":
    "Pembangunan nuklir PPA dimulai. Listrik jadi murah dalam {days} hari.",
  "notice.ppa.complete":
    "Nuklir PPA aktif. Tarif listrik × 0.3 di semua data center.",
  "notice.stage.up": "Lab lo naik stage.",

  "meta.title": "Build An AI",
  "meta.description":
    "Jalankan lab AI lo sendiri: pasang GPU, training model, rilis gratis, dan tumbuh sampai 8,000 user.",

  "app.name": "Build An AI",
  "boot.loading": "Bangunin lab dulu…",

  "common.close": "Tutup",
  "common.back": "Balik",
  "common.roll": "Acak",
  "common.unitDaysShort": "{n}h",
  "common.unitInfinite": "∞",

  "onboarding.step": "Langkah {current} dari {total}",
  "onboarding.eyebrow": "Siapin lab lo",
  "onboarding.next": "Lanjut",
  "onboarding.logo.preview": "Preview logo",

  "onboarding.company.title": "Kasih nama lab lo.",
  "onboarding.company.desc":
    "Singkat dan nendang. Acak nama baru, atau kunci satu bagian terus acak sisanya.",
  "onboarding.company.label": "Nama perusahaan",
  "onboarding.company.placeholder": "Nusa Labs",
  "onboarding.company.prefix": "Awalan",
  "onboarding.company.suffix": "Akhiran",
  "onboarding.company.lockPrefix": "Kunci awalan",
  "onboarding.company.unlockPrefix": "Buka kunci awalan",
  "onboarding.company.lockSuffix": "Kunci akhiran",
  "onboarding.company.unlockSuffix": "Buka kunci akhiran",
  "onboarding.company.rollHint": "Buka kunci minimal satu bagian buat acak.",
  "onboarding.company.empty": "Kasih nama lab lo dulu.",
  "onboarding.company.rollAria": "Acak nama perusahaan baru",

  "onboarding.logo.title": "Pilih logo.",
  "onboarding.logo.desc":
    "Bentuk, ikon, warna. Warna aksen ngewarnain seluruh game.",
  "onboarding.logo.shape": "Bentuk",
  "onboarding.logo.color": "Warna aksen",
  "onboarding.logo.icon": "Ikon",
  "onboarding.logo.rollAria": "Acak logo baru",
  "shape.square": "Kotak",
  "shape.circle": "Lingkaran",
  "shape.hexagon": "Heksagon",
  "color.ember": "Ember",
  "color.amber": "Amber",
  "color.lime": "Lime",
  "color.mint": "Mint",
  "color.sky": "Sky",
  "color.iris": "Iris",
  "logo.icon.cpu": "Chip",
  "logo.icon.brain": "Otak",
  "logo.icon.robot": "Robot",
  "logo.icon.rocket": "Roket",
  "logo.icon.atom": "Atom",
  "logo.icon.circuitry": "Sirkuit",
  "logo.icon.hardDrives": "Drive",
  "logo.icon.lightning": "Petir",
  "logo.icon.graph": "Grafik",
  "logo.icon.cube": "Kubus",
  "logo.icon.planet": "Planet",
  "logo.icon.flask": "Labu",

  "onboarding.continent.title": "Pilih benua.",
  "onboarding.continent.desc":
    "Klik peta. Tampilannya di-zoom biar lo bisa pilih kota HQ.",
  "onboarding.continent.label": "Region",
  "onboarding.continent.pick": "Pilih benua buat lanjut.",
  "onboarding.continent.next": "Pilih kota",
  "continent.asia": "Asia",
  "continent.north-america": "Amerika Utara",
  "continent.europe": "Eropa",
  "continent.south-america": "Amerika Selatan",
  "continent.africa": "Afrika",
  "continent.middle-east": "Timur Tengah",
  "continent.oceania": "Oseania",

  "onboarding.city.title": "Di mana lo mau colok?",
  "onboarding.city.desc":
    "Listrik, sewa, panas, dan ukuran pasar beda-beda. Pilih trade-off yang lo sanggup.",
  "onboarding.city.compare": "Bandingin kota",
  "onboarding.city.col.city": "Kota",
  "onboarding.city.col.grid": "Grid $/kWh",
  "onboarding.city.col.rent": "Sewa $/hari",
  "onboarding.city.col.ambient": "Ambient °C",
  "onboarding.city.col.market": "Pasar ×",
  "onboarding.city.mapHint": "Klik pin atau baris.",
  "onboarding.city.confirm": "Pasang HQ di {city}",
  "onboarding.city.selectedAria": "Pilih {city} sebagai HQ",
  "onboarding.city.pinAria": "Pilih {city}",

  "hud.cash": "Cash",
  "hud.runway": "Runway",
  "hud.net": "Net / hari",
  "hud.compute": "Compute",
  "hud.users": "User",
  "hud.day": "Hari",
  "hud.inference": "Inference",
  "hud.noLiveModel": "Nggak ada model live",
  "hud.utilization": "{demand} / {capacity}",
  "hud.overloaded": "Antre",
  "hud.latency": "{ms} ms",
  "hud.splitBoth": "Split: {training}% training · {inference}% inference",
  "hud.splitTrainingOnly": "100% buat training",
  "hud.splitInferenceOnly": "100% buat inference",
  "hud.runwayTitle": "Sisa hari cash lo di burn rate hari ini.",
  "hud.netValue": "{value}/hari",
  "hud.pause": "Pause",
  "hud.resume": "Lanjut",
  "hud.spaceHint": "Spasi buat pause",
  "hud.speed": "Kecepatan",
  "hud.speed.x1": "1×",
  "hud.speed.x2": "2×",
  "hud.speed.x4": "4×",
  "hud.speedAria": "Set kecepatan ke {speed}",
  "hud.fundingChip": "Offer",
  "hud.parkedOfferAria": "Offer investor ditahan. Sisa {days} hari.",
  "hud.utilAria": "Utilisasi inference: {pct} persen",

  "nav.hq": "HQ",
  "nav.data": "Data",
  "nav.training": "Training",
  "nav.models": "Model",
  "nav.staff": "Tim",
  "nav.primaryAria": "Bagian lab",
  "nav.reset": "Reset save",

  "panel.hq.title": "Headquarters",
  "panel.hq.desc": "Satu rack. Empat slot. Jaga dingin dan jangan lewat daya.",
  "panel.data.title": "Dataset",
  "panel.data.desc":
    "Punya dataset dulu buat training. Data yang lebih bagus naikin score semua model. Dataset bisa dipakai ulang.",
  "panel.training.title": "Training",
  "panel.training.desc":
    "Pilih model dan dataset. Lo bakal lihat rentang score dan ETA sebelum mulai.",
  "panel.models.title": "Model",
  "panel.models.desc":
    "Model yang udah di-training nunggu di sini. Rilis satu gratis buat bikin live.",
  "panel.staff.title": "Tim",
  "panel.staff.desc":
    "Rekrut spesialis, pantau payroll, dan jaga trust tetap hidup.",

  "hq.rent": "Sewa",
  "hq.tariff": "Grid",
  "hq.ambient": "Ambient",
  "hq.market": "Pasar",
  "hq.rentValue": "{value}/hari",
  "hq.tariffValue": "${value}/kWh",
  "hq.ambientValue": "{value}°C",
  "hq.marketValue": "×{value}",

  "hq.rack.title": "Rack",
  "hq.rack.slot": "Slot {n}",
  "hq.rack.empty": "Slot kosong",
  "hq.rack.specs": "{compute} compute · {kw} kW",
  "hq.rack.toggleOn": "Nyalain",
  "hq.rack.toggleOff": "Matiin",
  "hq.rack.toggleAria": "{state} {gpu} di slot {slot}",
  "hq.rack.uninstall": "Pindah ke inventory",
  "hq.rack.uninstallAria": "Lepas {gpu} dari slot {slot}",
  "hq.rack.inventory": "Inventory",
  "hq.rack.inventoryEmpty": "Nggak ada GPU cadangan. Beli di toko.",
  "hq.rack.install": "Pasang",
  "hq.rack.installAria": "Pasang {gpu}",
  "hq.rack.computeSummary": "{value} compute efektif",
  "hq.rack.computeRaw": "mentah {value}",
  "hq.rack.rackFull": "Keempat slot penuh.",

  "gpu.t1.name": "T1 ex-gaming",
  "gpu.t1.short": "T1",
  "gpu.t1.tag": "Murah dan ceria.",
  "gpu.t2.name": "T2 workstation",
  "gpu.t2.short": "T2",
  "gpu.t2.tag": "Compute lebih banyak per slot.",

  "hq.powerHeat.title": "Daya & panas",
  "hq.power.title": "Daya terpakai",
  "hq.power.value": "{load} / {capacity} kW",
  "hq.power.over": "Load lewat kapasitas.",
  "hq.heat.title": "Suhu",
  "hq.heat.value": "{temp}°C",
  "hq.heat.thresholds": "Throttle di atas 80°C · Shutdown di 95°C",
  "hq.heat.throttled": "Lewat 80°C: compute ×0.6.",
  "hq.heat.shutdown":
    "Di 95°C: rack mati. Kurangin load atau ganti cooling.",
  "hq.heat.cool": "Suhu terkendali.",
  "hq.heat.barAria": "Suhu rack {temp} derajat Celsius",
  "hq.power.barAria": "Beban daya {load} dari {capacity} kilowatt",

  "hq.breaker.title": "Breaker",
  "hq.breaker.on": "Nyala",
  "hq.breaker.off": "Mati",
  "hq.breaker.tripped": "Trip",
  "hq.breaker.aria": "Saklar breaker",
  "hq.breaker.tripHint":
    "Kurangin load atau upgrade daya, terus nyalain breaker lagi.",
  "hq.breaker.unsafeHint":
    "Masih nggak aman buat direset. Kurangin load atau dinginin rack dulu.",
  "hq.breaker.readyHint": "Siap direset.",

  "hq.cooling.fan": "Cooling kipas",
  "hq.cooling.crac": "Cooling CRAC",
  "hq.cooling.fanMeta": "k = 30 · murah, panas",
  "hq.cooling.cracMeta": "k = 18 · bikin rack dingin",
  "hq.cooling.upgrade": "Tambah CRAC",
  "hq.cooling.installed": "Terpasang",
  "hq.cooling.buyAria": "Tambah cooling CRAC seharga {price}",

  "hq.powerUpgrade.title": "Upgrade daya",
  "hq.powerUpgrade.meta": "Kapasitas 2.0 kW → 4.0 kW",
  "hq.powerUpgrade.button": "Upgrade daya",
  "hq.powerUpgrade.done": "4.0 kW terpasang",
  "hq.powerUpgrade.buyAria": "Upgrade kapasitas daya ke 4.0 kW seharga {price}",

  "hq.shop.title": "Toko GPU",
  "hq.shop.desc": "Tiap kartu makan satu dari empat slot rack.",
  "hq.shop.buy": "Beli",
  "hq.shop.buyAria": "Beli {gpu} seharga {price}",
  "hq.shop.specs": "{compute} compute · {kw} kW",
  "hq.shop.ownedCount": "{installed}/{slots} slot terpakai · {inventory} di inventory",

  "hq.reset": "Reset save",

  "data.quality": "Kualitas {quality}",
  "data.priceFree": "Gratis",
  "data.get": "Ambil dataset",
  "data.buy": "Beli dataset",
  "data.buyAria": "Beli {dataset} seharga {price}",
  "data.getAria": "Ambil {dataset} gratis",
  "data.owned": "Dimiliki",
  "data.reusable": "Bisa dipakai ulang tiap run",
  "data.desc.web": "Crawl web publik yang berantakan. Gratis, dan kelihatan.",
  "data.desc.curated": "Disaring, di-dedup, dan dilabeli manusia.",
  "data.desc.licensed": "Bersih, legal, dan mahal. Lift terbaik per run.",
  "data.name.web": "Web dump",
  "data.name.curated": "Curated",
  "data.name.licensed": "Licensed",

  "training.model.nano.name": "Nano",
  "training.model.nano.tag": "Kecil, cepat, dan ramah buat satu GPU.",
  "training.model.small.name": "Small",
  "training.model.small.tag": "Andalan. Butuh compute inference lebih banyak.",
  "training.model.medium.name": "Medium",
  "training.model.medium.tag": "Otak besar dengan beban serving berat.",
  "training.work": "{work} compute-day",
  "training.weight": "Beban inference ×{weight}",

  "training.setup.model": "Model",
  "training.setup.dataset": "Dataset",
  "training.setup.noDataset": "Lo butuh dataset dulu.",
  "training.setup.lockedHint": "Rilis {model} dulu",
  "training.setup.tierAria": "Pilih {model}",
  "training.setup.datasetAria": "Pakai {dataset}",
  "training.setup.modelLockedAria": "{model} terkunci. Rilis {requirement} dulu.",
  "training.setup.last": "Run terakhir",
  "training.setup.lastValue": "{model} · score {score}",

  "training.summary.title": "Ringkasan sebelum run",
  "training.summary.dataset": "Dataset",
  "training.summary.datasetValue": "{dataset} · kualitas {quality}",
  "training.summary.score": "Proyeksi score",
  "training.summary.scoreValue": "{low} – {high}",
  "training.summary.eta": "ETA dengan compute sekarang",
  "training.summary.etaValue": "{days} hari",
  "training.summary.etaUnavailable": "—",
  "training.summary.power": "Proyeksi biaya listrik",
  "training.summary.powerValue": "{value}",
  "training.summary.powerUnavailable": "—",
  "training.summary.speed": "Kecepatan training",
  "training.summary.speedValue": "{value} compute-day/hari",
  "training.summary.splitBoth":
    "Model live berbagi compute dengan inference, jadi ETA ini udah termasuk split-nya.",
  "training.summary.splitSolo":
    "Nggak ada model live: semua compute masuk ke training.",
  "training.summary.decisions":
    "Dua keputusan di tengah run bisa nambah +4 score dan nambah 10–15% kerja.",
  "training.summary.scoreNote":
    "Rentangnya mencakup swing acak ±3. Keputusan bisa nambah sampai +4 atau ngurangin sampai −6.",
  "training.summary.start": "Mulai training",
  "training.summary.noCompute":
    "Nggak ada compute. Nyalain GPU, tambah satu, atau reset breaker.",

  "training.active.title": "Training {model}",
  "training.active.distillTitle": "Distill mini",
  "training.active.distillDesc": "10% kerja training, tanpa keputusan.",
  "training.active.dataset": "{dataset} · kualitas {quality}",
  "training.active.work": "{done} / {total} compute-day",
  "training.active.eta": "ETA",
  "training.active.etaDays": "{days} hari",
  "training.active.etaUnavailable": "—",
  "training.active.speed": "Kecepatan",
  "training.active.speedValue": "{value} / hari",
  "training.active.loss": "Loss",
  "training.active.splitBoth":
    "Compute dibagi dengan inference. Geser slider buat ngubahnya.",
  "training.active.splitSolo": "Semua compute masuk ke training.",
  "training.active.noCompute": "Training mandek. Rack nggak punya compute.",
  "training.active.checkins":
    "Ada dua check-in terjadwal. Tiap check-in nge-pause game buat keputusan.",
  "training.active.chartAria": "Kurva loss training live",
  "training.active.paused":
    "Training di-pause buat keputusan. Jawab dialognya buat lanjut.",

  "decision.eyebrow": "Keputusan training {current} dari {total}",
  "decision.lossSpike.title": "Loss spike",
  "decision.lossSpike.desc":
    "Loss-nya lonjak. Rollback ke checkpoint terakhir, atau lanjut terus?",
  "decision.lossSpike.rollback": "Rollback",
  "decision.lossSpike.rollbackEffect": "+10% kerja. Tanpa risiko score.",
  "decision.lossSpike.continue": "Lanjut terus",
  "decision.lossSpike.continueEffect": "50% kemungkinan score −6.",
  "decision.dirtyData.title": "Ketemu data kotor",
  "decision.dirtyData.desc":
    "Ada batch yang kelihatan salah. Bersihin, atau biarin di campuran?",
  "decision.dirtyData.clean": "Bersihin",
  "decision.dirtyData.cleanEffect": "+15% kerja, +4 score.",
  "decision.dirtyData.ignore": "Abaikan",
  "decision.dirtyData.ignoreEffect": "Score −3.",

  "reveal.eyebrow": "Benchmark reveal",
  "reveal.title": "{model} selesai di-training.",
  "reveal.desc": "Ini score-nya.",
  "reveal.chat": "Chat",
  "reveal.code": "Code",
  "reveal.reasoning": "Reasoning",
  "reveal.overall": "Score keseluruhan",
  "reveal.cap":
    "Dengan score ini, {city} bisa melayani sekitar {users} user di paket gratis.",
  "reveal.continue": "Lanjut",
  "reveal.aria": "Benchmark reveal",

  "funding.eyebrow": "Offer investor",
  "funding.investor.preseed": "Angel pre-seed",
  "funding.investor.seed": "Dana seed",
  "funding.investor.a": "Dana Series A",
  "funding.investor.b": "Dana Series B",
  "funding.pitch.preseed":
    "“Gue dukung versi pertama. Tunjukin user-nya.”",
  "funding.pitch.seed":
    "“Orang udah bayar buat ini. Biar gue danain run berikutnya.”",
  "funding.pitch.a":
    "“Traksi lo nyata. Waktunya tuang bensin.”",
  "funding.pitch.b":
    "“Cek besar buat dorongan terakhir. Tunjukin frontier-nya.”",
  "funding.round.preseed": "Pre-seed",
  "funding.round.seed": "Seed",
  "funding.round.a": "Series A",
  "funding.round.b": "Series B",
  "funding.equityLine": "{pct}% equity",
  "funding.termsNote":
    "Lo jual {pct}% perusahaan. Porsi lo turun jadi sekitar {you}%.",
  "funding.kpi.title": "Janji ke board",
  "funding.kpi.users": "Capai {target} user",
  "funding.kpi.revenue": "Capai revenue {target}/hari",
  "funding.kpi.score": "Capai benchmark score {target}",
  "funding.kpi.deadline": "Dalam {days} hari setelah tanda tangan",
  "funding.kpi.current": "Hari ini: {current}",
  "funding.kpi.daysLeft": "Sisa {days} hari",
  "funding.kpi.hit": "Tercapai: board trust +15, cash round berikutnya +25%.",
  "funding.kpi.miss": "Meleset: board trust −20, round berikutnya down round.",
  "funding.accept": "Terima {amount}",
  "funding.decline": "Tolak",
  "funding.parked": "Lo tahan dulu. Offer ini kadaluarsa dalam {days} hari.",
  "funding.expiresToday": "Offer ini kadaluarsa hari ini.",
  "funding.leave": "Biarin",

  "models.live.badge": "Live",
  "models.ready.title": "Siap rilis",
  "models.ready.empty":
    "Belum ada yang nunggu. Training model dulu buat rilis di sini.",
  "models.ready.release": "Rilis gratis",
  "models.ready.releaseAria": "Rilis {model} gratis",
  "models.ready.note":
    "Paket Free, satu model live dalam satu waktu. Rilis bakal ngeganti model live lo. User tetap tinggal, dan cap-nya ganti ke model baru.",
  "models.stats.cap": "User / cap",
  "models.stats.capValue": "{users} / {cap}",
  "models.stats.weight": "Bobot inference",
  "models.stats.weightValue": "×{value}",
  "models.stats.demand": "Demand inference",
  "models.stats.demandValue": "{value} compute",
  "models.stats.latency": "Latency",
  "models.stats.latencyValue": "{ms} ms",
  "models.noLive":
    "Belum ada model live. Rilis model yang udah di-training buat mulai nambah user.",
  "models.migrate":
    "Migration dip: growth lebih lambat 10% selama {days} hari lagi.",
  "models.overload":
    "Demand inference lewat kapasitas. User kabur 3% per hari.",
  "models.addCompute": "Buka HQ",
  "models.roadmap.title": "Roadmap model",
  "models.roadmap.locked": "Terkunci",
  "models.roadmap.unlock": "Rilis {model} dulu",
  "models.roadmap.unlocked": "Terbuka",
  "models.roadmap.live": "Live",
  "models.roadmap.retired": "Pensiun",
  "models.roadmap.trained": "Siap",
  "models.categories": "Chat {chat} · Code {code} · Reasoning {reasoning}",
  "models.trainedOn": "Di-training pakai {dataset}",
  "models.ready.userCap": "Cap user {value}",
  "models.scoreLabel": "Score",

  "tutorial.skip": "Skip",
  "tutorial.disable": "Matikan tips",
  "tutorial.aria": "Tips tutorial",
  "tutorial.install": "Pasang GPU pertama lo.",
  "tutorial.data": "Model butuh makan. Ambil dataset.",
  "tutorial.train": "Mulai training.",
  "tutorial.release": "Rilis gratis dulu, cari user.",
  "tutorial.overload": "User lagi ngantre. Tambah compute.",
  "tutorial.overheat": "Rack lo kepanasan.",
  "tutorial.breaker":
    "Breaker trip. Kurangin load, terus nyalain lagi.",
  "tutorial.runway": "Cash tipis. Jangan sampai habis.",

  "goal.eyebrow": "Milestone 1 selesai",
  "goal.title": "8,000 user. Lo bikin sesuatu yang orang mau.",
  "goal.desc":
    "Lab lo naik dari satu GPU bekas jadi audiens beneran. Lanjut terus, atau mulai lab baru.",
  "goal.days": "Hari sampai 8,000",
  "goal.best": "Benchmark terbaik",
  "goal.models": "Model di-training",
  "goal.funding": "Funding didapat",
  "goal.cash": "Cash di tangan",
  "goal.keepPlaying": "Lanjut main",
  "goal.startNew": "Mulai lab baru",
  "goal.noScore": "—",

  "gameover.eyebrow": "Game over",
  "gameover.title": "Lampunya mati.",
  "gameover.desc":
    "Cash minus 10 hari berturut-turut, dan bridge loan udah kepakai. Lab lo bangkrut.",
  "gameover.days": "Hari bertahan",
  "gameover.best": "Benchmark terbaik",
  "gameover.users": "User di akhir",
  "gameover.restart": "Mulai lab baru",

  "reset.eyebrow": "Reset save",
  "reset.title": "Mulai ulang dari nol?",
  "reset.desc":
    "Ini ngehapus lab lo, progres tutorial, dan semua model yang udah di-training di browser ini.",
  "reset.confirm": "Reset semuanya",
  "reset.cancel": "Simpan lab gue",

  "map.aria": "Peta dunia",
  "map.hq": "HQ · {city}",
  "map.legendHq": "HQ",
  "map.legendUsers": "User",
  "map.openHqAria": "Buka headquarters di {city}",

  "hud.hype": "Hype",
  "hud.legendTraining": "Training",
  "hud.legendInference": "Inference",
  "hud.legendDemand": "Demand",
  "hud.hypeTitle": "Hype {hype}/100 · Growth ×{mult} · Turun 3/hari",
  "hud.bubble": "Bubble",
  "hud.announcementChip": "{model} · {days}h",
  "hud.announcementLate": "{model} · telat",
  "hud.announcementAria": "Pengumuman: {model} jatuh tempo dalam {days} hari.",
  "hud.announcementLateAria": "Pengumuman: {model} udah lewat hari yang dijanjiin.",
  "hud.disappointmentAria":
    "Kekecewaan: churn {pct}% di semua paket selama {days} hari lagi.",

  "nav.pricing": "Harga",
  "nav.leaderboard": "Leaderboard",

  "panel.pricing.title": "Harga",
  "panel.pricing.desc":
    "Atur harga dan limit. Pantau margin harian, bukan cuma user.",
  "panel.leaderboard.title": "Leaderboard",
  "panel.leaderboard.desc":
    "Lab rival plus lo, diurutkan pakai benchmark score terbaik.",

  "plan.free.name": "Free",
  "plan.plus.name": "Plus",
  "plan.pro.name": "Pro",
  "plan.api.name": "API",
  "plan.free.tag": "Mesin growth. Biaya jalaninnya mahal.",
  "plan.plus.tag": "Sensitif harga. Biaya bulanan kecil.",
  "plan.pro.tag": "Power user. Compute berat, harga lebih tinggi.",
  "plan.api.tag": "Developer. Bayar per token, butuh reliability.",
  "plan.users": "User",
  "plan.customers": "Customer",
  "plan.revenue": "Revenue / hari",
  "plan.computeCost": "Biaya compute / hari",
  "plan.margin": "Margin / hari",
  "plan.marginNegative": "Rugi",
  "plan.computeShare": "Porsi compute {pct}%",
  "plan.lockedBadge": "Terkunci",
  "plan.locked.plus": "Terbuka di {users} user.",
  "plan.locked.pro": "Terbuka di {users} user.",
  "plan.locked.api":
    "Butuh score flagship 40 atau lebih dan hype 30 atau lebih.",
  "plan.free.limit": "Limit pesan / hari",
  "plan.free.growthNote": "Growth ×{factor} · compute ×{factor}",
  "plan.plus.price": "Harga $/bulan",
  "plan.plus.limit": "Limit pesan / hari",
  "plan.pro.price": "Harga $/bulan",
  "plan.pro.limit": "Limit pesan / hari",
  "plan.pro.flagship": "Akses flagship",
  "plan.pro.flagshipOn": "Dilayani flagship.",
  "plan.pro.flagshipOff": "Dilayani model Free.",
  "plan.api.input": "Input $/1M token",
  "plan.api.output": "Output $/1M token",
  "plan.api.usage":
    "Tiap customer pakai 50k token input + 150k token output per hari.",
  "plan.api.reliability":
    "3+ hari di atas 90% utilisasi: customer API churn 10%/hari.",
  "plan.api.streak": "Streak load tinggi: {days} hari",
  "plan.inputAria": "Set {label}",
  "plan.serving.title": "Biaya serving Free",
  "plan.serving.now": "{value}/hari",
  "plan.serving.before": "Flagship: {value}/hari",
  "plan.serving.saved": "Mini hemat {value}/hari",
  "plan.serving.note":
    "Distill mini di Model buat nurunin biaya serving Free.",
  "plan.economy.total":
    "Revenue {revenue}/hari − compute {cost}/hari = {margin}/hari",

  "hype.title": "Hype",
  "hype.growth": "Growth ×{value}",
  "hype.decay": "Hype turun {n}/hari. Ini ngekaliin growth Free dan API.",
  "hype.bubble":
    "Hype bubble: growth ×1.25, tapi kekecewaan berikutnya menggandakan penalti churn.",
  "hype.teaser": "Kirim teaser",
  "hype.teaserMeta": "Biaya {cost} · Hype +{hype}",
  "hype.demoDay": "Bikin demo day",
  "hype.demoDayMeta": "Biaya {cost} · Hype +{hype} · Butuh model live",
  "hype.priceDropReady":
    "Promo turun harga siap: turunin harga Plus atau Pro buat +5 hype.",
  "hype.priceDropCooldown": "Promo turun harga dalam {days} hari.",
  "hype.announcement": "Pengumuman",
  "hype.announcementValue": "{model} · jatuh tempo hari {day}",
  "hype.announcementDays": "Sisa {days}h",
  "hype.announcementOverdue": "Telat",
  "hype.cancelAnnounce": "Batalin pengumuman",
  "hype.cancelWarn": "Batalin dihitung sebagai janji yang dilanggar.",
  "hype.disappointmentTitle": "Kekecewaan",
  "hype.disappointmentValue":
    "Churn {pct}% di semua paket · sisa {days} hari",
  "hype.trust": "Trust {value}",
  "hype.trustNote":
    "Trust nge-skala churn di semua paket: trust rendah naikin, trust tinggi nurunin.",

  "training.allocation.title": "Split compute",
  "training.allocation.share": "{pct}% training",
  "training.allocation.sliderAria": "Porsi compute buat training",
  "training.allocation.trainingEta": "ETA training",
  "training.allocation.trainingSpeed": "Kecepatan training",
  "training.allocation.inferenceCapacity": "Kapasitas inference",
  "training.allocation.demand": "Demand vs kapasitas",
  "training.allocation.demandValue": "{demand} / {capacity}",
  "training.allocation.overloaded": "User lagi ngantre.",
  "training.allocation.noLive":
    "Nggak ada model live: semua compute masuk ke training.",
  "training.allocation.noRun":
    "Nggak ada training run: semua compute masuk ke inference.",
  "training.allocation.zeroInference":
    "100% training: inference nggak dapat apa-apa. User bakal churn.",
  "training.allocation.zeroTraining": "0% training: run di-pause.",
  "training.allocation.etas": "{days} hari",
  "training.allocation.etaNone": "—",
  "training.announce.title": "Umumin model ini lebih awal",
  "training.announce.desc":
    "Janjiin tanggal: Hype +15 sekarang, +25 kalau rilis tepat waktu. Meleset dan user sadar.",
  "training.announce.button": "Umumin dalam {days}h",
  "training.announce.active":
    "Ngumumin {model} · jatuh tempo hari {day} (sisa {days})",
  "training.announce.cancel": "Batalin",

  "models.mini.name": "{model} Mini",
  "models.distill.button": "Distill mini",
  "models.distill.aria": "Distill mini dari {model}",
  "models.distill.cost":
    "10% kerja training · beban inference ×0.25 · score ×0.8",
  "models.distill.running": "Lagi distill mini…",
  "models.distill.needIdle": "Selesaiin dulu training run yang aktif.",
  "models.drain.title": "Drain compute idle",
  "models.drain.value": "{value} compute/hari hilang ke model idle",
  "models.drain.none": "Nggak ada model idle. Nggak ada yang makan compute.",
  "models.serving.title": "Serving paket Free",
  "models.serving.auto": "Auto ({model})",
  "models.serving.autoHint": "Auto pilih mini terbaik, kalau nggak ada pakai flagship.",
  "models.serving.use": "Layani Free",
  "models.serving.inUse": "Melayani Free",
  "models.serving.aria": "Layani Free pakai {model}",
  "models.serving.note": "Paket berbayar selalu pakai flagship.",
  "models.deprecated.badge": "Deprecated",
  "models.released.title": "Model yang udah rilis",
  "models.released.empty": "Belum ada apa-apa di sini.",
  "models.status.live": "Flagship",
  "models.status.retired": "Mantan flagship",
  "models.status.mini": "Mini",
  "models.flagshipServing": "Melayani semua paket berbayar",

  "leaderboard.title": "Lab",
  "leaderboard.playerRow": "{name} (lo)",
  "leaderboard.note":
    "Score rival bergerak sekitar ±2 per minggu dan lonjak waktu lab rilis model. Pantau news feed buat counter-play.",
  "leaderboard.reveal.eyebrow": "Leaderboard",
  "leaderboard.reveal.title": "{model} mendarat di #{rank}.",
  "leaderboard.reveal.desc": "Ini posisi lab lo di antara rival.",
  "leaderboard.reveal.topThree":
    "Tiga besar! Rilis model ini kasih Hype +10.",
  "leaderboard.reveal.outside": "Rilis buat ngambil posisi itu.",
  "leaderboard.reveal.previous": "Peringkat terakhir #{rank}",

  "tutorial.plus": "Waktunya narik duit.",
  "tutorial.pro": "Power user mau lebih. Buka Pro.",
  "tutorial.api": "Developer mau API.",
  "tutorial.contention": "Inference lagi rebutan sama training.",
  "tutorial.momentum": "Momentum gede. Umumin model berikutnya.",
  "tutorial.distill": "Model lama bisa dapet versi ringan.",

  "reveal.seeLeaderboard": "Lihat leaderboard",

  "tutorial.hire": "Lo nggak bisa sendirian.",
  "tutorial.incident": "Model lo bermasalah. Trust user turun.",
  "tutorial.flywheel": "User lo sekarang jadi dataset lo.",
  "tutorial.cloud": "Rack lo mepet? Sewa cloud compute.",
  "tutorial.region": "User di sana nunggu terlalu lama.",
  "tutorial.rival": "Ada yang baru aja nyalip lo.",
  "tutorial.poach": "Mereka lagi incar orang lo.",
  "tutorial.business": "Perusahaan mau seat. Buka Business.",
  "tutorial.enterprise": "Satu telepon, satu kontrak. Jangan dirusak.",
  "tutorial.funding":
    "Ada investor nawarin. Baca syaratnya baik-baik.",
  "tutorial.kpiMiss": "Janji lo meleset. Board sadar.",

  "staff.trust.title": "Trust",
  "staff.trust.value": "{value}/100",
  "staff.trust.churn": "Churn ×{value} di semua paket",
  "staff.trust.note":
    "Trust rendah naikin churn. Trust tinggi nurunin. Staf safety dan postmortem bisa balikin.",
  "staff.payroll": "Payroll",
  "staff.payrollValue": "{value}/hari",
  "staff.team": "Tim {count}/{cap}",
  "staff.safetyCoverage": "Cover safety {value}%",
  "staff.hiringFee": "Fee rekrut {fee} per hire",
  "staff.candidates.title": "Kandidat",
  "staff.candidates.refresh": "Kandidat baru tiap {days} hari",
  "staff.candidates.empty": "Belum ada kandidat. Yang baru datang tiap minggu.",
  "staff.candidate.quality": "Kualitas {value}",
  "staff.candidate.salary": "{value}/hari",
  "staff.candidate.hire": "Rekrut",
  "staff.candidate.hireAria": "Rekrut {role} dengan fee {fee}",

  "staff.candidate.capReached": "Tim udah penuh ({cap}).",
  "staff.candidate.noCash": "Butuh {fee} buat fee rekrut.",
  "staff.roster.title": "Tim lo",
  "staff.roster.empty": "Belum ada staf. Rekrut seseorang biar lab bisa tumbuh.",
  "staff.fire": "Pecat",
  "staff.fireAria": "Pecat {role}",
  "staff.quality": "Kualitas {value}",
  "staff.role.researcher": "Researcher",
  "staff.role.mlEngineer": "ML engineer",
  "staff.role.dataEngineer": "Data engineer",
  "staff.role.infra": "Infra / SRE",
  "staff.role.sales": "Sales",
  "staff.role.marketing": "Marketing",
  "staff.role.safety": "Safety",
  "staff.roleEffect.researcher": "+{value}% score model",
  "staff.roleEffect.mlEngineer": "+{value}% kecepatan training",
  "staff.roleEffect.dataEngineer": "+{value} kualitas data",
  "staff.roleEffect.infra": "−{value}°C suhu rack, outage lebih singkat (cap 2)",
  "staff.roleEffect.sales": "+{value}% growth customer API",
  "staff.roleEffect.marketing": "+{value}% growth user",
  "staff.roleEffect.safety": "−{value}% peluang insiden, −2 gap",
  "staff.trait.poachable": "Jago tapi gampang di-poach",
  "staff.trait.benchmarkHacker": "Benchmark hacker",
  "staff.trait.openSourceVeteran": "Open source veteran",
  "staff.trait.coaster": "Coaster",
  "staff.trait.nineNineSix": "9-9-6",
  "staff.traitDesc.poachable":
    "Efek +50%, gaji +30%. Rival bakal incar mereka.",
  "staff.traitDesc.benchmarkHacker":
    "+5 benchmark score, +3 gap tersembunyi di tiap model.",
  "staff.traitDesc.openSourceVeteran":
    "+10 hype tiap lo rilis open weights. Risiko poach −50%.",
  "staff.traitDesc.coaster": "Efek −30%, gaji murah.",
  "staff.traitDesc.nineNineSix":
    "Efek +30%, suhu rack +2°C.",

  "data.flywheel.title": "Momentum flywheel",
  "data.flywheel.bonus": "+{value} kualitas data di run berikutnya",
  "data.flywheel.optIn": "{pct}% opt-in · {users} user berbagi data",
  "data.flywheel.formula":
    "Trust naikin opt-in. Tiap 1,000 user yang opt-in nambah +1 kualitas data, maksimal +15.",
  "data.flywheel.forced": "Force collection",
  "data.flywheel.forcedDesc":
    "Opt-in jadi 100% dan flywheel ×2. Trust −0.5/hari dan peluang insiden +50% selama nyala.",
  "data.flywheel.forcedWarn":
    "Force collection nyala: flywheel lebih cepat, trust menetes, risiko insiden lebih tinggi.",

  "hq.cloud.title": "Sewa cloud",
  "hq.cloud.desc":
    "Sewa compute buat lonjakan. $15 per compute-day, bisa dibatalin kapan aja.",
  "hq.cloud.owned": "Compute milik sendiri",
  "hq.cloud.rented": "Disewa",
  "hq.cloud.cap": "Cap (2× milik sendiri)",
  "hq.cloud.cost": "Tagihan cloud {value}/hari",
  "hq.cloud.rent": "Sewa +1",
  "hq.cloud.rentAria": "Sewa satu cloud compute-day seharga 15 dolar per hari",
  "hq.cloud.cancel": "Batalin satu",
  "hq.cloud.cancelAll": "Batalin semua",
  "hq.cloud.latencyNote":
    "Inference yang dilayani cloud kena penalti latency +10%.",
  "hq.cloud.full": "Compute sewaan udah di cap 2× milik sendiri.",
  "hq.cloud.costNote":
    "Compute sendiri lebih murah jangka panjang. Sewa buat burst.",
  "hq.cloud.none": "Nggak ada cloud compute yang disewa.",

  "map.layerAria": "Layer peta",
  "map.layer.hq": "HQ",
  "map.layer.dc": "Data center",
  "map.layer.users": "User",
  "map.regionPinAria": "Data center {region}: {status}, {latency} ms",
  "map.regionStatus.red": "Latency merah",
  "map.regionStatus.green": "Latency OK",
  "map.regionStatus.hq": "HQ",
  "map.regionStatus.owned": "Data center",
  "map.regionStatus.rival": "Data center rival",
  "map.regionStatus.buy": "Beli data center",
  "map.regionHint": "Klik pin buat lihat atau beli data center.",
  "region.title": "Region",
  "region.tariff": "Grid $/kWh",
  "region.ambient": "Ambient °C",
  "region.market": "Pasar ×",
  "region.latencyValue": "{ms} ms",
  "region.users": "User di sini",
  "region.capacity": "Kapasitas lokal",
  "region.demand": "Demand lokal",
  "region.buy": "Beli data center",
  "region.buyAria": "Beli data center di {region} seharga {price}",
  "region.costNote":
    "$20,000 dasar + $5,000 buat satu rack siap pakai (4× T2, CRAC, 4 kW).",
  "region.bought": "Data center buka",
  "region.homeNote": "Rack HQ lo melayani region ini.",
  "region.redNote": "Nggak ada data center lokal: user di sini nunggu 2× lebih lama.",
  "region.redOverload": "Kapasitas lokal penuh. Tambah compute di sini.",
  "region.rivalNote":
    "Ada rival di sini. Growth lo di region ini 30% lebih lambat sampai lo bangun.",
  "region.noCash": "Butuh {price} cash.",
  "region.benefit":
    "Bangun di sini buat bikin latency hijau dan naikin growth dengan bonus berbobot pasar.",
  "region.close": "Tutup panel region",
  "region.rackSummary": "Rack: {compute} compute · {kw} kW · {temp}°C",
  "region.status.green": "Latency OK",
  "region.status.red": "Latency merah",

  "models.prerelease.title": "Cek sebelum rilis",
  "models.prerelease.benchmark": "Proyeksi benchmark",
  "models.prerelease.redteam": "Red team eval",
  "models.prerelease.cost":
    "Biaya {cost} (10% kerja training dalam bentuk compute)",
  "models.prerelease.run": "Jalanin red team eval",
  "models.prerelease.done": "Red team selesai",
  "models.prerelease.true": "Kemampuan asli",
  "models.prerelease.gap": "Gap tersembunyi {value}",
  "models.prerelease.hidden":
    "Tersembunyi. Jalanin red team eval atau rilis buta.",
  "models.prerelease.noCash": "Butuh {cost} cash.",
  "models.prerelease.safety": "Split safety pasca-training",
  "models.prerelease.safety.capability": "Kemampuan",
  "models.prerelease.safety.balanced": "Seimbang",
  "models.prerelease.safety.safety": "Safety dulu",
  "models.prerelease.safetyNote":
    "Safety lebih banyak nyusutin gap tersembunyi, sampai 0.2 poin.",
  "models.prerelease.note":
    "Benchmark itu score publik. Kemampuan asli yang nentuin insiden dan retensi.",

  "models.retire": "Pensiunkan",
  "models.retire.aria": "Pensiunkan {model}",
  "models.retire.title": "Pensiunkan {model}?",
  "models.retire.desc": "Mensienkan model ngehapus dia permanen. User sadar.",
  "models.retire.saves": "Hemat {value} compute/hari",
  "models.retire.savesNone": "Nggak hemat compute (memang nggak drain)",
  "models.retire.costTrust": "Trust −5",
  "models.retire.costChurn":
    "Churn 5% sekali di paket yang dilayani",
  "models.retire.costNoChurn": "Tanpa churn: belum pernah melayani paket",
  "models.retire.confirm": "Pensiunkan model",
  "models.retire.cancel": "Simpan model",
  "models.retire.needReassign":
    "Lagi melayani Free. Pasang model lain ke Free dulu.",

  "news.title": "Berita",
  "news.empty": "Masih tenang. Rival lagi ngawasi.",
  "news.day": "Hari {day}",
  "news.openAria": "Buka berita: {text}",
  "news.hook": "Buka counter-play",
  "news.release": "{lab} rilis model. Score {score}.",
  "news.release.passed": "{lab} nyalip lo dengan model {score}.",
  "news.priceCut":
    "{lab} motong harga {plan}. Konversi −{pct}% selama {days} hari.",
  "news.openDc": "{lab} buka data center di {region}.",
  "news.poach": "{lab} mau {role} lo. Gaji +30%.",
  "news.openWeights":
    "{lab} rilis open weights. Growth Free −{pct}% selama {days} hari.",

  "rival.dialog.eyebrow": "Langkah rival",
  "rival.close": "Tutup",
  "rival.contract": "Kontrak: sisa {days} hari",
  "rival.release.title": "{lab} rilis model",
  "rival.release.desc":
    "{lab} dapet score {score} di benchmark. Umumin atau rilis lebih cepat buat jawab.",
  "rival.release.openTraining": "Buka Training",
  "rival.release.ride": "Biarin",
  "rival.price.title": "{lab} motong harga {plan}",
  "rival.price.desc":
    "Offer {plan} mereka sekarang lebih murah. Konversi −{pct}% selama {days} hari kalau lo nggak samain.",
  "rival.price.match": "Samain harga (−{pct}% selama {days} hari)",
  "rival.price.hold": "Tahan harga",
  "rival.price.matched":
    "Lo samain. Margin lebih rendah selama {days} hari lagi.",
  "rival.price.held": "Lo tahan. Konversi turun selama {days} hari lagi.",
  "rival.price.expired": "Price war ini udah selesai.",
  "rival.openDc.title": "{lab} buka data center di {region}",
  "rival.openDc.desc":
    "Growth lo di {region} lebih lambat sampai lo bangun di sana.",
  "rival.openDc.open": "Buka region di peta",
  "rival.openDc.ignore": "Nanti aja",
  "rival.openDc.answered":
    "Lo udah punya data center di sana. Ancamannya udah dijawab.",
  "rival.poach.title": "{lab} mau {role} lo",
  "rival.poach.desc":
    "Mereka nawarin {salary}/hari. Samain buat nahan mereka, tapi moral makan 5% dari efeknya.",
  "rival.poach.current": "Gaji sekarang {salary}/hari",
  "rival.poach.match": "Samain {salary}/hari",
  "rival.poach.lose": "Lepasin",
  "rival.poach.gone": "Offer ini udah selesai.",
  "rival.weights.title": "{lab} rilis open weights",
  "rival.weights.desc":
    "Hype −10 dan growth Free −{pct}% selama {days} hari selama gelombangnya jalan.",
  "rival.weights.ship":
    "Rilis open weights lo sendiri (+10 trust, +10 hype)",
  "rival.weights.ride": "Biarin",
  "rival.weights.expired": "Gelombang open-weights ini udah lewat.",
  "rival.plan.plus": "Plus",
  "rival.plan.pro": "Pro",
  "rival.plan.api": "API",

  "incident.eyebrow": "Insiden",
  "incident.title.jailbreak": "Jailbreak viral",
  "incident.desc.jailbreak":
    "User berhasil bikin model ngomong hal yang nggak seharusnya. Trust −10, user Free −5%.",
  "incident.title.hallucination": "Halusinasi parah",
  "incident.desc.hallucination":
    "Model ngarang saran berbahaya. Trust −10.",
  "incident.title.lawsuit": "Gugatan data",
  "incident.desc.lawsuit":
    "Pemegang hak nuntut soal data training. Trust −15, denda $5,000.",
  "incident.title.outage": "Outage",
  "incident.desc.outage":
    "Model down selama {hours} jam. Trust −{trust}.",
  "incident.postmortem": "Publikasi postmortem",
  "incident.postmortemEffect":
    "Trust balik +5, biaya $1,000, hype −5",
  "incident.deny": "Bantah",
  "incident.denyEffect":
    "30% kemungkinan ceritanya bocor: trust −10 lagi",

  "plan.priceWar.matched":
    "Price war: harga −{pct}% selama {days} hari lagi.",
  "plan.priceWar.unmatched":
    "Price war: konversi −{pct}% selama {days} hari lagi.",

  "hud.burnTitle":
    "Net/hari termasuk payroll {payroll}/hari dan sewa cloud {cloud}/hari.",
  "hud.payrollChip": "Payroll {value}/h",
  "hud.equity": "Lo",
  "hud.equityValue": "{pct}%",
  "hud.equityTitle": "Lo punya {pct}% perusahaan.",

  "stage.garage": "Garage lab",
  "stage.startup": "Startup",
  "stage.scaleUp": "Scale-up",
  "stage.frontier": "Frontier lab",
  "stage.ipo": "Perusahaan publik",

  "nav.funding": "Funding",
  "panel.funding.title": "Funding",
  "panel.funding.desc":
    "Round, janji ke board, equity, dan jalan menuju IPO.",
  "funding.panel.equity": "Porsi lo",
  "funding.panel.board": "Board trust",
  "funding.panel.valuation": "Valuasi",
  "funding.panel.stage": "Stage",
  "funding.panel.round": "Round sekarang",
  "funding.panel.allRounds": "Semua round funding udah ditutup.",
  "funding.panel.noOffer":
    "Nggak ada offer di meja. Tunggu milestone, atau pitch lebih awal.",
  "funding.panel.pitch": "Pitch lebih awal",
  "funding.panel.pitchNote":
    "Duit awal lebih kecil: cash × 0.8, equity yang diminta × 1.25.",
  "funding.panel.pitchAria": "Pitch round sekarang lebih awal",
  "funding.panel.activeKpi": "Janji aktif",
  "funding.panel.kpiHit": "Janji ditepati.",
  "funding.panel.kpiMiss": "Janji meleset.",
  "funding.panel.history": "Round yang ditutup",
  "funding.panel.historyRow": "{round} · {amount} · {pct}% equity",
  "funding.panel.ipoTitle": "IPO",
  "funding.panel.ipoValuation": "Valuasi ≥ {target}",
  "funding.panel.ipoRevenue": "Revenue harian ≥ {target}",
  "funding.panel.ipoTrust": "Trust ≥ {target}",
  "funding.panel.ipoMood":
    "Market mood ×{mood} · raise sekitar {amount}",
  "funding.panel.ipoButton": "Go public",
  "funding.panel.ipoReady":
    "Siap kapan aja. Raise-nya goyang ±30% ikut market mood.",
  "funding.panel.ipoLocked": "Penuhin ketiga target buat go public.",
  "funding.panel.ipoDone": "Lo sekarang perusahaan publik.",
  "funding.panel.ipoSandbox": "Lab yang diakuisisi nggak bisa go public.",

  "plan.business.name": "Business",
  "plan.business.tag": "Tim beli seat. Dipandu sales, churn rendah.",
  "plan.business.price": "Harga per seat / bulan",
  "plan.business.seats": "Seat",
  "plan.business.growth":
    "Growth seat {growth}/hari dari tim Sales dan trust lo (×{mult} dari compute Free, 4× per seat).",
  "plan.business.locked":
    "Tersembunyi sampai lo rekrut satu staf Sales dan capai 3,000 user.",
  "plan.enterprise.name": "Enterprise",
  "plan.enterprise.tag":
    "Kontrak hasil negosiasi. Margin tertinggi, tersedia private deployment.",
  "plan.enterprise.locked":
    "Tersembunyi sampai trust ≥ 70 dan dua staf Sales.",
  "plan.enterprise.contracts": "Kontrak",
  "plan.enterprise.revenue": "Revenue / hari",
  "plan.enterprise.cost": "Biaya compute / hari",
  "plan.enterprise.margin": "Margin / hari",
  "plan.enterprise.reserved": "Compute khusus",
  "plan.enterprise.reservedValue": "{value} compute",
  "plan.enterprise.none":
    "Belum ada kontrak. Prospek datang kalau lo udah memenuhi syarat.",
  "plan.enterprise.daysLeft": "Sisa {days}h",
  "plan.enterprise.renewed": "Diperpanjang",
  "plan.enterprise.private": "Private deploy",
  "plan.enterprise.churnNote":
    "Trust di bawah 65 batalin perpanjangan. Trust di bawah 70 berisiko churn.",

  "prospect.eyebrow": "Prospek Enterprise",
  "prospect.title": "{client} mau kontrak",
  "prospect.desc":
    "Sembilan puluh hari. {value} buat termin pertama. Mereka bisa cabut kalau lo kemahalan.",
  "prospect.offer": "Offer",
  "prospect.private": "Private deployment",
  "prospect.privateNote":
    "+40% nilai kontrak. Makan {compute} compute-day, di luar pool bersama.",
  "prospect.counter": "Counter +{pct}%",
  "prospect.counterRisk": "{chance}% kemungkinan mereka cabut.",
  "prospect.accept": "Tanda tangan {value}",
  "prospect.decline": "Tolak",
  "prospect.daily": "Bayar {value}/hari selama {days} hari.",
  "prospect.terms":
    "Otomatis diperpanjang sekali di 80% kalau trust tetap ≥ 65, habis itu harus nego ulang.",

  "world.eyebrow": "World event",
  "world.chip.title": "Kelangkaan chip",
  "world.chip.desc":
    "Harga GPU +{pct}% selama {days} hari. Beli lebih awal, sewa cloud, atau tunggu.",
  "world.chip.stockUp": "Stock up: beli satu T2 seharga {price}",
  "world.chip.rideOut": "Biarin",
  "world.export.title": "Kontrol ekspor",
  "world.export.desc":
    "Chip T4 dan T5 diblokir di {region} selama {days} hari. Diversifikasi region atau turunin rencana lo.",
  "world.export.ack": "Biarin",
  "world.export.note": "T4 dan T5 nggak bisa dibeli selama kontrol berlaku.",
  "world.heat.title": "Gelombang panas",
  "world.heat.desc":
    "Ambient +{bonus}°C di {regions} selama {days} hari. Throttle satu GPU, beli cooling, atau geser load.",
  "world.heat.throttle": "Throttle satu GPU",
  "world.heat.rideOut": "Biarin",
  "world.lawsuit.title": "Gugatan data",
  "world.lawsuit.desc":
    "Data web-crawl lo melatih model yang live. Trust −{trust}. Damai {fine}, atau lawan buat peluang 50/50 dapat +5 trust.",
  "world.lawsuit.settle": "Damai {fine}",
  "world.lawsuit.fight": "Lawan di pengadilan",
  "world.lawsuit.risk":
    "50% menang: +5 trust, tanpa denda · 50% kalah: bayar {fine}",
  "world.outage.title": "Grid outage",
  "world.outage.desc":
    "{region} offline selama {days} hari. Pilih apa yang kena dampaknya.",
  "world.outage.free": "Korbankan Free",
  "world.outage.freeNote": "Growth Free berhenti selama outage.",
  "world.outage.api": "Korbankan API",
  "world.outage.apiNote": "Customer API churn 20% sekali.",
  "world.chip.label": "Harga chip +{pct}% · sisa {days}h",
  "world.export.label": "Kontrol ekspor · sisa {days}h",
  "world.heat.label": "Gelombang panas +{bonus}°C · sisa {days}h",
  "world.outage.label": "Grid outage · sisa {days}h",

  "coup.eyebrow": "Kudeta board",
  "coup.title": "Board udah ilang kepercayaan",
  "coup.desc":
    "Board trust {trust}. Board mau ambil alih kendali. Pilih cara lo jawab.",
  "coup.stepAside": "Mundur",
  "coup.stepAsideNote":
    "Kehilangan kendali selama {days} hari. Lab jalan aman: slider di 50%, tanpa pengumuman. Habis itu lo balik dengan trust {trust}.",
  "coup.promise": "Janjiin target",
  "coup.promiseNote":
    "KPI berat: {kpi} dalam {days} hari. Tercapai: trust {hit}. Meleset: cuma dapat tawaran akuisisi paksa.",
  "coup.fight": "Lawan",
  "coup.fightNote":
    "{chance}% peluang menang. Menang: trust {win}. Kalah: tawaran akuisisi paksa.",
  "coup.kpi.users": "capai {target} user",
  "coup.kpi.revenue": "capai revenue {target}/hari",
  "coup.kpi.score": "capai benchmark score {target}",

  "acquisition.eyebrow": "Tawaran akuisisi",
  "acquisition.title": "{buyer} nawar beli lab lo",
  "acquisition.buyer": "Pembeli strategis",
  "acquisition.desc":
    "Cash out {amount} dan lanjut main sebagai sandbox. Ending-nya bakal “Safe”, bukan yang terbaik.",
  "acquisition.descForced":
    "Board maksa offer ini. Cash out {amount} dan lanjut main sebagai sandbox, atau tolak dan terus lawan.",
  "acquisition.accept": "Terima {amount}",
  "acquisition.refuse": "Tolak dan terus lawan",

  "ending.eyebrow": "Ending",
  "ending.title.smartest": "Lab paling pintar di dunia",
  "ending.desc.smartest":
    "Flagship lo ada di puncak leaderboard. Benchmark nunduk ke lo.",
  "ending.title.profitable": "Lab paling cuan",
  "ending.desc.profitable":
    "Biaya tipis, margin tebal. Pasar ngajarin disiplin lo.",
  "ending.title.trusted": "Lab paling dipercaya",
  "ending.desc.trusted":
    "Safety duluan, dan kebayar. Enterprise dan user percaya kunci ke lo.",
  "ending.title.safe": "Safe",
  "ending.desc.safe":
    "Lo jual lab-nya. Bukan ending terbaik, tapi nggak ada yang pulang tangan kosong.",
  "ending.stats.models": "Model dirilis",
  "ending.stats.peakUsers": "User puncak",
  "ending.stats.revenue": "Total revenue",
  "ending.stats.incidents": "Insiden",
  "ending.stats.days": "Hari",
  "ending.stats.equity": "Equity lo",
  "ending.stats.raised": "IPO raise",
  "ending.continue": "Lanjut main",
  "ending.sandbox":
    "Mode sandbox: pasar sepenuhnya milik lo. Nggak ada ending lagi.",

  "ppa.title": "Nuklir PPA",
  "ppa.locked": "Terbuka di stage Frontier lab.",
  "ppa.desc":
    "{cost} · pembangunan {days} hari · tarif listrik × {factor} di semua data center, selamanya. Ini juga buka chip T5.",
  "ppa.start": "Mulai PPA {cost}",
  "ppa.needCash": "Butuh cash {cost}.",
  "ppa.building": "Dibangun. Siap di hari {day}.",
  "ppa.active": "Aktif. Listrik murah selamanya.",
  "ppa.bill": "Tagihan listrik {current}/hari → {after}/hari dengan PPA.",
  "ppa.t5Locked": "Butuh PPA aktif",
  "ppa.badge": "PPA",

  "gpu.t3.name": "T3 datacenter",
  "gpu.t3.tag": "Compute serius per slot.",
  "gpu.t4.name": "T4 rack cluster",
  "gpu.t4.tag": "Padat, efisien, mahal.",
  "gpu.t5.name": "T5 chip custom",
  "gpu.t5.tag": "Butuh PPA. Compute gede per kW.",
  "gpu.blockedExport": "Diblokir kontrol ekspor",

  "news.world.chipShortage":
    "Kelangkaan chip: harga GPU +{pct}% selama {days} hari.",
  "news.world.exportControls":
    "Kontrol ekspor: T4 dan T5 diblokir di {region} selama {days} hari.",
  "news.world.heatWave":
    "Gelombang panas: +{bonus}°C di {region} selama {days} hari.",
  "news.world.dataLawsuit":
    "Gugatan data atas data training web-crawl. Denda sampai {fine}.",
  "news.world.gridOutage":
    "Grid outage: {region} offline selama {days} hari.",
  "news.stage": "Lab lo sekarang {stage}.",
  "news.ipo": "Lo gebrak lonceng. IPO dapat {amount}.",
  "news.ppa": "Nuklir PPA aktif. Listrik murah buat semua rack.",
  "news.coup": "Board bergerak melawan founder.",
  "news.world.eyebrow": "Dunia",

  "lang.label": "Bahasa",
  "lang.en": "English",
  "lang.id": "Bahasa Indonesia",
  "lang.aria": "Ganti bahasa",
};
