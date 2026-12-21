import type { NoticeKey } from "../game/types";

const notices = {
  "notice.loan.bridge":
    "Bank bridge loan approved: $10,000. Do not go negative again.",
  "notice.loan.gameOver": "The bank pulled the plug. Your lab is bankrupt.",
  "notice.release.first":
    "Your model is live. Users can now sign up for free.",
  "notice.release.migrate":
    "Users are moving to the new model. Growth dips 10% for 2 days.",
  "notice.funding.accepted": "Investor cash is in.",
  "notice.funding.declined": "Offer parked. It expires in {days} days.",
  "notice.funding.expired": "The investor walked. The offer expired.",
  "notice.training.completed":
    "Training finished. The benchmark reveal is ready.",
  "notice.decision.rollback":
    "Rolled back to the checkpoint. Training work +{percent}%.",
  "notice.decision.continueSafe":
    "You pushed through the spike. No score lost.",
  "notice.decision.continueHit": "The spike hurt the weights. Score −{penalty}.",
  "notice.decision.clean":
    "Data cleaned. Training work +{percent}%, score +{bonus}.",
  "notice.decision.ignore": "Dirty data stayed in. Score −{penalty}.",
  "notice.power.breakerTripped":
    "Breaker tripped. Shed load or upgrade power, then flip it back on.",
  "notice.power.breakerReset": "Breaker back on. Compute is flowing.",
  "notice.power.switchedOff": "Breaker switched off. Compute is stopped.",
  "notice.power.upgraded":
    "Power capacity upgraded. Flip the breaker if it tripped.",
  "notice.cooling.cracInstalled": "CRAC installed. The rack runs cooler.",
  "notice.heat.shutdown":
    "Rack shut down: it hit 95°C. Remove load or change cooling.",
  "notice.heat.recovered": "Rack cooled. Shutdown cleared.",
  "notice.goal.reached": "8,000 users. Milestone 1 complete.",
  "notice.hype.teaser": "Teaser is out. Hype +{hype}.",
  "notice.hype.demoDay": "Demo day packed the room. Hype +{hype}.",
  "notice.hype.announced": "Date promised. Hype +{hype}. Ship on time to keep it.",
  "notice.hype.onTime": "You shipped on time. Hype +{hype}.",
  "notice.hype.disappointment": "Overpromised. Users noticed.",
  "notice.hype.priceDrop": "Price drop announced. Hype +{hype}.",
  "notice.hype.topThree": "Top three on the leaderboard. Hype +{hype}.",
  "notice.distill.started": "Distilling a mini version. It runs as a training job.",
  "notice.distill.completed":
    "Mini model ready. Assign it to Free to cut serving cost.",
  "notice.models.deprecated":
    "Model deprecated. Its compute drain is gone.",
  "notice.models.deprecateChurn":
    "Model deprecated. Free switched models and churned 5% once.",
  "notice.models.servingChanged": "Free-tier serving model changed.",
  "notice.leaderboard.unlocked":
    "ClosedAI shipped a new model. The leaderboard is live.",
  "notice.staff.hired":
    "New hire on board. Salary {salary}/day, recruiting fee {fee}.",
  "notice.staff.fired": "Team member let go. Payroll is lower.",
  "notice.staff.poachMatched":
    "Counter-offer accepted. Salary is now {salary}/day, effect −{pct}%.",
  "notice.staff.poached":
    "A rival poached a team member. Their effect is gone.",
  "notice.incident.triggered":
    "Incident! Your model messed up. Respond before users lose more trust.",
  "notice.incident.postmortem":
    "Postmortem published. Cost {cost}, trust +{trust}, hype −5.",
  "notice.incident.denied": "No comment. The story did not leak.",
  "notice.incident.leak": "The cover-up leaked. Trust −{trust} more.",
  "notice.cloud.rented":
    "Rented {units} cloud compute-day(s). Cloud bill now {cost}/day.",
  "notice.cloud.canceled":
    "Cloud rental reduced. Cloud bill now {cost}/day.",
  "notice.regions.dcBuilt":
    "Data center built for {cost}. Local users now get low latency.",
  "notice.rivals.release": "{lab} shipped a new model. Score {score}.",
  "notice.rivals.passedYou":
    "{lab} passed you with a {score} model. Hype −{hype}.",
  "notice.rivals.priceCut":
    "{lab} cut {segment} prices. Conversion −{pct}% for {days} days.",
  "notice.rivals.priceMatched":
    "Price matched. {pct}% lower for {days} days.",
  "notice.rivals.priceHeld":
    "You held your price. Conversion takes the hit.",
  "notice.rivals.poach":
    "{lab} wants one of your people. Offered salary {salary}/day.",
  "notice.rivals.openDc":
    "{lab} opened a data center. Your growth there slows until you answer.",
  "notice.rivals.openWeights":
    "{lab} released open weights. Hype −10, Free growth −{pct}% for {days} days.",
  "notice.rivals.weightsShipped":
    "You shipped open weights. Trust +{trust}, Hype +{hype}.",
  "notice.redteam.done":
    "Red team eval done for {cost}. True capability revealed. Gap {gap}.",
  "notice.funding.pitched":
    "You pitched early. Smaller check, more equity.",
  "notice.funding.kpiHit":
    "Promise kept. Board trust +{trust}, next round cash +25%.",
  "notice.funding.kpiMiss":
    "Promise missed. Board trust −{trust}. Next round is a down round.",
  "notice.funding.ipo": "You rang the bell. IPO raised {amount}.",
  "notice.enterprise.signed":
    "{client} signed a contract worth {value}.",
  "notice.enterprise.walked":
    "{client} walked away. Your +{pct}% counter was too greedy.",
  "notice.enterprise.declined": "You declined {client}.",
  "notice.enterprise.renewed":
    "{client} renewed at 80% of the original rate.",
  "notice.enterprise.ended":
    "{client} contract ended. They may renegotiate later.",
  "notice.enterprise.voided":
    "{client} voided the renewal. Trust was too low.",
  "notice.enterprise.churned":
    "{client} churned. Trust was too low.",
  "notice.business.unlocked":
    "Business is open. Companies can buy seats.",
  "notice.world.chipShortage":
    "Chip shortage: GPU prices +{pct}% for {days} days.",
  "notice.world.exportControls":
    "Export controls: T4 and T5 chips are blocked in {region} for {days} days.",
  "notice.world.heatWave":
    "Heat wave: ambient +{bonus}°C for {days} days.",
  "notice.world.dataLawsuit":
    "Data lawsuit over web-crawl data. Trust −{trust}. Fine up to {fine}.",
  "notice.world.gridOutage":
    "{region} is offline for {days} days. Choose what to sacrifice.",
  "notice.world.chipOver":
    "Chip shortage is over. GPU prices are back to normal.",
  "notice.world.exportOver":
    "Export controls lifted. T4 and T5 are buyable again.",
  "notice.world.heatWaveOver":
    "Heat wave is over. Ambient temperatures are back to normal.",
  "notice.world.lawsuitWon":
    "You won in court. Trust +{trust}, no fine.",
  "notice.world.lawsuitLost": "You lost in court. Fine {fine} paid.",
  "notice.world.lawsuitSettled": "You settled the lawsuit for {fine}.",
  "notice.world.stockUp":
    "Bought one T2 at the shortage price of {price}.",
  "notice.world.throttled": "One GPU switched off to cut the heat.",
  "notice.board.coup":
    "The board has lost faith and moves to take control.",
  "notice.board.stepAside":
    "You stepped aside. The lab runs safe for {days} days.",
  "notice.board.stepAsideDone":
    "You are back in control. Board trust resets to 45.",
  "notice.board.promise":
    "You promised the board a hard target in {days} days.",
  "notice.board.promiseHit":
    "Promise kept. The board backs you again.",
  "notice.board.promiseMiss":
    "Promise missed. The board forces a sale.",
  "notice.board.fightWon":
    "You won the board vote. Board trust is 55.",
  "notice.board.fightLost":
    "You lost the board vote. A forced acquisition offer is on the table.",
  "notice.board.disappointment":
    "The board noticed the disappointment. Board trust −{trust}.",
  "notice.acquisition.offer":
    "An acquisition offer is on the table: {amount}.",
  "notice.acquisition.accepted":
    "You sold the lab for {amount}. Sandbox mode is on.",
  "notice.acquisition.refused":
    "You refused the acquisition. Back to work.",
  "notice.ppa.started":
    "Nuclear PPA construction started. Power gets cheap in {days} days.",
  "notice.ppa.complete":
    "Nuclear PPA is live. Power tariff × 0.3 in every data center.",
  "notice.stage.up": "Your lab moved up a stage.",
  "notice.funding.negotiated": "Offer improved: {amount}.",
  "notice.funding.walkedAway":
    "The investor walked away. The offer is gone.",
  "notice.opportunity.accepted": "Opportunity accepted.",
  "notice.opportunity.declined": "Opportunity declined.",
  "notice.opportunity.expired": "The opportunity expired.",
  "notice.research.unlocked": "New research unlocked.",
} as const satisfies Record<`notice.${NoticeKey}`, string>;

const messages = {
  "meta.title": "Build An AI",
  "meta.description":
    "Run your own AI lab: install GPUs, train models, release them free, and grow to 8,000 users.",

  "app.name": "Build An AI",
  "boot.loading": "Waking up the lab…",

  "common.close": "Close",
  "common.back": "Back",
  "common.roll": "Roll",
  "common.unitDaysShort": "{n}d",
  "common.unitInfinite": "∞",

  "onboarding.step": "Step {current} of {total}",
  "onboarding.eyebrow": "Set up your lab",
  "onboarding.next": "Next",
  "onboarding.logo.preview": "Logo preview",

  "onboarding.company.title": "Name your lab.",
  "onboarding.company.desc":
    "Short and sharp. Roll a new name, or lock one half and reroll the other.",
  "onboarding.company.label": "Company name",
  "onboarding.company.placeholder": "Nusa Labs",
  "onboarding.company.prefix": "Prefix",
  "onboarding.company.suffix": "Suffix",
  "onboarding.company.lockPrefix": "Lock prefix",
  "onboarding.company.unlockPrefix": "Unlock prefix",
  "onboarding.company.lockSuffix": "Lock suffix",
  "onboarding.company.unlockSuffix": "Unlock suffix",
  "onboarding.company.rollHint": "Unlock at least one half to roll.",
  "onboarding.company.empty": "Give your lab a name first.",
  "onboarding.company.rollAria": "Roll a new company name",

  "onboarding.logo.title": "Pick a mark.",
  "onboarding.logo.desc":
    "Shape, icon, color. The accent color paints the whole game.",
  "onboarding.logo.shape": "Shape",
  "onboarding.logo.color": "Accent color",
  "onboarding.logo.icon": "Icon",
  "onboarding.logo.rollAria": "Roll a new logo",
  "shape.square": "Square",
  "shape.circle": "Circle",
  "shape.hexagon": "Hexagon",
  "color.ember": "Ember",
  "color.amber": "Amber",
  "color.lime": "Lime",
  "color.mint": "Mint",
  "color.sky": "Sky",
  "color.iris": "Iris",
  "logo.icon.cpu": "Chip",
  "logo.icon.brain": "Brain",
  "logo.icon.robot": "Robot",
  "logo.icon.rocket": "Rocket",
  "logo.icon.atom": "Atom",
  "logo.icon.circuitry": "Circuit",
  "logo.icon.hardDrives": "Drives",
  "logo.icon.lightning": "Bolt",
  "logo.icon.graph": "Graph",
  "logo.icon.cube": "Cube",
  "logo.icon.planet": "Planet",
  "logo.icon.flask": "Flask",

  "onboarding.continent.title": "Choose a continent.",
  "onboarding.continent.desc":
    "Click the map. The view zooms in so you can pick an HQ city.",
  "onboarding.continent.label": "Regions",
  "onboarding.continent.pick": "Pick a continent to continue.",
  "onboarding.continent.next": "Choose a city",
  "continent.asia": "Asia",
  "continent.north-america": "North America",
  "continent.europe": "Europe",
  "continent.south-america": "South America",
  "continent.africa": "Africa",
  "continent.middle-east": "Middle East",
  "continent.oceania": "Oceania",

  "onboarding.city.title": "Where do you plug in?",
  "onboarding.city.desc":
    "Power, rent, heat, and market size differ. Pick the trade-off you can live with.",
  "onboarding.city.compare": "Compare cities",
  "onboarding.city.col.city": "City",
  "onboarding.city.col.grid": "Grid $/kWh",
  "onboarding.city.col.rent": "Rent $/day",
  "onboarding.city.col.ambient": "Ambient °C",
  "onboarding.city.col.market": "Market ×",
  "onboarding.city.mapHint": "Click a pin or a row.",
  "onboarding.city.confirm": "Set up HQ in {city}",
  "onboarding.city.selectedAria": "Select {city} as HQ",
  "onboarding.city.pinAria": "Pick {city}",

  "hud.cash": "Cash",
  "hud.runway": "Runway",
  "hud.net": "Net / day",
  "hud.compute": "Compute",
  "hud.users": "Users",
  "hud.day": "Date",
  "hud.inference": "Inference",
  "hud.noLiveModel": "No live model",
  "hud.utilization": "{demand} / {capacity}",
  "hud.overloaded": "Queued",
  "hud.latency": "{ms} ms",
  "hud.splitBoth": "Split: {training}% training · {inference}% inference",
  "hud.splitTrainingOnly": "100% to training",
  "hud.splitInferenceOnly": "100% to inference",
  "hud.runwayTitle": "Days of cash left at today's burn.",
  "hud.netValue": "{value}/day",
  "hud.pause": "Pause",
  "hud.resume": "Resume",
  "hud.spaceHint": "Space toggles pause",
  "hud.speed": "Speed",
  "hud.speed.x1": "1×",
  "hud.speed.x2": "2×",
  "hud.speed.x4": "4×",
  "hud.speedAria": "Set speed to {speed}",
  "hud.fundingChip": "Offer",
  "hud.parkedOfferAria": "Parked investor offer. {days} days left.",
  "hud.utilAria": "Inference utilization: {pct} percent",

  "nav.hq": "HQ",
  "nav.data": "Data",
  "nav.training": "Training",
  "nav.models": "Models",
  "nav.staff": "Staff",
  "nav.primaryAria": "Lab sections",
  "nav.reset": "Reset save",

  "panel.hq.title": "Headquarters",
  "panel.hq.desc": "One rack. Four slots. Keep it cool and under power.",
  "panel.data.title": "Datasets",
  "panel.data.desc":
    "Own a dataset to train. Better data lifts every model score. Datasets are reusable.",
  "panel.training.title": "Training",
  "panel.training.desc":
    "Pick a model and a dataset. You will see the score range and ETA before you commit.",
  "panel.models.title": "Models",
  "panel.models.desc":
    "Trained models wait here. Release one free to put it live.",
  "panel.staff.title": "Team",
  "panel.staff.desc":
    "Hire specialists, watch payroll, and keep trust alive.",

  "hq.rent": "Rent",
  "hq.tariff": "Grid",
  "hq.ambient": "Ambient",
  "hq.market": "Market",
  "hq.rentValue": "{value}/day",
  "hq.tariffValue": "${value}/kWh",
  "hq.ambientValue": "{value}°C",
  "hq.marketValue": "×{value}",

  "hq.rack.title": "Rack",
  "hq.rack.slot": "Slot {n}",
  "hq.rack.empty": "Empty slot",
  "hq.rack.specs": "{compute} compute · {kw} kW",
  "hq.rack.toggleOn": "Turn on",
  "hq.rack.toggleOff": "Turn off",
  "hq.rack.toggleAria": "Turn {state} {gpu} in slot {slot}",
  "hq.rack.uninstall": "Move to inventory",
  "hq.rack.uninstallAria": "Uninstall {gpu} from slot {slot}",
  "hq.rack.inventory": "Inventory",
  "hq.rack.inventoryEmpty": "No spare GPUs. Buy one in the shop.",
  "hq.rack.install": "Install",
  "hq.rack.installAria": "Install {gpu}",
  "hq.rack.computeSummary": "{value} effective compute",
  "hq.rack.computeRaw": "raw {value}",

  "gpu.t1.name": "T1 ex-gaming",
  "gpu.t1.short": "T1",
  "gpu.t1.tag": "Cheap and cheerful.",
  "gpu.t2.name": "T2 workstation",
  "gpu.t2.short": "T2",
  "gpu.t2.tag": "More compute per slot.",

  "hq.powerHeat.title": "Power & heat",
  "hq.power.title": "Power draw",
  "hq.power.value": "{load} / {capacity} kW",
  "hq.power.over": "Load is over capacity.",
  "hq.heat.title": "Temperature",
  "hq.heat.value": "{temp}°C",
  "hq.heat.thresholds": "Throttle above 80°C · Shutdown at 95°C",
  "hq.heat.throttled": "Over 80°C: compute is ×0.6.",
  "hq.heat.shutdown":
    "At 95°C: the rack shuts down. Remove load or change cooling.",
  "hq.heat.cool": "Temperature is under control.",
  "hq.heat.barAria": "Rack temperature {temp} degrees Celsius",
  "hq.power.barAria": "Power load {load} of {capacity} kilowatts",

  "hq.breaker.title": "Breaker",
  "hq.breaker.on": "On",
  "hq.breaker.off": "Off",
  "hq.breaker.tripped": "Tripped",
  "hq.breaker.aria": "Breaker switch",
  "hq.breaker.tripHint":
    "Shed load or upgrade power, then flip the breaker back on.",
  "hq.breaker.unsafeHint":
    "Still unsafe to reset. Shed load or cool the rack first.",
  "hq.breaker.readyHint": "Ready to reset.",

  "hq.cooling.fan": "Fan cooling",
  "hq.cooling.crac": "CRAC cooling",
  "hq.cooling.fanMeta": "k = 30 · cheap, runs hot",
  "hq.cooling.cracMeta": "k = 18 · keeps the rack cool",
  "hq.cooling.upgrade": "Add CRAC",
  "hq.cooling.installed": "Installed",
  "hq.cooling.buyAria": "Add CRAC cooling for {price}",

  "hq.powerUpgrade.title": "Power upgrade",
  "hq.powerUpgrade.button": "Upgrade power",

  "hq.shop.title": "GPU shop",
  "hq.shop.desc": "Each card takes one rack slot.",
  "hq.rack.fullSlots": "All {slots} slots are full.",
  "hq.rack.slotsCount":
    "{installed} / {slots} slots used · {inventory} in inventory",
  "hq.powerUpgrade.metaMax": "Up to {max} kW capacity",
  "hq.powerUpgrade.doneMax": "{max} kW installed",
  "hq.powerUpgrade.buyAriaMax":
    "Upgrade power capacity to {max} kW for {price}",
  "hq.shop.buy": "Buy",
  "hq.shop.buyAria": "Buy {gpu} for {price}",
  "hq.shop.specs": "{compute} compute · {kw} kW",

  "hq.reset": "Reset save",

  "data.quality": "Quality {quality}",
  "data.priceFree": "Free",
  "data.get": "Get dataset",
  "data.buy": "Buy dataset",
  "data.buyAria": "Buy {dataset} for {price}",
  "data.getAria": "Get {dataset} for free",
  "data.owned": "Owned",
  "data.reusable": "Reusable for every run",
  "data.desc.web": "A messy crawl of the public web. Free, and it shows.",
  "data.desc.curated": "Filtered, deduplicated, and tagged by humans.",
  "data.desc.licensed": "Clean, legal, and expensive. The best lift per run.",
  "data.name.web": "Web dump",
  "data.name.curated": "Curated",
  "data.name.licensed": "Licensed",

  "training.model.nano.name": "Nano",
  "training.model.nano.tag": "Tiny, fast, and friendly to one GPU.",
  "training.model.small.name": "Small",
  "training.model.small.tag": "The workhorse. It needs more inference compute.",
  "training.model.medium.name": "Medium",
  "training.model.medium.tag": "A big brain with a heavy serving load.",
  "training.work": "{work} compute-days",
  "training.weight": "Inference load ×{weight}",

  "training.setup.model": "Model",
  "training.setup.dataset": "Dataset",
  "training.setup.noDataset": "You need a dataset first.",
  "training.setup.lockedHint": "Release {model} first",
  "training.setup.tierAria": "Select {model}",
  "training.setup.datasetAria": "Use {dataset}",
  "training.setup.modelLockedAria": "{model} is locked. Release {requirement} first.",
  "training.setup.last": "Last run",
  "training.setup.lastValue": "{model} · score {score}",

  "training.summary.title": "Pre-run summary",
  "training.summary.dataset": "Dataset",
  "training.summary.datasetValue": "{dataset} · quality {quality}",
  "training.summary.score": "Projected score",
  "training.summary.scoreValue": "{low} – {high}",
  "training.summary.eta": "ETA at current compute",
  "training.summary.etaValue": "{days} days",
  "training.summary.etaUnavailable": "—",
  "training.summary.power": "Projected power cost",
  "training.summary.powerValue": "{value}",
  "training.summary.powerUnavailable": "—",
  "training.summary.speed": "Training speed",
  "training.summary.speedValue": "{value} compute-days/day",
  "training.summary.splitBoth":
    "A live model shares compute with inference, so this ETA includes the split.",
  "training.summary.splitSolo":
    "No live model: all compute goes to training.",
  "training.summary.decisions":
    "Two mid-run decisions can add +4 score and add 10–15% work.",
  "training.summary.scoreNote":
    "The range covers the ±3 random swing. Decisions can add up to +4 or cost up to −6.",
  "training.summary.start": "Start training",
  "training.summary.noCompute":
    "No compute. Turn on a GPU, add one, or reset the breaker.",

  "training.active.title": "Training {model}",
  "training.active.distillTitle": "Distilling a mini",
  "training.active.distillDesc": "10% of training work, no decisions.",
  "training.active.dataset": "{dataset} · quality {quality}",
  "training.active.work": "{done} / {total} compute-days",
  "training.active.eta": "ETA",
  "training.active.etaDays": "{days} days",
  "training.active.etaUnavailable": "—",
  "training.active.speed": "Speed",
  "training.active.speedValue": "{value} / day",
  "training.active.loss": "Loss",
  "training.active.splitBoth":
    "Compute is split with inference. Drag the slider to change it.",
  "training.active.splitSolo": "All compute goes to training.",
  "training.active.noCompute": "Training is stalled. The rack has no compute.",
  "training.active.checkins":
    "Two check-ins are scheduled. Each one pauses the game for a decision.",
  "training.active.chartAria": "Live training loss curve",
  "training.active.paused":
    "Training is paused for a decision. Answer the dialog to continue.",

  "decision.eyebrow": "Training decision {current} of {total}",
  "decision.lossSpike.title": "Loss spike",
  "decision.lossSpike.desc":
    "The loss jumped. Roll back to the last checkpoint, or push through?",
  "decision.lossSpike.rollback": "Roll back",
  "decision.lossSpike.rollbackEffect": "+10% work. No score risk.",
  "decision.lossSpike.continue": "Push through",
  "decision.lossSpike.continueEffect": "50% chance of −6 score.",
  "decision.dirtyData.title": "Dirty data found",
  "decision.dirtyData.desc":
    "A batch looks wrong. Clean it, or leave it in the mix?",
  "decision.dirtyData.clean": "Clean it",
  "decision.dirtyData.cleanEffect": "+15% work, +4 score.",
  "decision.dirtyData.ignore": "Ignore it",
  "decision.dirtyData.ignoreEffect": "−3 score.",

  "reveal.eyebrow": "Benchmark reveal",
  "reveal.title": "{model} is trained.",
  "reveal.desc": "Here is how it scores.",
  "reveal.chat": "Chat",
  "reveal.code": "Code",
  "reveal.reasoning": "Reasoning",
  "reveal.overall": "Overall score",
  "reveal.cap":
    "At this score, {city} can serve about {users} users on the free plan.",
  "reveal.continue": "Continue",
  "reveal.aria": "Benchmark reveal",

  "funding.eyebrow": "Investor offer",
  "funding.investor.preseed": "A pre-seed angel",
  "funding.investor.seed": "A seed fund",
  "funding.investor.a": "A Series A fund",
  "funding.investor.b": "A Series B fund",
  "funding.pitch.preseed":
    "“I will back the first version. Show me users.”",
  "funding.pitch.seed":
    "“People pay for this already. Let me fund the next run.”",
  "funding.pitch.a":
    "“You have real traction. Time to pour fuel on it.”",
  "funding.pitch.b":
    "“Big check for the final push. Show me the frontier.”",
  "funding.round.preseed": "Pre-seed",
  "funding.round.seed": "Seed",
  "funding.round.a": "Series A",
  "funding.round.b": "Series B",
  "funding.equityLine": "{pct}% equity",
  "funding.termsNote":
    "You sell {pct}% of the company. Your stake drops to about {you}%.",
  "funding.kpi.title": "Promise to the board",
  "funding.kpi.users": "Reach {target} users",
  "funding.kpi.revenue": "Reach {target}/day in revenue",
  "funding.kpi.score": "Reach a {target} benchmark score",
  "funding.kpi.deadline": "Within {days} days of signing",
  "funding.kpi.current": "Today: {current}",
  "funding.kpi.daysLeft": "{days} days left",
  "funding.kpi.hit": "Hit: board trust +15, next round cash +25%.",
  "funding.kpi.miss": "Miss: board trust −20, next round is a down round.",
  "funding.accept": "Accept {amount}",
  "funding.decline": "Decline",
  "funding.parked": "You passed for now. This offer expires in {days} days.",
  "funding.expiresToday": "This offer expires today.",
  "funding.leave": "Leave it",

  "models.live.badge": "Live",
  "models.ready.title": "Ready to release",
  "models.ready.empty":
    "Nothing waiting. Train a model to release it here.",
  "models.ready.release": "Release free",
  "models.ready.releaseAria": "Release {model} free",
  "models.ready.note":
    "Free plan, one live model at a time. Releasing swaps your live model. Users stay, and the cap changes to the new model.",
  "models.stats.cap": "Users / cap",
  "models.stats.capValue": "{users} / {cap}",
  "models.stats.weight": "Inference weight",
  "models.stats.weightValue": "×{value}",
  "models.stats.demand": "Inference demand",
  "models.stats.demandValue": "{value} compute",
  "models.stats.latency": "Latency",
  "models.stats.latencyValue": "{ms} ms",
  "models.noLive":
    "No live model yet. Release a trained model to start growing users.",
  "models.migrate":
    "Migration dip: growth is 10% slower for {days} more day(s).",
  "models.overload":
    "Inference demand is over capacity. Users are leaving at 3% per day.",
  "models.addCompute": "Open HQ",
  "models.roadmap.title": "Model roadmap",
  "models.roadmap.locked": "Locked",
  "models.roadmap.unlock": "Release {model} first",
  "models.roadmap.unlocked": "Unlocked",
  "models.roadmap.live": "Live",
  "models.roadmap.retired": "Retired",
  "models.roadmap.trained": "Ready",
  "models.categories": "Chat {chat} · Code {code} · Reasoning {reasoning}",
  "models.trainedOn": "Trained on {dataset}",
  "models.ready.userCap": "User cap {value}",
  "models.scoreLabel": "Score",

  "tutorial.skip": "Skip",
  "tutorial.disable": "Turn off tips",
  "tutorial.aria": "Tutorial tip",
  "tutorial.install": "Install your first GPU.",
  "tutorial.data": "Models need food. Grab a dataset.",
  "tutorial.train": "Start training.",
  "tutorial.release": "Release free first, find users.",
  "tutorial.overload": "Users are queuing. Add compute.",
  "tutorial.overheat": "Your rack is overheating.",
  "tutorial.breaker":
    "Breaker tripped. Shed load, then flip it back on.",
  "tutorial.runway": "Cash is thin. Don't burn out.",

  "goal.eyebrow": "Milestone 1 complete",
  "goal.title": "8,000 users. You built something people want.",
  "goal.desc":
    "Your lab went from one second-hand GPU to a real audience. Keep going, or start a new lab.",
  "goal.days": "Days to 8,000",
  "goal.best": "Best benchmark",
  "goal.models": "Models trained",
  "goal.funding": "Funding raised",
  "goal.cash": "Cash on hand",
  "goal.keepPlaying": "Keep playing",
  "goal.startNew": "Start a new lab",
  "goal.noScore": "—",

  "gameover.eyebrow": "Game over",
  "gameover.title": "The lights are off.",
  "gameover.desc":
    "Cash stayed below zero for 10 days, and the bridge loan was already spent. The lab is bankrupt.",
  "gameover.days": "Days survived",
  "gameover.best": "Best benchmark",
  "gameover.users": "Users at the end",
  "gameover.restart": "Start a new lab",

  "reset.eyebrow": "Reset save",
  "reset.title": "Start over from scratch?",
  "reset.desc":
    "This erases your lab, tutorial progress, and every trained model on this browser.",
  "reset.confirm": "Reset everything",
  "reset.cancel": "Keep my lab",

  "map.aria": "World map",
  "map.hq": "HQ · {city}",
  "map.legendHq": "HQ",
  "map.legendUsers": "Users",
  "map.openHqAria": "Open headquarters in {city}",

  "hud.hype": "Hype",
  "hud.legendTraining": "Training",
  "hud.legendInference": "Inference",
  "hud.legendDemand": "Demand",
  "hud.hypeTitle": "Hype {hype}/100 · Growth ×{mult} · Decays 3/day",
  "hud.bubble": "Bubble",
  "hud.announcementChip": "{model} · {days}d",
  "hud.announcementLate": "{model} · late",
  "hud.announcementAria": "Announcement: {model} due in {days} days.",
  "hud.announcementLateAria": "Announcement: {model} is past its promised day.",
  "hud.disappointmentAria":
    "Disappointment: {pct}% churn on all plans for {days} more days.",

  "nav.pricing": "Pricing",
  "nav.leaderboard": "Leaderboard",

  "panel.pricing.title": "Pricing",
  "panel.pricing.desc":
    "Set prices and limits. Watch daily margin, not just users.",
  "panel.leaderboard.title": "Leaderboard",
  "panel.leaderboard.desc":
    "Rival labs plus you, ranked by best benchmark score.",

  "plan.free.name": "Free",
  "plan.plus.name": "Plus",
  "plan.pro.name": "Pro",
  "plan.api.name": "API",
  "plan.free.tag": "The growth engine. It costs money to run.",
  "plan.plus.tag": "Price sensitive. Small monthly fee.",
  "plan.pro.tag": "Power users. Heavy compute, higher price.",
  "plan.api.tag": "Developers. Pay per token, need reliability.",
  "plan.users": "Users",
  "plan.customers": "Customers",
  "plan.revenue": "Revenue / day",
  "plan.computeCost": "Compute cost / day",
  "plan.margin": "Margin / day",
  "plan.marginNegative": "Losing money",
  "plan.computeShare": "Compute share {pct}%",
  "plan.lockedBadge": "Locked",
  "plan.locked.plus": "Unlocks at {users} users.",
  "plan.locked.pro": "Unlocks at {users} users.",
  "plan.locked.api":
    "Needs a flagship score of 40 or more and hype of 30 or more.",
  "plan.free.limit": "Message limit / day",
  "plan.free.growthNote": "Growth ×{factor} · compute ×{factor}",
  "plan.plus.price": "Price $/month",
  "plan.plus.limit": "Message limit / day",
  "plan.pro.price": "Price $/month",
  "plan.pro.limit": "Message limit / day",
  "plan.pro.flagship": "Flagship access",
  "plan.pro.flagshipOn": "Served by the flagship.",
  "plan.pro.flagshipOff": "Served by the Free model.",
  "plan.api.input": "Input $/1M tokens",
  "plan.api.output": "Output $/1M tokens",
  "plan.api.usage":
    "Each customer uses 50k input + 150k output tokens per day.",
  "plan.api.reliability":
    "3+ days over 90% utilization: API customers churn 10%/day.",
  "plan.api.streak": "High-load streak: {days} day(s)",
  "plan.inputAria": "Set {label}",
  "plan.serving.title": "Free serving cost",
  "plan.serving.now": "{value}/day",
  "plan.serving.before": "Flagship: {value}/day",
  "plan.serving.saved": "Mini saves {value}/day",
  "plan.serving.note":
    "Distill a mini in Models to cut the Free serving cost.",
  "plan.economy.total":
    "Revenue {revenue}/day − compute {cost}/day = {margin}/day",

  "hype.title": "Hype",
  "hype.growth": "Growth ×{value}",
  "hype.decay": "Hype decays {n}/day. It multiplies Free and API growth.",
  "hype.bubble":
    "Hype bubble: growth ×1.25, but the next disappointment doubles the churn penalty.",
  "hype.teaser": "Send a teaser",
  "hype.teaserMeta": "Costs {cost} · Hype +{hype}",
  "hype.demoDay": "Run a demo day",
  "hype.demoDayMeta": "Costs {cost} · Hype +{hype} · Needs a live model",
  "hype.priceDropReady":
    "Price drop promo ready: lower a Plus or Pro price for +5 hype.",
  "hype.priceDropCooldown": "Price drop promo in {days} day(s).",
  "hype.announcement": "Announcement",
  "hype.announcementValue": "{model} · due {date}",
  "hype.announcementDays": "{days}d left",
  "hype.announcementOverdue": "Overdue",
  "hype.cancelAnnounce": "Cancel announcement",
  "hype.cancelWarn": "Cancelling counts as a broken promise.",
  "hype.disappointmentTitle": "Disappointment",
  "hype.disappointmentValue":
    "{pct}% churn on all plans · {days} day(s) left",
  "hype.trust": "Trust {value}",
  "hype.trustNote":
    "Trust scales churn on every plan: low trust raises it, high trust lowers it.",

  "training.allocation.title": "Compute split",
  "training.allocation.share": "{pct}% training",
  "training.allocation.sliderAria": "Training share of compute",
  "training.allocation.trainingEta": "Training ETA",
  "training.allocation.trainingSpeed": "Training speed",
  "training.allocation.inferenceCapacity": "Inference capacity",
  "training.allocation.demand": "Demand vs capacity",
  "training.allocation.demandValue": "{demand} / {capacity}",
  "training.allocation.overloaded": "Users are queuing.",
  "training.allocation.noLive":
    "No live model: all compute goes to training.",
  "training.allocation.noRun":
    "No training run: all compute goes to inference.",
  "training.allocation.zeroInference":
    "100% training: inference gets nothing. Users will churn.",
  "training.allocation.zeroTraining": "0% training: the run is paused.",
  "training.allocation.etas": "{days} days",
  "training.allocation.etaNone": "—",
  "training.announce.title": "Announce this model early",
  "training.announce.desc":
    "Promise a date: Hype +15 now, +25 if you ship on time. Miss it and users notice.",
  "training.announce.button": "Announce in {days}d",
  "training.announce.active":
    "Announcing {model} · due {date} ({days} left)",
  "training.announce.cancel": "Cancel",

  "models.mini.name": "{model} Mini",
  "models.distill.button": "Distill mini",
  "models.distill.aria": "Distill a mini of {model}",
  "models.distill.cost":
    "10% of training work · ×0.25 inference load · score ×0.8",
  "models.distill.running": "Distilling the mini…",
  "models.distill.needIdle": "Finish the active training run first.",
  "models.drain.title": "Idle compute drain",
  "models.drain.value": "{value} compute/day lost to idle models",
  "models.drain.none": "No idle models. Nothing is draining compute.",
  "models.serving.title": "Free-tier serving",
  "models.serving.auto": "Auto ({model})",
  "models.serving.autoHint": "Auto picks the best mini, else the flagship.",
  "models.serving.use": "Serve Free",
  "models.serving.inUse": "Serving Free",
  "models.serving.aria": "Serve Free with {model}",
  "models.serving.note": "Paid plans always use the flagship.",
  "models.deprecated.badge": "Deprecated",
  "models.released.title": "Released models",
  "models.released.empty": "Nothing here yet.",
  "models.status.live": "Flagship",
  "models.status.retired": "Former flagship",
  "models.status.mini": "Mini",
  "models.flagshipServing": "Serving all paid plans",

  "leaderboard.title": "Labs",
  "leaderboard.playerRow": "{name} (you)",
  "leaderboard.note":
    "Rival scores drift about ±2 per week and jump when a lab ships. Watch the news feed for counter-plays.",
  "leaderboard.reveal.eyebrow": "Leaderboard",
  "leaderboard.reveal.title": "{model} lands at #{rank}.",
  "leaderboard.reveal.desc": "Here is where your lab sits among the rivals.",
  "leaderboard.reveal.topThree":
    "Top three! Releasing it grants Hype +10.",
  "leaderboard.reveal.outside": "Release it to claim the spot.",
  "leaderboard.reveal.previous": "Last rank #{rank}",

  "tutorial.plus": "Time to charge money.",
  "tutorial.pro": "Power users want more. Open Pro.",
  "tutorial.api": "Developers want an API.",
  "tutorial.contention": "Inference is fighting training.",
  "tutorial.momentum": "Big momentum. Announce the next model.",
  "tutorial.distill": "Old models can get a lightweight version.",

  "reveal.seeLeaderboard": "See leaderboard",

  "tutorial.hire": "You can't do this alone.",
  "tutorial.incident": "Your model messed up. User trust is dropping.",
  "tutorial.flywheel": "Your users are your dataset now.",
  "tutorial.cloud": "Burning out your rack? Rent cloud compute.",
  "tutorial.region": "Users there are waiting too long.",
  "tutorial.rival": "Someone just passed you.",
  "tutorial.poach": "They're after your people.",
  "tutorial.business": "Companies want seats. Open Business.",
  "tutorial.enterprise": "One call, one contract. Don't blow it.",
  "tutorial.funding":
    "An investor is offering. Read the terms carefully.",
  "tutorial.kpiMiss": "You missed your promise. The board noticed.",

  "staff.trust.title": "Trust",
  "staff.trust.value": "{value}/100",
  "staff.trust.churn": "Churn ×{value} on every plan",
  "staff.trust.note":
    "Low trust raises churn. High trust lowers it. Safety staff and postmortems rebuild it.",
  "staff.payroll": "Payroll",
  "staff.payrollValue": "{value}/day",
  "staff.team": "Team {count}/{cap}",
  "staff.safetyCoverage": "Safety cover {value}%",
  "staff.hiringFee": "Recruiting fee {fee} per hire",
  "staff.candidates.title": "Candidates",
  "staff.candidates.refresh": "New candidates every {days} days",
  "staff.candidates.empty": "No candidates right now. New ones arrive weekly.",
  "staff.candidate.quality": "Quality {value}",
  "staff.candidate.salary": "{value}/day",
  "staff.candidate.hire": "Hire",
  "staff.candidate.hireAria": "Hire {role} for {fee} recruiting fee",
  "staff.candidate.capReached": "Team is full ({cap}).",
  "staff.candidate.noCash": "Need {fee} for the recruiting fee.",
  "staff.roster.title": "Your team",
  "staff.roster.empty": "No staff yet. Hire someone so the lab can grow.",
  "staff.fire": "Fire",
  "staff.fireAria": "Fire {role}",
  "staff.quality": "Quality {value}",
  "staff.role.researcher": "Researcher",
  "staff.role.mlEngineer": "ML engineer",
  "staff.role.dataEngineer": "Data engineer",
  "staff.role.infra": "Infra / SRE",
  "staff.role.sales": "Sales",
  "staff.role.marketing": "Marketing",
  "staff.role.safety": "Safety",
  "staff.roleEffect.researcher": "+{value}% model score",
  "staff.roleEffect.mlEngineer": "+{value}% training speed",
  "staff.roleEffect.dataEngineer": "+{value} data quality",
  "staff.roleEffect.infra": "−{value}°C rack temp, shorter outages (cap 2)",
  "staff.roleEffect.sales": "+{value}% API customer growth",
  "staff.roleEffect.marketing": "+{value}% user growth",
  "staff.roleEffect.safety": "−{value}% incident chance, −2 gap",
  "staff.trait.poachable": "Great but poachable",
  "staff.trait.benchmarkHacker": "Benchmark hacker",
  "staff.trait.openSourceVeteran": "Open source veteran",
  "staff.trait.coaster": "Coaster",
  "staff.trait.nineNineSix": "9-9-6",
  "staff.traitDesc.poachable":
    "+50% effect, +30% salary. Rivals target them.",
  "staff.traitDesc.benchmarkHacker":
    "+5 benchmark score, +3 hidden gap on every model.",
  "staff.traitDesc.openSourceVeteran":
    "+10 hype when you ship open weights. −50% poach risk.",
  "staff.traitDesc.coaster": "−30% effect, cheap salary.",
  "staff.traitDesc.nineNineSix":
    "+30% effect, +2°C rack temperature.",

  "data.flywheel.title": "Flywheel momentum",
  "data.flywheel.bonus": "+{value} data quality on the next run",
  "data.flywheel.optIn": "{pct}% opt-in · {users} users sharing data",
  "data.flywheel.formula":
    "Trust lifts opt-in. Every 1,000 opted-in users adds +1 data quality, up to +15.",
  "data.flywheel.forced": "Force collection",
  "data.flywheel.forcedDesc":
    "Opt-in becomes 100% and flywheel ×2. Trust −0.5/day and incident chance +50% while on.",
  "data.flywheel.forcedWarn":
    "Forced collection is on: faster flywheel, bleeding trust, higher incident risk.",

  "hq.cloud.title": "Cloud rental",
  "hq.cloud.desc":
    "Rent compute for spikes. $15 per compute-day, cancel anytime.",
  "hq.cloud.owned": "Owned compute",
  "hq.cloud.rented": "Rented",
  "hq.cloud.cap": "Cap (2× owned)",
  "hq.cloud.cost": "Cloud bill {value}/day",
  "hq.cloud.rent": "Rent +1",
  "hq.cloud.rentAria": "Rent one cloud compute-day for 15 dollars per day",
  "hq.cloud.cancel": "Cancel one",
  "hq.cloud.cancelAll": "Cancel all",
  "hq.cloud.latencyNote":
    "Inference served by cloud takes a +10% latency penalty.",
  "hq.cloud.full": "Rented compute is at the 2× owned cap.",
  "hq.cloud.costNote":
    "Owned compute is cheaper over time. Rent is for bursts.",
  "hq.cloud.none": "No cloud compute rented.",

  "map.layerAria": "Map layer",
  "map.layer.hq": "HQ",
  "map.layer.dc": "Data centers",
  "map.layer.users": "Users",
  "map.regionPinAria": "{region} data center: {status}, {latency} ms",
  "map.regionStatus.red": "Latency red",
  "map.regionStatus.green": "Latency OK",
  "map.regionStatus.hq": "HQ",
  "map.regionStatus.owned": "Data center",
  "map.regionStatus.rival": "Rival data center",
  "map.regionStatus.buy": "Buy data center",
  "map.regionHint": "Click a pin to inspect or buy a data center.",
  "region.title": "Region",
  "region.tariff": "Grid $/kWh",
  "region.ambient": "Ambient °C",
  "region.market": "Market ×",
  "region.latencyValue": "{ms} ms",
  "region.users": "Users here",
  "region.capacity": "Local capacity",
  "region.demand": "Local demand",
  "region.buy": "Buy data center",
  "region.buyAria": "Buy a data center in {region} for {price}",
  "region.costNote":
    "$20,000 base + $5,000 for one ready rack (4× T2, CRAC, 4 kW).",
  "region.bought": "Data center open",
  "region.homeNote": "Your HQ rack serves this region.",
  "region.redNote": "No local data center: users here wait 2× longer.",
  "region.redOverload": "Local capacity is full. Add compute here.",
  "region.rivalNote":
    "A rival is here. Your growth in this region is 30% slower until you build.",
  "region.noCash": "Need {price} in cash.",
  "region.benefit":
    "Build here to turn latency green and lift growth by a market-weighted bonus.",
  "region.close": "Close region panel",
  "region.rackSummary": "Rack: {compute} compute · {kw} kW · {temp}°C",
  "region.status.green": "Latency OK",
  "region.status.red": "Latency red",

  "models.prerelease.title": "Pre-release checks",
  "models.prerelease.benchmark": "Projected benchmark",
  "models.prerelease.redteam": "Red team eval",
  "models.prerelease.cost":
    "Costs {cost} (10% of training work as compute)",
  "models.prerelease.run": "Run red team eval",
  "models.prerelease.done": "Red team done",
  "models.prerelease.true": "True capability",
  "models.prerelease.gap": "Hidden gap {value}",
  "models.prerelease.hidden":
    "Hidden. Run red team eval or release blind.",
  "models.prerelease.noCash": "Need {cost} in cash.",
  "models.prerelease.safety": "Post-training safety split",
  "models.prerelease.safety.capability": "Capability",
  "models.prerelease.safety.balanced": "Balanced",
  "models.prerelease.safety.safety": "Safety first",
  "models.prerelease.safetyNote":
    "More safety shrinks the hidden gap, up to 0.2 points.",
  "models.prerelease.note":
    "Benchmark is the public score. True capability drives incidents and retention.",

  "models.retire": "Retire",
  "models.retire.aria": "Retire {model}",
  "models.retire.title": "Retire {model}?",
  "models.retire.desc": "Retiring removes it for good. Users notice.",
  "models.retire.saves": "Saves {value} compute/day",
  "models.retire.savesNone": "Saves no compute (it was not draining)",
  "models.retire.costTrust": "Trust −5",
  "models.retire.costChurn":
    "One-time 5% churn on plans it served",
  "models.retire.costNoChurn": "No churn: it never served a plan",
  "models.retire.confirm": "Retire model",
  "models.retire.cancel": "Keep model",
  "models.retire.needReassign":
    "Serving Free. Assign another model to Free first.",

  "news.title": "News",
  "news.empty": "Quiet for now. Rivals are watching.",
  "news.openAria": "Open news: {text}",
  "news.hook": "Open counter-play",
  "news.release": "{lab} shipped a model. Score {score}.",
  "news.release.passed": "{lab} passed you with a {score} model.",
  "news.priceCut":
    "{lab} cut {plan} prices. Conversion −{pct}% for {days} days.",
  "news.openDc": "{lab} opened a data center in {region}.",
  "news.poach": "{lab} wants your {role}. Salary +30%.",
  "news.openWeights":
    "{lab} released open weights. Free growth −{pct}% for {days} days.",

  "rival.dialog.eyebrow": "Rival move",
  "rival.close": "Close",
  "rival.contract": "Contract: {days} day(s) left",
  "rival.release.title": "{lab} released a model",
  "rival.release.desc":
    "{lab} scored {score} on the benchmark. Announce or release faster to answer.",
  "rival.release.openTraining": "Open Training",
  "rival.release.ride": "Ride it out",
  "rival.price.title": "{lab} cut {plan} prices",
  "rival.price.desc":
    "Their {plan} offer is cheaper now. Conversion −{pct}% for {days} days unless you match.",
  "rival.price.match": "Match price (−{pct}% for {days} days)",
  "rival.price.hold": "Hold price",
  "rival.price.matched":
    "You matched. Margin is lower for {days} more day(s).",
  "rival.price.held": "You held. Conversion is down for {days} more day(s).",
  "rival.price.expired": "This price war is over.",
  "rival.openDc.title": "{lab} opened a data center in {region}",
  "rival.openDc.desc":
    "Your growth in {region} is slower until you build there.",
  "rival.openDc.open": "Open region on map",
  "rival.openDc.ignore": "Not now",
  "rival.openDc.answered":
    "You have a data center there. The threat is answered.",
  "rival.poach.title": "{lab} wants your {role}",
  "rival.poach.desc":
    "They offered {salary}/day. Match to keep them, but morale costs 5% of their effect.",
  "rival.poach.current": "Current salary {salary}/day",
  "rival.poach.match": "Match {salary}/day",
  "rival.poach.lose": "Let them go",
  "rival.poach.gone": "This offer is already settled.",
  "rival.weights.title": "{lab} released open weights",
  "rival.weights.desc":
    "Hype −10 and Free growth −{pct}% for {days} days while the wave lasts.",
  "rival.weights.ship":
    "Ship your own open weights (+10 trust, +10 hype)",
  "rival.weights.ride": "Ride it out",
  "rival.weights.expired": "This open-weights wave has passed.",
  "rival.plan.plus": "Plus",
  "rival.plan.pro": "Pro",
  "rival.plan.api": "API",

  "incident.eyebrow": "Incident",
  "incident.title.jailbreak": "Jailbreak went viral",
  "incident.desc.jailbreak":
    "Users got the model to say things it should not. Trust −10, Free users −5%.",
  "incident.title.hallucination": "Severe hallucination",
  "incident.desc.hallucination":
    "The model invented dangerous advice. Trust −10.",
  "incident.title.lawsuit": "Data lawsuit",
  "incident.desc.lawsuit":
    "A rights holder sued over training data. Trust −15, fine $5,000.",
  "incident.title.outage": "Outage",
  "incident.desc.outage":
    "The model was down for {hours} hour(s). Trust −{trust}.",
  "incident.postmortem": "Publish a postmortem",
  "incident.postmortemEffect":
    "+5 trust back, costs $1,000, hype −5",
  "incident.deny": "Deny it",
  "incident.denyEffect":
    "30% chance the story leaks: trust −10 more",

  "plan.priceWar.matched":
    "Price war: −{pct}% price for {days} more day(s).",
  "plan.priceWar.unmatched":
    "Price war: conversion −{pct}% for {days} more day(s).",

  "hud.burnTitle":
    "Net/day includes {payroll}/day payroll and {cloud}/day cloud rental.",
  "hud.payrollChip": "Payroll {value}/d",
"hud.equity": "You",
  "hud.equityValue": "{pct}%",
  "hud.equityTitle": "You own {pct}% of the company.",

  "stage.garage": "Garage lab",
  "stage.startup": "Startup",
  "stage.scaleUp": "Scale-up",
  "stage.frontier": "Frontier lab",
  "stage.ipo": "Public company",

  "nav.funding": "Funding",
  "panel.funding.title": "Funding",
  "panel.funding.desc":
    "Rounds, promises to the board, equity, and the road to IPO.",
  "funding.panel.equity": "You own",
  "funding.panel.board": "Board trust",
  "funding.panel.valuation": "Valuation",
  "funding.panel.stage": "Stage",
  "funding.panel.round": "Current round",
  "funding.panel.allRounds": "All funding rounds are closed.",
  "funding.panel.noOffer":
    "No offer on the table. Wait for a milestone, or pitch early.",
  "funding.panel.pitch": "Pitch early",
  "funding.panel.pitchNote":
    "Early money is smaller: cash × 0.8, equity ask × 1.25.",
  "funding.panel.pitchAria": "Pitch the current round early",
  "funding.panel.activeKpi": "Active promise",
  "funding.panel.kpiHit": "Promise kept.",
  "funding.panel.kpiMiss": "Promise missed.",
  "funding.panel.history": "Rounds closed",
  "funding.panel.historyRow": "{round} · {amount} · {pct}% equity",
  "funding.panel.ipoTitle": "IPO",
  "funding.panel.ipoValuation": "Valuation ≥ {target}",
  "funding.panel.ipoRevenue": "Daily revenue ≥ {target}",
  "funding.panel.ipoTrust": "Trust ≥ {target}",
  "funding.panel.ipoMood":
    "Market mood ×{mood} · raise about {amount}",
  "funding.panel.ipoButton": "Go public",
  "funding.panel.ipoReady":
    "Ready when you are. The raise swings ±30% with market mood.",
  "funding.panel.ipoLocked": "Meet all three targets to go public.",
  "funding.panel.ipoDone": "You are a public company.",
  "funding.panel.ipoSandbox": "Acquired labs do not go public.",

  "plan.business.name": "Business",
  "plan.business.tag": "Teams buy seats. Sales-led, low churn.",
  "plan.business.price": "Price per seat / month",
  "plan.business.seats": "Seats",
  "plan.business.growth":
    "Seat growth {growth}/day from your Sales team and trust (×{mult} of 4× Free compute per seat).",
  "plan.business.locked":
    "Hidden until you hire one Sales staff and reach 3,000 users.",
  "plan.enterprise.name": "Enterprise",
  "plan.enterprise.tag":
    "Negotiated contracts. Highest margin, private deployment available.",
  "plan.enterprise.locked":
    "Hidden until trust ≥ 70 and two Sales hires.",
  "plan.enterprise.contracts": "Contracts",
  "plan.enterprise.revenue": "Revenue / day",
  "plan.enterprise.cost": "Compute cost / day",
  "plan.enterprise.margin": "Margin / day",
  "plan.enterprise.reserved": "Dedicated compute",
  "plan.enterprise.reservedValue": "{value} compute",
  "plan.enterprise.none":
    "No contracts yet. Prospects arrive when you qualify.",
  "plan.enterprise.daysLeft": "{days}d left",
  "plan.enterprise.renewed": "Renewed",
  "plan.enterprise.private": "Private deploy",
  "plan.enterprise.churnNote":
    "Trust below 65 voids renewals. Trust below 70 risks churn.",

  "prospect.eyebrow": "Enterprise prospect",
  "prospect.title": "{client} wants a contract",
  "prospect.desc":
    "Ninety days. {value} for the first term. They can walk if you get greedy.",
  "prospect.offer": "Offer",
  "prospect.private": "Private deployment",
  "prospect.privateNote":
    "+40% contract value. Reserves {compute} compute-days, outside the shared pool.",
  "prospect.counter": "Counter +{pct}%",
  "prospect.counterRisk": "{chance}% chance they walk away.",
  "prospect.accept": "Sign {value}",
  "prospect.decline": "Decline",
  "prospect.daily": "Pays {value}/day for {days} days.",
  "prospect.terms":
    "Auto-renews once at 80% if trust stays ≥ 65, then must be renegotiated.",

  "world.eyebrow": "World event",
  "world.chip.title": "Chip shortage",
  "world.chip.desc":
    "GPU prices are +{pct}% for {days} days. Buy early, rent cloud, or wait it out.",
  "world.chip.stockUp": "Stock up: buy a T2 for {price}",
  "world.chip.rideOut": "Ride it out",
  "world.export.title": "Export controls",
  "world.export.desc":
    "T4 and T5 chips are blocked in {region} for {days} days. Diversify regions or downgrade your plans.",
  "world.export.ack": "Ride it out",
  "world.export.note": "T4 and T5 stay unbuyable while controls last.",
  "world.heat.title": "Heat wave",
  "world.heat.desc":
    "Ambient +{bonus}°C in {regions} for {days} days. Throttle a GPU, buy cooling, or shift load.",
  "world.heat.throttle": "Throttle one GPU",
  "world.heat.rideOut": "Ride it out",
  "world.lawsuit.title": "Data lawsuit",
  "world.lawsuit.desc":
    "Your web-crawl data trained a live model. Trust −{trust}. Settle for {fine}, or fight for a 50/50 shot at +5 trust.",
  "world.lawsuit.settle": "Settle for {fine}",
  "world.lawsuit.fight": "Fight in court",
  "world.lawsuit.risk":
    "50% win: +5 trust, no fine · 50% loss: pay {fine}",
  "world.outage.title": "Grid outage",
  "world.outage.desc":
    "{region} is offline for {days} days. Choose what takes the hit.",
  "world.outage.free": "Sacrifice Free",
  "world.outage.freeNote": "Free growth halts for the outage.",
  "world.outage.api": "Sacrifice API",
  "world.outage.apiNote": "API customers churn 20% once.",
  "world.chip.label": "Chip prices +{pct}% · {days}d left",
  "world.export.label": "Export controls · {days}d left",
  "world.heat.label": "Heat wave +{bonus}°C · {days}d left",
  "world.outage.label": "Grid outage · {days}d left",

  "coup.eyebrow": "Board coup",
  "coup.title": "The board has lost faith",
  "coup.desc":
    "Board trust is {trust}. The board moves to take control. Choose how you answer.",
  "coup.stepAside": "Step aside",
  "coup.stepAsideNote":
    "Lose control for {days} days. The lab runs safe: slider at 50%, no announcements. Then you return with trust {trust}.",
  "coup.promise": "Promise targets",
  "coup.promiseNote":
    "Hard KPI: {kpi} in {days} days. Hit it: trust {hit}. Miss it: a forced acquisition offer only.",
  "coup.fight": "Fight",
  "coup.fightNote":
    "{chance}% chance to win. Win: trust {win}. Lose: a forced acquisition offer.",
  "coup.kpi.users": "reach {target} users",
  "coup.kpi.revenue": "reach {target}/day in revenue",
  "coup.kpi.score": "reach a {target} benchmark score",

  "acquisition.eyebrow": "Acquisition offer",
  "acquisition.title": "{buyer} offers to buy the lab",
  "acquisition.buyer": "A strategic buyer",
  "acquisition.desc":
    "Cash out for {amount} and keep playing as a sandbox. The ending will be “Safe”, not the best one.",
  "acquisition.descForced":
    "The board forced this offer. Cash out for {amount} and keep playing as a sandbox, or refuse and keep fighting.",
  "acquisition.accept": "Accept {amount}",
  "acquisition.refuse": "Refuse and keep fighting",

  "ending.eyebrow": "Ending",
  "ending.title.smartest": "The smartest lab in the world",
  "ending.desc.smartest":
    "Your flagship tops the leaderboard. Benchmarks bow to you.",
  "ending.title.profitable": "The most profitable lab",
  "ending.desc.profitable":
    "Thin costs, fat margins. The market rewards your discipline.",
  "ending.title.trusted": "The most trusted lab",
  "ending.desc.trusted":
    "Safety first, and it paid. Enterprises and users trust you with the keys.",
  "ending.title.safe": "Safe",
  "ending.desc.safe":
    "You sold the lab. It is not the best ending, but nobody went home empty-handed.",
  "ending.stats.models": "Models shipped",
  "ending.stats.peakUsers": "Peak users",
  "ending.stats.revenue": "Total revenue",
  "ending.stats.incidents": "Incidents",
  "ending.stats.days": "Days",
  "ending.stats.equity": "Your equity",
  "ending.stats.raised": "IPO raised",
  "ending.continue": "Keep playing",
  "ending.sandbox":
    "Sandbox mode: the market is yours to play with. No more endings.",

  "ppa.title": "Nuclear PPA",
  "ppa.locked": "Unlocks at the Frontier lab stage.",
  "ppa.desc":
    "{cost} · {days}-day build · power tariff × {factor} in every data center, for good. It also unlocks T5 chips.",
  "ppa.start": "Start PPA for {cost}",
  "ppa.needCash": "Need {cost} in cash.",
  "ppa.building": "Building. Ready on {date}.",
  "ppa.active": "Active. Power is cheap for good.",
  "ppa.bill": "Power bill {current}/day → {after}/day with the PPA.",
  "ppa.t5Locked": "Needs active PPA",
  "ppa.badge": "PPA",

  "gpu.t3.name": "T3 datacenter",
  "gpu.t3.tag": "Serious compute per slot.",
  "gpu.t4.name": "T4 rack cluster",
  "gpu.t4.tag": "Dense, efficient, pricey.",
  "gpu.t5.name": "T5 custom chip",
  "gpu.t5.tag": "Needs the PPA. Massive compute per kW.",
  "gpu.blockedExport": "Blocked by export controls",

  "news.world.chipShortage":
    "Chip shortage: GPU prices +{pct}% for {days} days.",
  "news.world.exportControls":
    "Export controls: T4 and T5 blocked in {region} for {days} days.",
  "news.world.heatWave":
    "Heat wave: +{bonus}°C in {region} for {days} days.",
  "news.world.dataLawsuit":
    "Data lawsuit over web-crawl training data. Fine up to {fine}.",
  "news.world.gridOutage":
    "Grid outage: {region} offline for {days} days.",
  "news.stage": "Your lab is now a {stage}.",
  "news.ipo": "You rang the bell. IPO raised {amount}.",
  "news.ppa": "Nuclear PPA is live. Cheap power for every rack.",
  "news.coup": "The board moves against the founder.",
  "news.world.eyebrow": "World",

  "lang.en": "English",
  "lang.id": "Bahasa Indonesia",
  "lang.aria": "Switch language",

  "nav.inbox": "Inbox",
  "nav.research": "Research",
  "panel.inbox.title": "Inbox",
  "panel.inbox.desc":
    "Pitches, contracts, press, and the monthly digest. Messages wait here; the game never pauses for them.",
  "panel.research.title": "Research",
  "panel.research.desc":
    "Spend Research Points on bigger parameters, model tech, and data center upgrades.",

  "hud.date": "{date}",
  "hud.inboxAria": "Open inbox. {count} unread.",

  "tutorial.inboxMail": "Messages land in the inbox. Open one.",
  "tutorial.worldInbox": "A world event arrived. Read it in the inbox.",
  "tutorial.research": "Your lab earns Research Points. Spend them here.",
  "tutorial.firstRp": "You earned Research Points. Spend them on research.",
  "tutorial.dcMode": "Set each data center to Auto, Training, or Inference.",

  "mode.label": "Mode",
  "mode.auto": "Auto",
  "mode.training": "Training",
  "mode.inference": "Inference",
  "mode.autoHint": "Shares compute between training and inference.",
  "mode.trainingHint": "All compute goes to training.",
  "mode.inferenceHint": "All compute serves inference.",
  "mode.aria": "Data center mode",

  "email.label": "Email",
  "company.email": "{email}",

  "inbox.eyebrow": "Inbox",
  "inbox.title": "Inbox",
  "inbox.empty":
    "No messages yet. Pitches, contracts, press, and the monthly digest land here.",
  "inbox.back": "All messages",
  "inbox.from": "From",
  "inbox.to": "To",
  "inbox.daysLeft": "{days}d left",
  "inbox.expiresToday": "Expires today",
  "inbox.expired": "Expired",
  "inbox.resolved": "Done",
  "inbox.new": "New",
  "inbox.unreadAria": "{count} unread",
  "inbox.moreWaiting": "{count} more waiting",
  "inbox.openAria": "Open message: {subject}",
  "inbox.sender.digest": "Lab Digest",
  "inbox.signature.digest": "— The Lab Digest team",
  "inbox.sender.fan": "A user",
  "inbox.signature.fan": "— Sent from the app",
  "inbox.sender.prospect": "Procurement desk",
  "inbox.signature.prospect": "— Procurement, {client}",
  "inbox.sender.recruiter": "Talent scout",
  "inbox.signature.recruiter": "— Hiring team, {lab}",
  "inbox.sender.world": "The Wire",
  "inbox.signature.world": "— The Wire desk",
  "inbox.sender.acquirer": "Corporate development",
  "inbox.signature.acquirer": "— Corporate development",
  "inbox.signature.investor": "— {nameKey}, {firmKey}",
  "inbox.signature.opportunity": "— Partnerships desk",
  "inbox.investor.preseed.name": "Maya Chen",
  "inbox.investor.preseed.firm": "Halcyon Angels",
  "inbox.investor.seed.name": "Ravi Patel",
  "inbox.investor.seed.firm": "Northstar Seed",
  "inbox.investor.a.name": "Sofia Alvarez",
  "inbox.investor.a.firm": "Meridian Ventures",
  "inbox.investor.b.name": "Daniel Okafor",
  "inbox.investor.b.firm": "Summit Growth",
  "inbox.kpi.users": "reach {target} users",
  "inbox.kpi.revenue": "reach {target}/day in revenue",
  "inbox.kpi.score": "reach a {target} benchmark score",
  "inbox.funding.subject":
    "{roundKey} from {firmKey}: {amount} for {equity}%",
  "inbox.funding.body":
    "Hi,\n\n{nameKey} here from {firmKey}. We want in on your {roundKey} round: {amount} for {equity}% equity.\n\nOur board asks for one promise: {kpiKey} within {days} days.\n\nAccept, negotiate once, or park it. You have {offerDays} days.\n\n— {nameKey}",
  "inbox.funding.parked":
    "Parked. You now have {offerDays} days before this offer expires.",
  "inbox.funding.expired": "The offer expired. We are out.",
  "inbox.funding.walked": "We are out. The new terms moved too far for us.",
  "inbox.funding.negotiated":
    "Deal. New terms: {amount} for {equity}% equity. The promise stands.",
  "inbox.funding.kpiHitFollowup":
    "Promise kept. Board trust +{trust}. Next round cash ×{cashMult}.",
  "inbox.funding.kpiMissFollowup":
    "Promise missed. Board trust −{trust}. Next round is a down round: cash ×{cashMult}, equity ask ×{equityMult}.",
  "inbox.funding.kpiReminder":
    "{daysLeft} days left on your promise: {kpiKey}.",
  "inbox.board.warning":
    "Board trust is {trust}, below the safe line of {threshold}. One more miss and the board moves to take control.",
  "inbox.prospect.subject": "{client} wants an enterprise contract",
  "inbox.prospect.body":
    "We want {value} of enterprise coverage over {days} days, paid daily. Private deployment is {privateValue}. Reply before the deadline shown above or the budget goes elsewhere.",
  "inbox.poach.subject": "{lab} wants to hire your {roleKey}",
  "inbox.poach.body":
    "{lab} offered your {roleKey} a bigger salary. Match it to keep them, or let them go.",
  "inbox.world.chipShortage.subject": "Chip shortage: GPU prices jump {pct}%",
  "inbox.world.chipShortage.body":
    "GPU prices are up {pct}% for {days} days. If you need T2 cards, stock up at {price} or wait it out. Reply to choose.",
  "inbox.world.exportControls.subject": "Export controls hit {regionKey}",
  "inbox.world.exportControls.body":
    "New export controls block T4 and T5 chips in {regionKey} for {days} days. Reply to acknowledge.",
  "inbox.world.heatWave.subject": "Heat wave: +{bonus}°C for {days} days",
  "inbox.world.heatWave.body":
    "Ambient temperature is up {bonus}°C for {days} days. Throttle one GPU or ride it out. Reply to choose.",
  "inbox.world.dataLawsuit.subject": "Data lawsuit: fine up to {fine}",
  "inbox.world.dataLawsuit.body":
    "A lawsuit says your web-crawl data was used without consent. Settling costs {fine} and trust −{trust}. Or fight in court. Reply to choose.",
  "inbox.world.gridOutage.subject": "Grid outage in {regionKey}",
  "inbox.world.gridOutage.body":
    "{regionKey} is offline for {days} days. Choose what to sacrifice: Free growth or API customers. Reply to choose.",
  "inbox.acquisition.subject": "Acquisition offer: {amount}",
  "inbox.acquisition.body":
    "A strategic buyer offers {amount} in cash for the lab. Accept to cash out and keep playing as a sandbox, or refuse. You have {days} days.",
  "inbox.acquisition.bodyForced":
    "The board forced this acquisition offer: {amount}. Accept to cash out and keep playing as a sandbox, or refuse and keep fighting. You have {days} days.",
  "funding.negotiate": "Negotiate",
  "funding.negotiateNote":
    "+10% cash and +2% equity ask. {chance}% chance the investor walks away.",
  "funding.negotiateDone": "Already negotiated.",
  "opportunity.eyebrow": "Opportunity",
  "opportunity.title.university": "Research partnership with State University",
  "opportunity.title.interview": "Interview with Daily Tech Journalist",
  "opportunity.title.conference": "Demo slot at AI Summit",
  "opportunity.desc.university":
    "Pay {cost} to sponsor a joint lab. In return you earn +{rp} RP per day for {days} days.",
  "opportunity.desc.interview":
    "Free. Hype +{hype}. {chance}% chance the reporter misquotes you: trust −{trust}.",
  "opportunity.desc.conference":
    "Pay {cost}. Hype +{hype}. Counts as a demo day, so the next demo day waits 14 days.",
  "opportunity.accept": "Accept",
  "opportunity.decline": "Decline",
  "opportunity.needCash": "Need {cost} in cash.",
  "onboarding.city.email": "Your email: {email}",
  "inbox.opportunity.university.from": "State University",
  "inbox.opportunity.university.subject": "Research partnership for your lab",
  "inbox.opportunity.university.body":
    "Our lab can partner with yours. A paid research contract gives steady Research Points every day for two months. Reply within 10 days to accept or decline.",
  "inbox.opportunity.interview.from": "Daily Tech Journalist",
  "inbox.opportunity.interview.subject":
    "Interview request: show your model to the world",
  "inbox.opportunity.interview.body":
    "A reporter wants to interview you about your latest model. It brings hype, but a misquote could hurt trust. Reply within 10 days to accept or decline.",
  "inbox.opportunity.conference.from": "AI Summit",
  "inbox.opportunity.conference.subject": "Speaking slot at AI Summit",
  "inbox.opportunity.conference.body":
    "AI Summit offers you a demo slot. It costs money and boosts hype. Reply within 10 days to accept or decline.",
  "inbox.fan.angry.subject": "This is not good enough",
  "inbox.fan.angry.body":
    "Honestly, this is not good enough. There are {users} of us here and we expect better.",
  "inbox.fan.thanks.subject": "Thank you for this model",
  "inbox.fan.thanks.body":
    "Just wanted to say thanks. {users} of us rely on you every day. Keep it up.",
  "inbox.fan.excited.subject": "This thing is amazing",
  "inbox.fan.excited.body":
    "I cannot stop playing with your latest model. All {users} of us are hooked. What is next?",
  "inbox.fan.neutral.subject": "Feedback on your model",
  "inbox.fan.neutral.body":
    "I use your product every day with {users} others. It works, but I have notes.",
  "inbox.digest.subject": "Your monthly digest",
  "inbox.digest.body":
    "Monthly digest:\n\nUsers: {users}\nRevenue: {revenue} per day\nCash: {cash}\nIncidents so far: {incidents}\nBest benchmark: {score}\nTop rival: {rival} ({rivalScore})",

  "research.rp": "Research Points",
  "research.rpValue": "{rp} RP",
  "research.rpPerDay": "+{rp}/day",
  "research.branch.parameters": "Parameters",
  "research.branch.model": "Model tech",
  "research.branch.infrastructure": "Infrastructure",
  "research.node.p0.name": "100k parameters",
  "research.node.p0.desc": "Starting architecture. 100k parameters.",
  "research.node.p1.name": "350k parameters",
  "research.node.p1.desc": "Scale to 350k parameters.",
  "research.node.p2.name": "1M parameters",
  "research.node.p2.desc": "Scale to 1M parameters.",
  "research.node.p3.name": "10M parameters",
  "research.node.p3.desc": "10M parameters. Unlocks the Small model tier.",
  "research.node.p4.name": "100M parameters",
  "research.node.p4.desc": "100M parameters.",
  "research.node.p5.name": "1B parameters",
  "research.node.p5.desc": "1B parameters. Unlocks the Medium model tier.",
  "research.node.p6.name": "10B parameters",
  "research.node.p6.desc": "10B parameters. Unlocks the Large model tier.",
  "research.node.p7.name": "100B parameters",
  "research.node.p7.desc": "100B parameters.",
  "research.node.p8.name": "1T parameters",
  "research.node.p8.desc": "1T parameters. Unlocks the Frontier model tier.",
  "research.node.tokenization.name": "Tokenization",
  "research.node.tokenization.desc": "Better tokenizer: benchmark score +3.",
  "research.node.fastAttention.name": "Fast attention",
  "research.node.fastAttention.desc": "Training speed +10%.",
  "research.node.context32k.name": "32k context",
  "research.node.context32k.desc": "API customers +20%.",
  "research.node.context128k.name": "128k context",
  "research.node.context128k.desc": "Enterprise contract value +15%.",
  "research.node.fp8.name": "FP8 inference",
  "research.node.fp8.desc": "Serving inference weight −20%.",
  "research.node.syntheticFilter.name": "Synthetic data filter",
  "research.node.syntheticFilter.desc": "Synthetic dataset quality +15.",
  "research.node.rlvr.name": "RLVR reasoning",
  "research.node.rlvr.desc": "Reasoning benchmark score +5.",
  "research.node.distillationEfficiency.name": "Distillation efficiency",
  "research.node.distillationEfficiency.desc":
    "Distilled mini models need 40% less work.",
  "research.node.moe.name": "Mixture of Experts",
  "research.node.moe.desc": "Prerequisite for Frontier architecture.",
  "research.node.frontierArchitecture.name": "Frontier architecture",
  "research.node.frontierArchitecture.desc": "Prerequisite for 1T parameters.",
  "research.node.liquidCooling.name": "Liquid cooling",
  "research.node.liquidCooling.desc": "CRAC cooling k drops from 18 to 12.",
  "research.node.immersion.name": "Immersion cooling",
  "research.node.immersion.desc":
    "CRAC cooling k drops to 8. Power bill PUE × 1.1.",
  "research.node.interconnect.name": "Interconnect",
  "research.node.interconnect.desc":
    "Removes the −20% network penalty above 4 enabled GPUs.",
  "research.node.powerCapping.name": "Power capping",
  "research.node.powerCapping.desc": "Every GPU draws 15% less power.",
  "research.node.customSilicon.name": "Custom silicon",
  "research.node.customSilicon.desc":
    "Unlocks the T5 GPU. Needs an active nuclear PPA.",
  "research.unlock": "Unlock",
  "research.unlocked": "Unlocked",
  "research.locked": "Locked",
  "research.available": "Available",
  "research.unaffordable": "Not enough RP",
  "research.cost": "{cost} RP",
  "research.needRp": "Need {cost} RP",
  "research.needNode": "Requires {node}",
  "research.needPpa": "Requires an active nuclear PPA",
  "research.treeAria": "Research tree",
  "research.rpAria": "Research Points available",
  "research.unlockAria": "Unlock {node} for {cost} RP",

  ...notices,
} as const;

export const en = messages;

export type MessageKey = keyof typeof en;
