const USD_TO_INR = 83;

const CATEGORY_RULES = [
  ["Media Player", ["ipod", "mp3 player", "portable media player", "digital media player"]],
  ["Printer Accessory", ["ink cartridge", "ink tank cartridge", "photo ink cartridge", "photo ink", "ink tank", "printer ribbon", "printer paper"]],
  ["All-In-One Desktop Computer", ["all in one desktop", "all-in-one desktop", "all in one pc", "all-in-one pc", "aio desktop", "aio pc"]],
  ["Desktop Computer", ["desktop computer", "desktop pc", "gaming desktop", "mini pc", "mac mini", "tower pc", "workstation desktop", "core 2 duo computer"]],
  ["Projector", ["projector", "home theater projector", "home theatre projector", "dlp projector", "lcd projector"]],
  ["Home Entertainment System", ["home entertainment system", "home theater system", "home theatre system", "surround sound system", "speaker system", "theater system"]],
  ["DVD / Blu-ray Player", ["blu ray player", "blu-ray player", "dvd player", "dvd recorder", "blu ray disc", "blu-ray disc"]],
  ["CD Player / Changer", ["cd player", "cd changer", "disc changer", "5 disc", "5-disc", "mega storage cd", "megastorage cd"]],
  ["Turntable", ["turntable", "record player", "phono"]],
  ["AV Switcher / Mount", ["switcher", "speaker mount", "wall mount", "av selector", "a/v switch"]],
  ["Telephone", ["telephone", "speakerphone", "caller id", "integrated telephone", "telephone system", "cordless phone", "handset"]],
  ["Kitchen Appliance", ["breadmaker", "bread maker", "toaster", "broiler", "oven", "kettle", "pasta roller", "pasta cutter", "dishwasher", "coffee maker", "mixer"]],
  ["Laptop", ["laptop", "notebook", "macbook", "chromebook"]],
  ["Tablet", ["tablet", "ipad", "kindle"]],
  ["Keyboard / Mouse", ["keyboard", "mouse", "trackball", "wireless desktop", "desktop set"]],
  ["Monitor", ["monitor", "computer display"]],
  ["TV", ["television", "smart tv", "oled tv", "qled tv", "plasma tv", "lcd tv", "lcd hdtv", "led tv", "hdtv"]],
  ["Headphones", ["headphone", "headset", "earphone", "earbud", "in-ear", "hands-free headset"]],
  ["Speaker", ["speaker", "soundbar", "subwoofer", "bookshelf speaker"]],
  ["Camera", ["camera", "dslr", "camcorder", "webcam"]],
  ["Mobile Phone", ["smartphone", "cell phone", "cellphone", "iphone", "android phone", "mobile phone"]],
  ["Printer", ["printer", "all-in-one printer", "multifunction printer"]],
  ["Scanner", ["scanner"]],
  ["Storage", ["hard drive", "external drive", "hdd", "ssd", "flash drive", "memory card", "usb drive", "nas"]],
  ["Networking", ["router", "modem", "wifi", "linksys", "access point", "wireless router", "network switch"]],
  ["Gaming Console", ["portable gaming system", "handheld console", "gaming console", "portable console"]],
  ["Gaming Accessory", ["gaming", "joystick", "controller", "gamepad", "steering wheel"]],
];

const EXCLUDED_PRODUCT_KEYWORDS = [
  "coffee machine", "coffeemaker", "coffee maker",
  "grill", "deep fryer", "vacuum",
  "tomtom", "garmin nuvi", "gps navigation system", "gps mount", "gps carrying case", "remote gps antenna",
  "folio", "carrying case", "case -", " case ", "cover",
  "tv stand",
  "protection plan",
  "clock radio",
  "speaker phone",
  "dock and play universal vehicle kit",
  "plug and play universal home kit",
  "digital voice recorder",
  "software",
  "vmware fusion",
];

const parseCSV = (text) => {
  const rows = [];
  let current = "";
  let row = [];
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      row.push(current);
      current = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") {
        i += 1;
      }
      row.push(current);
      current = "";
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
    } else {
      current += char;
    }
  }

  if (current !== "" || row.length) {
    row.push(current);
    rows.push(row);
  }

  if (!rows.length) return [];

  const headers = rows[0].map((header) => header.trim());
  return rows.slice(1).map((values) => {
    const record = {};
    headers.forEach((header, index) => {
      record[header] = (values[index] ?? "").trim();
    });
    return record;
  });
};

const inferCategory = (name, description = "") => {
  const text = `${name} ${description}`.toLowerCase().replace(/\s+/g, " ").trim();
  for (const [category, keywords] of CATEGORY_RULES) {
    if (keywords.some((keyword) => text.includes(keyword))) return category;
  }
  return "Electronics";
};

const shouldExcludeProduct = (name, description = "") => {
  const text = `${name} ${description}`.toLowerCase().replace(/\s+/g, " ").trim();
  return EXCLUDED_PRODUCT_KEYWORDS.some((keyword) => text.includes(keyword));
};

const normalizeStock = (price, fallback = 0) => {
  if (fallback > 0) return fallback;
  if (price > 120000) return 6;
  if (price > 60000) return 12;
  if (price > 30000) return 20;
  return 32;
};

const loadText = async (path) => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Failed to load ${path}`);
  return response.text();
};

const buildStorage = (ssd, hdd) => {
  const parts = [];
  if (Number(ssd) > 0) parts.push(`${Number(ssd)} GB SSD`);
  if (Number(hdd) > 0) parts.push(`${Number(hdd)} GB HDD`);
  return parts.join(" + ") || null;
};

const adjustLaptopPrice = (price, name = "", cpu = "", gpu = "", source = "legacy") => {
  const text = `${name} ${cpu} ${gpu}`.toLowerCase();
  let factor = 0.82;
  let cap = 79990;
  if (source === "india") {
    factor = 0.94;
    if (/(rtx|gtx|gaming|radeon rx)/.test(text)) {
      factor = 0.96;
      cap = 149990;
    } else if (/(i7|i9|ryzen 7|ryzen 9|oled|creator|zenbook|macbook)/.test(text)) {
      factor = 0.95;
      cap = 119990;
    }
  } else {
    if (/(rtx|gtx|gaming|radeon rx)/.test(text)) {
      factor = 0.86;
      cap = 149990;
    } else if (/(i7|i9|ryzen 7|ryzen 9|oled|creator|zenbook|macbook)/.test(text)) {
      factor = 0.84;
      cap = 119990;
    }
  }
  if (/macbook/.test(text)) cap = 169990;
  return Math.min(Math.round(Number(price) * factor * 100) / 100, cap);
};

const buildLaptopProducts = (rows) =>
  rows
    .map((row) => {
      if (row["Final Price"]) {
        const rawPrice = Math.round(Number(row["Final Price"]) * 90 * 100) / 100;
        const price = adjustLaptopPrice(rawPrice, row.Laptop, row.CPU, row.GPU, "legacy");
        return {
          name: row.Laptop,
          category: "Laptop",
          price,
          stock: normalizeStock(price, Number(row.Stock) || 0),
          brand: row.Brand || "Laptop",
          cpu: row.CPU || null,
          ram: row.RAM ? `${row.RAM} GB` : null,
          storage: row.Storage ? `${row.Storage} GB ${row["Storage type"] || ""}`.trim() : null,
          gpu: row.GPU || "Integrated",
          screen: row.Screen || null,
        };
      }

      if (row.model_name && row.price) {
        const rawPrice = Math.round(Number(row.price) * 100) / 100;
        const price = adjustLaptopPrice(rawPrice, row.model_name, row.processor_name, row.graphics, "india");
        return {
          name: row.model_name,
          category: "Laptop",
          price,
          stock: normalizeStock(price),
          brand: row.brand || "Laptop",
          cpu: row.processor_name || null,
          ram: row["ram(GB)"] ? `${row["ram(GB)"]} GB` : null,
          storage: buildStorage(row["ssd(GB)"], row["Hard Disk(GB)"]),
          gpu: row.graphics && row.graphics !== "Missing" ? row.graphics : "Integrated",
          screen:
            row["screen_size(inches)"] || row["resolution (pixels)"]
              ? `${row["screen_size(inches)"] || ""} inch ${row["resolution (pixels)"] || ""}`.trim()
              : null,
        };
      }

      return null;
    })
    .filter((row) => row?.name && Number.isFinite(row.price) && row.price > 0)
    .map((row, index) => ({
      product_id: index + 1,
      ...row,
    }));

const buildElectronicsProducts = (rows, startId) => {
  const deduped = new Map();

  rows.forEach((row) => {
    const name = row.name?.trim();
    const price = Number((row.price || "").replace(/[$,]/g, ""));
    if (!name || !Number.isFinite(price) || price <= 0) return;
    if (shouldExcludeProduct(name, row.description || "")) return;

    if (!deduped.has(name)) {
      const category = inferCategory(name, row.description || "");
      if (category === "Electronics") return;
      deduped.set(name, {
        name,
        category,
        price: Math.round(price * USD_TO_INR * 100) / 100,
        stock: normalizeStock(price * USD_TO_INR),
        brand: name.split(" ")[0] || "Electronics",
        description: row.description || null,
      });
    }
  });

  return Array.from(deduped.values()).map((row, index) => ({
    product_id: startId + index,
    ...row,
  }));
};

let catalogPromise = null;

export const loadLocalCatalog = async () => {
  if (!catalogPromise) {
    catalogPromise = Promise.all([
      loadText("/data/laptop.csv"),
      loadText("/data/laptops.csv"),
      loadText("/data/keyboard.csv"),
    ]).then(([newLaptopText, legacyLaptopText, keyboardText]) => {
      const laptops = [...buildLaptopProducts(parseCSV(newLaptopText)), ...buildLaptopProducts(parseCSV(legacyLaptopText))]
        .filter((product, index, all) => {
          const key = product.name.toLowerCase().replace(/\s+/g, " ").trim();
          return all.findIndex((candidate) => candidate.name.toLowerCase().replace(/\s+/g, " ").trim() === key) === index;
        })
        .map((product, index) => ({
          ...product,
          product_id: index + 1,
        }));
      const electronics = buildElectronicsProducts(parseCSV(keyboardText), laptops.length + 1);
      return [...laptops, ...electronics];
    });
  }

  return catalogPromise;
};
