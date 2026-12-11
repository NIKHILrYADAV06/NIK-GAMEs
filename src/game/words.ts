import { DIFFICULTIES } from "./constants";
import type { DifficultyId, WordEntry } from "./types";

const LAUNCH_WORDS = [
  "dash", "rush", "bolt", "fast", "grip", "roar", "burn",
  "zoom", "spin", "race", "fire", "snap", "leap", "gear",
];

const SHORT_WORDS = [
  "apex", "axle", "beam", "bend", "blur", "boom", "buzz", "cape",
  "cast", "chip", "clip", "club", "coil", "cool", "core", "crew",
  "curb", "dart", "dawn", "deck", "dial", "dive", "dock", "dome",
  "drag", "drop", "drum", "dual", "duel", "dusk", "dust", "edge",
  "epic", "exit", "fade", "feel", "film", "fine", "flag", "flat",
  "flew", "flex", "flip", "flow", "flux", "foam", "fold", "fork",
  "form", "free", "fuel", "full", "fuse", "gain", "gale", "gate",
  "gaze", "glow", "gold", "grab", "grid", "grin", "grit", "grow",
  "gulf", "gust", "halo", "hard", "hawk", "haze", "head", "heat",
  "helm", "hero", "high", "hill", "hint", "hold", "hood", "hook",
  "horn", "hype", "icon", "idle", "iron", "isle", "jade", "jazz",
  "jolt", "jump", "keen", "keep", "kick", "king", "kite", "lane",
  "laps", "late", "lava", "lead", "lean", "lens", "lift", "line",
  "link", "lion", "live", "load", "lock", "loft", "long", "loop",
  "loud", "luck", "lush", "lynx", "made", "main", "make", "mark",
  "mask", "mass", "mega", "melt", "mesh", "mile", "mint", "mist",
  "mode", "mood", "moon", "more", "move", "myth", "near", "neat",
  "neon", "next", "nine", "node", "noon", "norm", "nose", "note",
  "nova", "open", "oval", "over", "pace", "pack", "palm", "park",
  "part", "pass", "past", "path", "peak", "peel", "peer", "perk",
  "pier", "pike", "pine", "pipe", "pits", "plan", "play", "plot",
  "plug", "plus", "pole", "port", "pose", "pour", "pull", "pump",
  "pure", "push", "rack", "raid", "rail", "rain", "ramp", "rank",
  "rare", "rate", "rave", "rays", "real", "rear", "reef", "reel",
  "ride", "rift", "rims", "ring", "rise", "risk", "road", "roam",
  "rock", "roll", "roof", "root", "rope", "rose", "ruby", "rule",
  "rust", "safe", "sage", "sail", "salt", "sand", "save", "scan",
  "seal", "seat", "seed", "seek", "send", "ship", "shot", "show",
  "side", "sign", "silk", "site", "skid", "skim", "skip", "slam",
  "slap", "sled", "slip", "slot", "soar", "soda", "soft", "solo",
  "song", "soon", "sort", "soul", "span", "spar", "spec", "sped",
  "spot", "spur", "star", "stay", "step", "stir", "stop", "stow",
  "suit", "surf", "swap", "sway", "swim", "sync", "tack", "tail",
  "take", "tale", "tall", "tank", "tape", "task", "team", "tear",
  "tech", "temp", "test", "tide", "tier", "tile", "tilt", "time",
  "tint", "tire", "tone", "tops", "tour", "town", "tram", "trap",
  "tray", "tree", "trek", "trim", "trio", "trip", "true", "tube",
  "tuck", "tune", "turf", "turn", "twin", "type", "unit", "urge",
  "vale", "vane", "vast", "veer", "veil", "vent", "vest", "vibe",
  "view", "vine", "void", "volt", "vote", "wade", "wait", "wake",
  "walk", "wall", "warm", "warn", "warp", "wave", "weld", "well",
  "west", "whip", "whir", "wide", "wild", "wind", "wing", "wink",
  "wins", "wire", "wise", "wish", "wolf", "wood", "word", "work",
  "wrap", "yard", "year", "zeal", "zero", "zest", "zinc", "zone",
];

const MEDIUM_WORDS = [
  "after", "agile", "ahead", "amber", "angle", "arena", "arrow", "atlas",
  "badge", "beach", "blade", "blast", "blaze", "blend", "blink", "blitz",
  "block", "bloom", "board", "boost", "bound", "brace", "brake", "brand",
  "brave", "break", "brief", "brisk", "broad", "brook", "brush", "build",
  "burst", "cabin", "cable", "canyon", "carbon", "cargo", "carve", "catch",
  "cedar", "chain", "champ", "charge", "chart", "chase", "check", "cheer",
  "chief", "chill", "chime", "chord", "chrome", "claim", "clamp", "clash",
  "class", "clean", "clear", "click", "cliff", "climb", "clock", "close",
  "cloud", "clutch", "coach", "coast", "cobalt", "cobra", "comet", "copper",
  "coral", "corner", "cosmic", "coupe", "course", "cover", "craft", "crane",
  "crank", "crisp", "cross", "crowd", "crown", "cruise", "crush", "curve",
  "cycle", "daring", "delta", "depot", "depth", "derby", "desert", "diesel",
  "direct", "dodge", "double", "draft", "dream", "drift", "drill", "drive",
  "driver", "drone", "eagle", "early", "earth", "elite", "ember", "energy",
  "engine", "enter", "entry", "equal", "equip", "escape", "evade", "event",
  "exact", "excel", "extra", "falcon", "faster", "fender", "ferry", "fiber",
  "field", "fiery", "fifth", "final", "finish", "first", "flair", "flame",
  "flank", "flare", "flash", "fleet", "flick", "flight", "flint", "float",
  "floor", "fluid", "flush", "flying", "focus", "force", "forge", "forte",
  "frame", "fresh", "front", "frost", "fusion", "future", "gantry", "garage",
  "gauge", "ghost", "giant", "gilded", "glade", "glare", "glass", "glaze",
  "gleam", "glide", "glint", "globe", "glory", "gloss", "glove", "golden",
  "grace", "grade", "grain", "grand", "grant", "graph", "grasp", "gravel",
  "great", "green", "grill", "grind", "groove", "group", "grove", "growl",
  "guard", "guide", "gusto", "harbor", "hardy", "haste", "hatch", "haven",
  "hazel", "heart", "heavy", "helix", "helmet", "heroic", "honor", "hover",
  "hybrid", "hyper", "ideal", "ignite", "impact", "index", "indigo", "inner",
  "input", "intake", "island", "ivory", "jewel", "joint", "jolly", "joust",
  "judge", "jumbo", "karma", "kayak", "knack", "knock", "label", "lagoon",
  "lance", "large", "laser", "latch", "later", "launch", "layer", "leader",
  "learn", "least", "leave", "ledge", "legend", "lemon", "level", "lever",
  "light", "limit", "linear", "liner", "lively", "local", "lodge", "lofty",
  "logic", "lotus", "lounge", "loyal", "lucid", "lucky", "lumen", "lunar",
  "lunge", "luster", "luxury", "lyric", "macro", "magic", "magma", "magnet",
  "major", "maker", "mango", "maple", "march", "margin", "marina", "marine",
  "marker", "market", "master", "match", "matrix", "maxim", "meadow", "medal",
  "media", "mellow", "memory", "mentor", "merge", "merit", "metal", "meter",
  "meteor", "metro", "micro", "midst", "might", "mighty", "minor", "mirage",
  "mirror", "misty", "mixer", "mobile", "model", "modern", "module", "moment",
  "motion", "motive", "motor", "motto", "mount", "mover", "mural", "music",
  "mystic", "narrow", "nation", "native", "nature", "nearby", "nearly", "nebula",
  "nectar", "nerve", "neural", "nexus", "niche", "nickel", "nifty", "night",
  "nimble", "nitro", "noble", "nomad", "nordic", "normal", "north", "notch",
  "notice", "notion", "novel", "nozzle", "nudge", "number", "oasis", "object",
  "obtain", "ocean", "octane", "octave", "offset", "olive", "omega", "online",
  "onset", "onward", "opener", "opera", "optic", "option", "oracle", "orange",
  "orbit", "orchid", "order", "orient", "origin", "osprey", "outer", "outfit",
  "outlet", "output", "outrun", "outset", "oxide", "oxygen", "ozone", "pacer",
  "packet", "paddle", "palace", "panel", "paper", "parade", "parcel", "pastel",
  "patch", "patio", "patrol", "pause", "peace", "peach", "pearl", "pebble",
  "pedal", "pencil", "pepper", "perch", "period", "permit", "petrol", "phase",
  "phone", "photo", "photon", "phrase", "piano", "pickup", "piece", "pierce",
  "pillar", "pilot", "pinch", "piston", "pitch", "pivot", "pixel", "place",
  "placid", "plain", "plane", "planet", "plank", "plasma", "plate", "plaza",
  "pledge", "plenty", "plume", "plunge", "plural", "plush", "pocket", "podium",
  "poetic", "point", "poise", "polar", "polish", "polite", "portal", "porter",
  "poster", "potent", "powder", "power", "praise", "primal", "prime", "prism",
  "prize", "probe", "profit", "prompt", "proof", "propel", "proper", "proton",
  "proud", "prove", "prowl", "pulsar", "pulse", "punch", "purely", "purple",
  "pursue", "puzzle", "pylon", "python", "quake", "quark", "quarry", "quart",
  "quartz", "queen", "quench", "query", "quest", "queue", "quick", "quiet",
  "quill", "quilt", "quirk", "quite", "quiver", "quota", "quote", "racer",
  "racing", "radar", "radial", "radio", "radius", "rafter", "raider", "raise",
  "rally", "ramble", "ranch", "random", "ranger", "rapid", "raptor", "rating",
  "ratio", "raven", "ravine", "razor", "reach", "react", "reader", "ready",
  "realm", "reason", "rebel", "reboot", "reborn", "recall", "recent", "recoil",
  "record", "recoup", "reduce", "refine", "reflex", "reform", "refuel", "regain",
  "regal", "regard", "region", "reign", "rejoin", "relate", "relax", "relay",
  "relic", "relief", "relish", "reload", "remain", "remake", "remark", "remind",
  "remix", "remote", "remove", "rename", "render", "renew", "renown", "repair",
  "repeat", "replay", "reply", "report", "rescue", "reset", "resin", "resist",
  "resize", "resort", "result", "resume", "retain", "retake", "retro", "retry",
  "retune", "return", "revamp", "reveal", "reverb", "review", "revise", "revive",
  "reward", "rewind", "rework", "rhythm", "ribbon", "richer", "riddle", "rider",
  "ridge", "riding", "right", "rigid", "rigor", "ripple", "riser", "rising",
  "ritual", "rival", "river", "rivet", "roamer", "roast", "robin", "robot",
  "robust", "rocker", "rocket", "rocky", "rodeo", "roller", "rookie", "roster",
  "rotary", "rotate", "rotor", "rough", "round", "route", "router", "rover",
  "royal", "rubber", "rudder", "rugged", "ruler", "rumba", "rumble", "runner",
  "runoff", "runway", "rural", "russet", "rustic", "saber", "sable", "sacred",
  "saddle", "safari", "safety", "sailor", "salute", "salvo", "samba", "sample",
  "sandy", "satin", "saturn", "saver", "saving", "savor", "savory", "savvy",
  "scale", "scenic", "scent", "scoop", "scoot", "scope", "scorch", "score",
  "scour", "scout", "screen", "scribe", "script", "scroll", "scuba", "sculpt",
  "scurry", "search", "season", "seaway", "second", "secret", "sector", "secure",
  "sedan", "seeker", "select", "sender", "senior", "sense", "sensor", "sentry",
  "sepia", "sequel", "serene", "serial", "series", "serve", "server", "servo",
  "settle", "setup", "seven", "shade", "shadow", "shaft", "shaker", "shape",
  "shard", "share", "shark", "sharp", "sheen", "sheer", "sheet", "shelf",
  "shell", "shield", "shift", "shine", "shiner", "shiny", "shock", "shore",
  "short", "shout", "shovel", "shower", "shrewd", "shrine", "shroud", "shunt",
  "sienna", "sierra", "siesta", "sight", "sigma", "signal", "signed", "signet",
  "silent", "silica", "silken", "silky", "silver", "simmer", "simple", "simply",
  "singer", "single", "siren", "sixth", "sixty", "sizzle", "skate", "skater",
  "sketch", "skier", "skiff", "skill", "skyway", "slack", "slant", "slash",
  "slate", "sleek", "sleep", "sleigh", "slice", "slick", "slide", "slider",
  "slight", "sling", "sliver", "slogan", "sloop", "slope", "smooth", "snack",
  "snappy", "snare", "snatch", "sneak", "snowy", "soarer", "soccer", "social",
  "socket", "sodium", "soften", "softly", "solace", "solar", "solder", "solely",
  "solemn", "solid", "solve", "solver", "sonar", "sonata", "sonic", "sonnet",
  "sooner", "soothe", "sorbet", "sortie", "sound", "source", "south", "space",
  "spade", "spare", "spark", "sparky", "sparse", "spawn", "speak", "spear",
  "speck", "speech", "speed", "speedy", "spell", "spend", "spice", "spicy",
  "spider", "spike", "spiky", "spill", "spine", "spiral", "spire", "spirit",
  "splash", "splice", "spline", "splint", "split", "spoke", "spoken", "sponge",
  "spool", "spoon", "sport", "sporty", "spout", "sprawl", "spray", "spread",
  "spree", "sprig", "sprite", "sprout", "spruce", "sprung", "spunky", "spurt",
  "squad", "squall", "square", "stable", "stack", "staff", "stage", "stair",
  "stake", "stalk", "stall", "stamp", "stand", "stanza", "staple", "stare",
  "stark", "starry", "start", "stash", "state", "static", "stator", "statue",
  "status", "steady", "steam", "steed", "steel", "steely", "steep", "steer",
  "stereo", "stern", "stick", "sticky", "stiff", "still", "stilt", "sting",
  "stint", "stitch", "stock", "stoic", "stoke", "stoker", "stomp", "stone",
  "stony", "stool", "stoop", "store", "stork", "storm", "stormy", "story",
  "stout", "stove", "strain", "strait", "strand", "strata", "straw", "stray",
  "streak", "stream", "street", "stress", "strict", "stride", "strike", "string",
  "stripe", "strive", "strobe", "stroke", "stroll", "strong", "struck", "strung",
  "strut", "studio", "study", "stunt", "sturdy", "style", "stylus", "suave",
  "subdue", "submit", "subset", "subtle", "suburb", "subway", "sudden", "suede",
  "sugar", "summer", "summit", "summon", "sundae", "sunlit", "sunny", "sunray",
  "sunset", "super", "superb", "supple", "supply", "surely", "surfer", "surge",
  "survey", "sushi", "svelte", "swarm", "swatch", "sweep", "sweet", "swell",
  "swept", "swerve", "swift", "swing", "swipe", "swirl", "swish", "switch",
  "swivel", "swoop", "sword", "sylvan", "symbol", "syntax", "synth", "syrup",
  "system", "tackle", "taiga", "tailor", "talent", "tally", "talon", "tandem",
  "tango", "tangy", "tanker", "taper", "target", "tarmac", "tartan", "taste",
  "tasty", "taunt", "tavern", "tawny", "teach", "techno", "temple", "tempo",
  "tender", "tenet", "tennis", "tenor", "tense", "tensor", "tenth", "terse",
  "tesla", "tester", "tether", "thank", "theme", "theory", "there", "thick",
  "thing", "think", "third", "thirty", "thorn", "though", "thread", "three",
  "threw", "thrice", "thrift", "thrill", "thrive", "throat", "throne", "throng",
  "throw", "thrown", "thrust", "thumb", "thump", "thwart", "thyme", "ticker",
  "ticket", "tickle", "tidal", "tidbit", "tiger", "tight", "tilde", "tiller",
  "timber", "timbre", "timely", "timer", "timing", "tinder", "tingle", "tinker",
  "tinsel", "tiptoe", "tiptop", "titan", "title", "toast", "toasty", "today",
  "toggle", "token", "tonal", "toner", "tonic", "topaz", "topic", "topple",
  "torch", "torque", "torrid", "total", "totem", "toucan", "touch", "tough",
  "tourer", "towel", "tower", "trace", "tracer", "track", "tract", "trade",
  "trader", "trail", "train", "trait", "trance", "travel", "tread", "treat",
  "treaty", "treble", "tremor", "trench", "trend", "trendy", "triad", "trial",
  "tribal", "tribe", "trick", "tricky", "trifle", "trill", "triple", "tripod",
  "triton", "trivia", "troika", "troll", "troop", "trope", "trophy", "tropic",
  "troupe", "trout", "trove", "trowel", "truce", "truck", "trudge", "truly",
  "trump", "trunk", "truss", "trust", "trusty", "truth", "tryout", "tulip",
  "tumble", "tumult", "tundra", "tuner", "tuneup", "tunic", "tuning", "tunnel",
  "turbo", "turret", "turtle", "tussle", "tutor", "tuxedo", "twang", "tweak",
  "tweed", "twelve", "twenty", "twice", "twill", "twine", "twinge", "twirl",
  "twist", "twisty", "twitch", "tycoon", "typing", "typist", "ultra", "umber",
  "umbra", "umpire", "unbolt", "unbox", "uncoil", "under", "undock", "unfold",
  "unfurl", "unhook", "unify", "union", "unique", "unison", "unite", "united",
  "unity", "unless", "unlike", "unlink", "unload", "unlock", "unpack", "unplug",
  "unreal", "unreel", "unroll", "unseal", "until", "unveil", "unwind", "unwrap",
  "unzip", "upbeat", "update", "upheld", "uphill", "uphold", "upland", "uplift",
  "uplink", "upload", "upmost", "uprise", "uproar", "upset", "upshot", "upside",
  "uptake", "uptick", "uptime", "uptown", "upturn", "upward", "upwind", "urban",
  "urbane", "urgent", "usable", "usage", "useful", "usher", "usual", "utmost",
  "utopia", "utter", "vacant", "vacate", "vacuum", "valet", "valid", "valley",
  "valor", "value", "valued", "valve", "vanish", "vapor", "varied", "vault",
  "vaunt", "vector", "velour", "velvet", "vendor", "veneer", "venue", "verbal",
  "verge", "verify", "verity", "vernal", "verse", "versus", "vertex", "verve",
  "vesper", "vessel", "viable", "victor", "video", "viewer", "vigil", "vigor",
  "viking", "villa", "vinyl", "viola", "violet", "violin", "viper", "viral",
  "virtue", "visage", "vision", "visit", "visor", "vista", "visual", "vital",
  "vivid", "vixen", "vocal", "vogue", "voice", "volley", "volume", "vortex",
  "voter", "votive", "vouch", "vowel", "voyage", "vulcan", "wafer", "waffle",
  "wager", "wagon", "waiter", "waive", "waken", "walker", "wallet", "walnut",
  "walrus", "waltz", "wander", "warden", "warmer", "warmly", "warmth", "wasabi",
  "washer", "watch", "water", "waver", "wealth", "weasel", "weave", "weaver",
  "wedge", "weekly", "weigh", "weight", "welder", "whale", "wharf", "wheat",
  "wheel", "where", "which", "whiff", "while", "whimsy", "whirl", "whisk",
  "white", "whole", "wholly", "whoosh", "wicket", "widely", "widen", "widget",
  "width", "wield", "wiggle", "wilder", "wildly", "willow", "winch", "window",
  "windup", "windy", "winery", "winged", "winner", "winter", "wintry", "wiper",
  "wiring", "wisdom", "wisely", "wispy", "witty", "wizard", "wobble", "wombat",
  "wonder", "wooden", "woofer", "worker", "world", "worth", "worthy", "would",
  "woven", "wreath", "wrench", "wrist", "write", "writer", "yacht", "yarrow",
  "yearly", "yearn", "yellow", "yield", "yodel", "yogurt", "yonder", "young",
  "youth", "zebra", "zenith", "zephyr", "zesty", "zigzag", "zinnia", "zipper",
  "zippy", "zircon", "zodiac", "zoning",
];

const LONG_WORDS = [
  "aerofoil", "altitude", "backfire", "baseline", "breakout", "burnout",
  "cadence", "caliper", "cascade", "catalyst", "champion", "chassis",
  "checkered", "chicane", "circuit", "coastal", "cockpit", "crimson",
  "cruiser", "cyclone", "daybreak", "deflect", "diffuser", "downforce",
  "downshift", "dragster", "dynamic", "eclipse", "electric", "elevate",
  "emerald", "endurance", "exhaust", "express", "fastback", "fastlane",
  "fireball", "flagship", "flywheel", "formula", "forward", "fullbore",
  "gearbox", "grandeur", "gravity", "hairpin", "halcyon", "harmonic",
  "headlamp", "headwind", "highway", "horizon", "ignition", "impulse",
  "inertia", "injector", "interval", "journey", "keystone", "kinetic",
  "landmark", "laptimer", "lifetime", "lightning", "manifold", "marathon",
  "maximum", "meridian", "midnight", "momentum", "monsoon", "mustang",
  "navigate", "nitrogen", "nocturne", "odometer", "outlast", "outpace",
  "overcast", "overhaul", "overpass", "overtake", "paceline", "paddock",
  "panoramic", "parallel", "pathway", "pendulum", "phoenix", "pioneer",
  "pitlane", "pitstop", "platinum", "position", "precision", "prelude",
  "premier", "pressure", "progress", "prologue", "pursuit", "qualify",
  "quantum", "radiance", "radiator", "rampage", "redline", "reflexes",
  "release", "reserve", "resonate", "revival", "ricochet", "riviera",
  "roadster", "roadway", "rollcage", "sapphire", "scramble", "sentinel",
  "sequence", "shimmer", "shortcut", "sidewall", "silicone", "skyline",
  "slingshot", "solstice", "spectrum", "speedway", "spindle", "splitter",
  "spoiler", "sprinter", "stadium", "stallion", "starlight", "steering",
  "straight", "strategy", "streamer", "sunburst", "sundown", "sunlight",
  "sunrise", "supercar", "tailwind", "tangerine", "telemetry", "tempest",
  "terminal", "throttle", "thunder", "titanium", "topspeed", "tornado",
  "traction", "transfer", "traverse", "triumph", "turbine", "twilight",
  "ultimate", "updraft", "upgrade", "upshift", "vanguard", "velocity",
  "venturi", "vermilion", "vibrant", "victory", "voltage", "whirlwind",
  "wildfire", "wingtip",
];

const TURBO_WORDS = [
  "apex", "nitro", "turbo", "drift", "spark", "surge", "blaze", "blitz",
  "boost", "flash", "flare", "glide", "ignite", "launch", "octane", "podium",
  "pulsar", "quasar", "rapid", "redline", "rocket", "shift", "sonic", "sprint",
  "streak", "thrust", "torque", "vortex", "zenith", "velocity",
];

const SHORT_TURBO_WORDS = TURBO_WORDS.filter((w) => w.length <= 6);

const cleanList = (list: string[]): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const w = raw.trim().toLowerCase();
    if (/^[a-z]{3,10}$/.test(w) && !seen.has(w)) {
      seen.add(w);
      out.push(w);
    }
  }
  return out;
};

const POOLS = {
  launch: cleanList(LAUNCH_WORDS),
  short: cleanList(SHORT_WORDS),
  medium: cleanList(MEDIUM_WORDS),
  long: cleanList(LONG_WORDS),
  turbo: cleanList(TURBO_WORDS),
  shortTurbo: cleanList(SHORT_TURBO_WORDS),
};

function shuffleCopy(items: string[]): string[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export class WordDeck {
  private difficulty: DifficultyId;
  private nextId = 1;
  private drawnCount = 0;
  private recent: string[] = [];
  private bags: Record<keyof typeof POOLS, string[]> = {
    launch: [],
    short: [],
    medium: [],
    long: [],
    turbo: [],
    shortTurbo: [],
  };

  constructor(difficulty: DifficultyId) {
    this.difficulty = difficulty;
    this.reset(difficulty);
  }

  reset(difficulty: DifficultyId): void {
    this.difficulty = difficulty;
    this.drawnCount = 0;
    this.recent = [];
    this.bags = {
      launch: shuffleCopy(POOLS.launch),
      short: shuffleCopy(POOLS.short),
      medium: shuffleCopy(POOLS.medium),
      long: shuffleCopy(POOLS.long),
      turbo: shuffleCopy(POOLS.turbo),
      shortTurbo: shuffleCopy(POOLS.shortTurbo),
    };
  }

  private drawFrom(pool: keyof typeof POOLS): string {
    for (let attempt = 0; attempt < 12; attempt++) {
      if (this.bags[pool].length === 0) {
        this.bags[pool] = shuffleCopy(POOLS[pool]);
      }
      const word = this.bags[pool].pop()!;
      if (!this.recent.includes(word)) {
        this.recent.push(word);
        if (this.recent.length > 26) this.recent.shift();
        return word;
      }
    }
    return POOLS[pool][Math.floor(Math.random() * POOLS[pool].length)];
  }

  next(): WordEntry {
    this.drawnCount += 1;
    const cfg = DIFFICULTIES[this.difficulty];

    // Snappy launch word for exhilarating off-the-line sprint
    if (this.drawnCount === 1) {
      return {
        id: this.nextId++,
        text: this.drawFrom("launch"),
        isTurbo: false,
      };
    }

    // Periodic bonus gold Turbo Word
    if (this.drawnCount % cfg.turboEvery === 0) {
      return {
        id: this.nextId++,
        text: this.drawFrom(this.difficulty === "street" ? "shortTurbo" : "turbo"),
        isTurbo: true,
      };
    }

    const r = Math.random();
    let pool: "short" | "medium" | "long" = "medium";
    if (r < cfg.wordMix.short) {
      pool = "short";
    } else if (r < cfg.wordMix.short + cfg.wordMix.medium) {
      pool = "medium";
    } else {
      pool = "long";
    }

    return {
      id: this.nextId++,
      text: this.drawFrom(pool),
      isTurbo: false,
    };
  }
}
