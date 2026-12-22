import { DIFFICULTIES } from "./constants";
import type { DifficultyId, WordEntry, WordPackId } from "./types";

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

const CODING_SHORT = [
  "api", "app", "arg", "bin", "bit", "bug", "cli", "cmd", "cpu", "css",
  "dev", "div", "dns", "doc", "dom", "env", "eof", "err", "git", "gui",
  "hex", "int", "ipc", "jsx", "key", "let", "lib", "log", "map", "mod",
  "net", "npm", "obj", "ops", "orm", "pad", "pid", "pkg", "pod", "pop",
  "put", "ram", "raw", "ref", "req", "res", "rpc", "run", "sdk", "set",
  "sql", "src", "ssh", "ssl", "svg", "tab", "tag", "tcp", "tsx", "tty",
  "udp", "uri", "url", "var", "vim", "vue", "web", "xml", "yml", "zip",
];

const CODING_MEDIUM = [
  "array", "async", "await", "batch", "block", "branch", "build", "bytes",
  "cache", "catch", "chunk", "class", "clone", "cloud", "codec", "const",
  "debug", "defer", "delta", "deploy", "docker", "emit", "enum", "error",
  "event", "false", "fetch", "fiber", "field", "files", "float", "frame",
  "graph", "guard", "hash", "hooks", "index", "input", "layer", "linux",
  "local", "logic", "macro", "match", "merge", "mixin", "modal", "model",
  "mount", "mutex", "nodes", "oauth", "panic", "param", "parse", "patch",
  "paths", "pipes", "pixel", "ports", "print", "props", "proxy", "query",
  "queue", "react", "redis", "regex", "reply", "reset", "retry", "route",
  "scala", "scope", "shell", "slice", "solid", "spawn", "stack", "stage",
  "state", "store", "style", "super", "swift", "table", "throw", "token",
  "trace", "trait", "tuple", "types", "union", "valid", "value", "watch",
  "while", "yield",
];

const CODING_LONG = [
  "abstract", "adapter", "algorithm", "allocate", "annotate", "artifact",
  "assembly", "backbone", "backend", "boolean", "bundler", "callback",
  "checkbox", "checksum", "closure", "cluster", "compile", "compiler",
  "compute", "console", "context", "database", "debugger", "declare",
  "default", "desktop", "devtools", "dispatch", "element", "emitter",
  "endpoint", "entries", "execute", "exports", "factory", "favicon",
  "feature", "firewall", "fixture", "flexbox", "fragment", "frontend",
  "function", "gateway", "generic", "handler", "hashmap", "headers",
  "hydrate", "imports", "indexed", "inherit", "install", "instance",
  "integer", "iterate", "iterator", "jsonrpc", "keyboard", "latency",
  "library", "linking", "listbox", "loading", "manifest", "mapping",
  "markdown", "measure", "methods", "metrics", "migrate", "modules",
  "monitor", "mutation", "network", "nodeenv", "objects", "offline",
  "opacity", "operand", "options", "outline", "overflow", "package",
  "padding", "payload", "persist", "pipeline", "pointer", "polling",
  "postcss", "preload", "preview", "primary", "private", "process",
  "profile", "promise", "protocol", "publish", "queries", "quantum",
  "rebuild", "records", "reducer", "refactor", "refresh", "release",
  "renderer", "replica", "request", "resolve", "response", "restart",
  "routing", "runtime", "sandbox", "scaffold", "scanner", "schemas",
  "scripts", "segment", "session", "setting", "shaders", "sidebar",
  "signals", "sitemap", "snapshot", "sockets", "sorting", "spinner",
  "storage", "streams", "strings", "structs", "styling", "subtree",
  "summary", "surface", "symbols", "synapse", "systemd", "tailwind",
  "targets", "terminal", "testing", "texture", "threads", "throttle",
  "timeout", "tooling", "tooltip", "tracker", "traffic", "trigger",
  "tsconfig", "typedef", "unicode", "unknown", "updates", "upgrade",
  "utility", "validate", "version", "viewport", "virtual", "visible",
  "webpack", "website", "websocket", "widgets", "workers", "wrapper",
];

const HARD_SHORT = [
  "abyss", "acme", "adze", "apex", "aqua", "arch", "army", "atom", "avid",
  "axis", "axle", "azur", "balk", "bard", "bask", "bevy", "bias", "bleak",
  "blip", "bloc", "blur", "boon", "brag", "bred", "brig", "brow", "bulk",
  "buoy", "burp", "buzz", "byte", "calk", "calm", "cape", "cast", "chasm",
  "clef", "clog", "clot", "coax", "coif", "cork", "coup", "cozy", "cram",
  "crib", "crow", "crux", "crypt", "cube", "cuff", "curb", "cyst", "daft",
  "dank", "daze", "deft", "dewy", "dirge", "dour", "drab", "dreg", "dusk",
  "dyad", "eddy", "envy", "epic", "etch", "even", "exam", "exit", "expo",
  "fact", "fawn", "feud", "fiat", "fizz", "flax", "flay", "flea", "flex",
  "flip", "flux", "foal", "foil", "foul", "fray", "fume", "funk", "fury",
  "fuse", "fuzz", "gait", "gale", "gawk", "gaze", "gear", "germ", "gild",
  "gist", "glib", "glob", "glum", "gnat", "gnaw", "goad", "golf", "gong",
  "gore", "gory", "gout", "gown", "grab", "grad", "gram", "gray", "grew",
  "grid", "grim", "grin", "grit", "grog", "grub", "gulf", "gull", "gulp",
  "gush", "gust", "gypsy", "gyro", "hack", "hail", "hale", "half", "hall",
  "halo", "halt", "hand", "hang", "hard", "hare", "hark", "harm", "harp",
  "hash", "haste", "haul", "have", "hawk", "haze", "hazy", "head", "heal",
  "heap", "hear", "heat", "heed", "heel", "heft", "heir", "held", "helm",
  "help", "hemp", "herb", "herd", "hero", "hewn", "hick", "hide", "high",
  "hike", "hill", "hilt", "hind", "hint", "hire", "hiss", "hive", "hoax",
  "hock", "hold", "hole", "holy", "home", "hone", "honk", "hood", "hoof",
  "hook", "hoop", "hoot", "hope", "horn", "hose", "host", "hour", "howl",
  "huff", "huge", "hulk", "hull", "hump", "hunk", "hunt", "hurl", "hurt",
  "hush", "husk", "hymn", "hype", "ibex", "icon", "idea", "idle", "idly",
  "idol", "iffy", "inch", "info", "inks", "inky", "into", "ions", "iris",
  "iron", "isle", "itch", "item", "jade", "jail", "jamb", "jape", "jaws",
  "jazz", "jean", "jeer", "jell", "jerk", "jest", "jibe", "jilt", "jinx",
  "jive", "jobs", "jock", "join", "joke", "jolt", "jowl", "joys", "judo",
  "jugs", "jump", "june", "junk", "jury", "just", "jute", "kale", "keel",
  "keen", "keep", "kelp", "keno", "kept", "kerb", "keys", "khan", "kick",
  "kids", "kill", "kiln", "kilt", "kind", "king", "kink", "kiss", "kite",
  "kith", "kits", "kiwi", "knee", "knew", "knit", "knob", "knot", "know",
  "koan", "kohl", "kudo", "labs", "lace", "lack", "lacy", "lade", "lady",
  "lair", "lake", "lamb", "lame", "lamp", "land", "lane", "lank", "laps",
  "lard", "lark", "lash", "lass", "last", "late", "lath", "laud", "lava",
  "lawn", "laws", "lays", "lazy", "lead", "leaf", "leak", "lean", "leap",
  "leek", "leer", "left", "legs", "lend", "lens", "lent", "less", "lest",
  "levy", "lewd", "liar", "lick", "lids", "lied", "lien", "lies", "life",
  "lift", "like", "lilt", "lily", "limb", "lime", "limn", "limo", "limp",
  "line", "link", "lint", "lion", "lips", "lisp", "list", "lite", "live",
  "load", "loaf", "loam", "loan", "lobe", "lobs", "loch", "lock", "loco",
  "lode", "loft", "loge", "logo", "loin", "lone", "long", "look", "loom",
  "loon", "loop", "loot", "lope", "lord", "lore", "lorn", "lose", "loss",
  "lost", "loth", "lots", "loud", "lout", "love", "lows", "luau", "lube",
  "luck", "luff", "luge", "lugs", "lull", "lump", "lune", "lung", "lure",
  "lurk", "lush", "lust", "lute", "luxe", "lynx", "lyre", "mace", "mach",
  "made", "mage", "magi", "maid", "mail", "maim", "main", "make", "male",
  "mall", "malt", "mama", "mane", "many", "maps", "mare", "mark", "marl",
  "mars", "mart", "mash", "mask", "mass", "mast", "mate", "math", "mats",
  "maul", "maze", "mead", "meal", "mean", "meat", "meek", "meet", "meld",
  "melt", "memo", "mend", "menu", "meow", "mere", "mesa", "mesh", "mess",
  "meta", "mete", "mewl", "mica", "mice", "midi", "mien", "miff", "mike",
  "mild", "mile", "milk", "mill", "mime", "mind", "mine", "mini", "mink",
  "mint", "minx", "mire", "mirk", "miss", "mist", "mite", "mitt", "moan",
  "moat", "mobs", "mock", "mode", "mods", "mold", "mole", "moll", "molt",
  "monk", "mono", "mood", "moon", "moor", "moot", "mope", "mops", "more",
  "morn", "moss", "most", "mote", "moth", "move", "mown", "much", "muck",
  "muds", "muff", "mugs", "mule", "mull", "mumm", "murk", "muse", "mush",
  "musk", "must", "mute", "mutt", "myna", "myth", "onyx", "oxide", "pylon",
  "quark", "quash", "quill", "quirk", "quorum", "sphinx", "syntax", "vortex",
  "waltz", "zephyr", "zinc", "zircon",
];

const HARD_MEDIUM = [
  "abrupt", "abyss", "acumen", "aegis", "affix", "agape", "alibi", "alloy",
  "aloft", "amaze", "amber", "ambush", "amends", "amethyst", "amuck", "anarch",
  "anew", "angst", "anklet", "annex", "antic", "anvil", "aorta", "apathy",
  "apnea", "apron", "aptly", "arbor", "ardor", "arena", "argot", "aroma",
  "array", "arrow", "arson", "ashen", "askew", "aspen", "assay", "asset",
  "atone", "attic", "audio", "augur", "aural", "avail", "avert", "avian",
  "avoid", "await", "awake", "award", "aware", "awash", "awful", "awoke",
  "axial", "axiom", "azure", "bacon", "badge", "badly", "bagel", "baggy",
  "baker", "balmy", "banal", "banjo", "barge", "baron", "basal", "basic",
  "basil", "basin", "basis", "baste", "batch", "bathe", "baton", "batty",
  "bawdy", "bayou", "beach", "beady", "beard", "beast", "beech", "beefy",
  "befit", "began", "begat", "beget", "begin", "begun", "being", "belch",
  "belie", "belle", "belly", "below", "bench", "beret", "berry", "berth",
  "beset", "betel", "bevel", "bezel", "bible", "bicep", "biddy", "bigot",
  "bilge", "billy", "binge", "bingo", "biome", "birch", "birth", "bison",
  "bitty", "black", "blade", "blame", "bland", "blank", "blare", "blast",
  "blaze", "bleak", "bleat", "bleed", "bleep", "blend", "bless", "blimp",
  "blind", "blink", "bliss", "blitz", "bloat", "block", "bloke", "blond",
  "blood", "bloom", "blown", "bluer", "bluff", "blunt", "blurb", "blurt",
  "blush", "board", "boast", "bobby", "boney", "bongo", "bonus", "booby",
  "boost", "booth", "booty", "booze", "boozy", "borax", "borne", "bosom",
  "bossy", "botch", "bough", "boule", "bound", "bowel", "boxer", "brace",
  "braid", "brain", "brake", "brand", "brash", "brass", "brave", "bravo",
  "brawl", "brawn", "bread", "break", "breed", "briar", "bribe", "brick",
  "bride", "brief", "brine", "bring", "brink", "briny", "brisk", "broad",
  "broil", "broke", "brood", "brook", "broom", "broth", "brown", "brunt",
  "brush", "brute", "buddy", "budge", "buggy", "bugle", "build", "built",
  "bulge", "bulky", "bully", "bunch", "bunny", "burly", "burnt", "burst",
  "bused", "bushy", "butch", "butte", "buxom", "buyer", "bylaw", "cabal",
  "cabby", "cabin", "cable", "cacao", "cache", "cacti", "caddy", "cadet",
  "cagey", "cairn", "camel", "cameo", "canal", "candy", "canny", "canoe",
  "canon", "caper", "caput", "carat", "cargo", "carol", "carry", "carve",
  "caste", "catch", "cater", "catty", "caulk", "cause", "cavil", "cease",
  "cedar", "cello", "chafe", "chaff", "chain", "chair", "chalk", "champ",
  "chant", "chaos", "chard", "charm", "chart", "chase", "chasm", "cheap",
  "cheat", "check", "cheek", "cheer", "chess", "chest", "chick", "chide",
  "chief", "child", "chili", "chill", "chime", "china", "chirp", "chock",
  "choir", "choke", "chord", "chore", "chose", "chuck", "chump", "chunk",
  "churn", "chute", "cider", "cigar", "cinch", "circa", "civic", "civil",
  "clack", "claim", "clamp", "clang", "clank", "clash", "clasp", "class",
  "clean", "clear", "cleat", "cleft", "clerk", "click", "cliff", "climb",
  "cling", "clink", "cloak", "clock", "clone", "close", "cloth", "cloud",
  "clout", "clove", "clown", "cluck", "clued", "clump", "clung", "coach",
  "coast", "cobra", "cocoa", "colon", "color", "comet", "comfy", "comic",
  "comma", "conch", "condo", "conic", "copse", "coral", "corer", "corny",
  "couch", "cough", "could", "count", "coupe", "court", "coven", "cover",
  "covet", "covey", "cower", "coyly", "crack", "craft", "cramp", "crane",
  "crank", "crash", "crass", "crate", "crave", "crawl", "craze", "crazy",
  "creak", "cream", "credo", "creed", "creek", "creep", "creme", "crepe",
  "crept", "cress", "crest", "crick", "cried", "crier", "crime", "crimp",
  "crisp", "croak", "crock", "crone", "crony", "crook", "cross", "croup",
  "crowd", "crown", "crude", "cruel", "crumb", "crump", "crush", "crust",
  "crypt", "cubic", "cumin", "curio", "curly", "curry", "curse", "curve",
  "curvy", "cutie", "cyber", "cycle", "cynic", "fjord", "glyph", "lymph",
  "nymph", "pique", "proxy", "quail", "quake", "qualm", "quark", "quart",
  "quash", "quasi", "queen", "queer", "quell", "query", "quest", "queue",
  "quick", "quiet", "quill", "quilt", "quirk", "quite", "quota", "quote",
  "quoth", "rhythm", "sphinx", "syntax", "zephyr", "zesty", "zircon",
];

const HARD_LONG = [
  "alchemy", "ambiguity", "anarchy", "anomaly", "aperture", "apocalypse",
  "archipelago", "asymmetry", "axiom", "azimuth", "bizarre", "blizzard",
  "cacophony", "catalyst", "chrysalis", "cognizant", "conundrum",
  "crescendo", "cryptic", "cyclonic", "dazzling", "dichotomy", "dystopia",
  "eccentric", "echelon", "enigma", "ephemeral", "equinox", "esoteric",
  "euphoria", "exquisite", "fibonacci", "flamboyant", "frequency",
  "galvanize", "glyph", "gossamer", "halcyon", "hyperbola", "hypnosis",
  "ichor", "ignis", "illusion", "impervious", "incognito", "inertia",
  "infinitum", "intrepid", "iridescent", "juxtapose", "kaleidoscope",
  "kinetic", "labyrinth", "luminary", "maelstrom", "magnanimous", "mnemonic",
  "monolith", "myriad", "nebulous", "nocturnal", "oblivion", "obsidian",
  "odyssey", "omniscient", "onomatopoeia", "oscillate", "oxymoron",
  "panacea", "paradigm", "paradox", "pendulum", "penumbra", "periphery",
  "perpetual", "phantom", "phenomenon", "phosphor", "pinnacle", "polymath",
  "pragmatic", "precarious", "prodigy", "prophecy", "proximity", "quadratic",
  "quadrant", "quagmire", "quandary", "quantum", "quicksilver", "quintessence",
  "quixotic", "rhapsody", "ricochet", "serendipity", "silhouette", "soliloquy",
  "somnambulist", "spectrum", "spherical", "staccato", "stratosphere",
  "symphony", "synchronicity", "synthesis", "talisman", "tapestry",
  "telemetry", "tempest", "threshold", "trajectory", "translucent",
  "turbulence", "ubiquitous", "umbrage", "unanimous", "velocity", "verbatim",
  "vermilion", "vertigo", "vortex", "wavelength", "whimsical", "whirlwind",
  "xylophone", "zealotry", "zenithal", "zephyr",
];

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
  codingShort: cleanList(CODING_SHORT),
  codingMedium: cleanList(CODING_MEDIUM),
  codingLong: cleanList(CODING_LONG),
  hardShort: cleanList(HARD_SHORT),
  hardMedium: cleanList(HARD_MEDIUM),
  hardLong: cleanList(HARD_LONG),
};

export function parseCustomWords(raw: string): string[] {
  const tokens = raw
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && w.length <= 14);
  return tokens;
}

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

type PoolKey = keyof typeof POOLS;

export class WordDeck {
  private difficulty: DifficultyId;
  private pack: WordPackId = "standard";
  private customWords: string[] = [];
  private customCursor = 0;
  private nextId = 1;
  private drawnCount = 0;
  private recent: string[] = [];
  private bags: Record<PoolKey, string[]> = {
    launch: [],
    short: [],
    medium: [],
    long: [],
    turbo: [],
    shortTurbo: [],
    codingShort: [],
    codingMedium: [],
    codingLong: [],
    hardShort: [],
    hardMedium: [],
    hardLong: [],
  };

  constructor(difficulty: DifficultyId, pack: WordPackId = "standard", customText = "") {
    this.difficulty = difficulty;
    this.pack = pack;
    this.customWords = parseCustomWords(customText);
    this.reset(difficulty, pack, customText);
  }

  reset(difficulty: DifficultyId, pack: WordPackId = this.pack, customText?: string): void {
    this.difficulty = difficulty;
    this.pack = pack;
    if (customText !== undefined) {
      this.customWords = parseCustomWords(customText);
    }
    this.customCursor = 0;
    this.drawnCount = 0;
    this.recent = [];
    this.bags = {
      launch: shuffleCopy(POOLS.launch),
      short: shuffleCopy(POOLS.short),
      medium: shuffleCopy(POOLS.medium),
      long: shuffleCopy(POOLS.long),
      turbo: shuffleCopy(POOLS.turbo),
      shortTurbo: shuffleCopy(POOLS.shortTurbo),
      codingShort: shuffleCopy(POOLS.codingShort),
      codingMedium: shuffleCopy(POOLS.codingMedium),
      codingLong: shuffleCopy(POOLS.codingLong),
      hardShort: shuffleCopy(POOLS.hardShort),
      hardMedium: shuffleCopy(POOLS.hardMedium),
      hardLong: shuffleCopy(POOLS.hardLong),
    };
  }

  private drawFrom(pool: PoolKey): string {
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

    // Custom text streams in exact order so players can practice real paragraphs
    if (this.pack === "custom" && this.customWords.length > 0) {
      const word = this.customWords[this.customCursor % this.customWords.length];
      this.customCursor += 1;
      const isTurbo = this.drawnCount > 1 && this.drawnCount % cfg.turboEvery === 0;
      return {
        id: this.nextId++,
        text: word,
        isTurbo,
      };
    }

    // Snappy launch word for exhilarating off-the-line sprint
    if (this.drawnCount === 1) {
      const launchPool: PoolKey =
        this.pack === "coding" ? "codingShort" : this.pack === "hard" ? "hardShort" : "launch";
      return {
        id: this.nextId++,
        text: this.drawFrom(launchPool),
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
    let tier: "short" | "medium" | "long" = "medium";
    if (r < cfg.wordMix.short) {
      tier = "short";
    } else if (r < cfg.wordMix.short + cfg.wordMix.medium) {
      tier = "medium";
    } else {
      tier = "long";
    }

    let pool: PoolKey = tier;
    if (this.pack === "coding") {
      pool = tier === "short" ? "codingShort" : tier === "medium" ? "codingMedium" : "codingLong";
    } else if (this.pack === "hard") {
      pool = tier === "short" ? "hardShort" : tier === "medium" ? "hardMedium" : "hardLong";
    }

    return {
      id: this.nextId++,
      text: this.drawFrom(pool),
      isTurbo: false,
    };
  }
}
