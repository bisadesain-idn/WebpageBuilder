const APP_SIGNATURE_SALT = "GH_STATIC_BUILDER_V1_2026";

let pageState = {
  sections: [],
  floatingButtons: []
};

let selectedSectionId = null;
let selectedColIndex = null;
let selectedElementId = null;
let viewportMode = "desktop"; // 'desktop' | 'mobile'

const uid = () => "id_" + Math.random().toString(36).substring(2, 9);

async function computeSignature(jsonString) {
  const encoder = new TextEncoder();
  const data = encoder.encode(APP_SIGNATURE_SALT + "::" + jsonString);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function createDefaultSection(tag = "main") {
  return {
    id: uid(),
    tag,
    padding: 24,
    desktopCols: 2,
    mobileCols: 1,
    columns: [
      { direction: "column", items: [] },
      { direction: "column", items: [] }
    ]
  };
}

function initNewPage() {
  pageState = {
    sections: [
      createDefaultSection("header"),
      createDefaultSection("main"),
      createDefaultSection("footer")
    ],
    floatingButtons: []
  };
  selectedSectionId = pageState.sections[1].id;
  selectedColIndex = 0;
  selectedElementId = null;
  switchView("editor-view");
  renderCanvas();
  renderInspectors();
}

function switchView(viewId) {
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  document.getElementById(viewId).classList.add("active");
}

function createElementData(type) {
  const base = {
    id: uid(),
    type,
    zIndex: 1,
    fontFamily: "Inter",
    fontSize: 16,
    color: "#1e1e1e",
    bgColor: "transparent",
    borderColor: "#cccccc",
    borderWidth: 0,
    borderRadius: 4,
    link: ""
  };

  switch (type) {
    case "text":
      return { ...base, text: "Teks paragraf atau judul baru" };
    case "shape":
      return {
        ...base,
        bgColor: "#e8f0fe",
        borderColor: "#2271b1",
        borderWidth: 1,
        sizeMode: "fixed", // 'fixed' | 'flex'
        flexGrow: 1,
        width: 220,
        height: 160,
        shapeType: "rectangle",
        layoutDirection: "column",
        children: []
      };
    case "image":
      return { ...base, imageUrl: "https://via.placeholder.com/300x180?text=Image+Frame", width: 200 };
    case "button":
      return { ...base, text: "Klik Di Sini", bgColor: "#2271b1", color: "#ffffff", link: "https://example.com" };
    case "carousel":
      return {
        ...base,
        slides: [
          { title: "Kartu 1", desc: "Deskripsi kartu pertama", img: "https://via.placeholder.com/300x160?text=Card+1" },
          { title: "Kartu 2", desc: "Deskripsi kartu kedua", img: "https://via.placeholder.com/300x160?text=Card+2" }
        ]
      };
    case "floating-btn":
      return { ...base, zIndex: 50, text: "Chat", bgColor: "#00a32a", color: "#ffffff", position: "bottom-right", link: "https://wa.me/" };
  }
}

function findElementRecursive(items, targetId, parentList = null) {
  if (!Array.isArray(items)) return null;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.id === targetId) {
      return { item, list: items, index: i, parentList };
    }
    if (Array.isArray(item.children) && item.children.length > 0) {
      const found = findElementRecursive(item.children, targetId, items);
      if (found) return found;
    }
  }
  return null;
}

function findSelectedElement() {
  for (const sec of pageState.sections) {
    for (const col of sec.columns) {
      const found = findElementRecursive(col.items, selectedElementId);
      if (found) return found;
    }
  }
  const fbIdx = pageState.floatingButtons.findIndex(i => i.id === selectedElementId);
  if (fbIdx > -1) {
    return { item: pageState.floatingButtons[fbIdx], list: pageState.floatingButtons, index: fbIdx };
  }
  return null;
}

// Render Kanvas Editor
function renderCanvas() {
  const frame = document.getElementById("canvas-frame");
  frame.className = `canvas-frame ${viewportMode}`;
  frame.innerHTML = "";

  pageState.sections.forEach(sec => {
    const secEl = document.createElement("div");
    secEl.className = `builder-section ${sec.id === selectedSectionId ? "selected" : ""}`;
    secEl.style.padding = `${sec.padding}px`;
    secEl.onclick = (e) => {
      e.stopPropagation();
      selectedSectionId = sec.id;
      selectedColIndex = 0;
      selectedElementId = null;
      renderCanvas();
      renderInspectors();
    };

    const badge = document.createElement("span");
    badge.className = "section-badge";
    badge.textContent = `<${sec.tag}>`;
    secEl.appendChild(badge);

    const grid = document.createElement("div");
    grid.className = "section-grid";
    const activeCols = viewportMode === "mobile" ? sec.mobileCols : sec.desktopCols;
    grid.style.gridTemplateColumns = `repeat(${activeCols}, 1fr)`;

    sec.columns.forEach((col, cIdx) => {
      const colEl = document.createElement("div");
      const isSelectedCol = sec.id === selectedSectionId && cIdx === selectedColIndex;
      colEl.className = `builder-col ${isSelectedCol ? "selected-col" : ""}`;
      colEl.style.flexDirection = col.direction === "wrap" ? "row" : col.direction;
      colEl.style.flexWrap = col.direction === "wrap" ? "wrap" : "nowrap";

      colEl.onclick = (e) => {
        e.stopPropagation();
        selectedSectionId = sec.id;
        selectedColIndex = cIdx;
        selectedElementId = null;
        renderCanvas();
        renderInspectors();
      };

      colEl.ondragover = (e) => { e.preventDefault(); colEl.classList.add("drag-over"); };
      colEl.ondragleave = () => colEl.classList.remove("drag-over");
      colEl.ondrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        colEl.classList.remove("drag-over");
        const type = e.dataTransfer.getData("element-type");
        if (!type) return;
        const newEl = createElementData(type);
        if (type === "floating-btn") {
          pageState.floatingButtons.push(newEl);
        } else {
          col.items.push(newEl);
        }
        selectedSectionId = sec.id;
        selectedColIndex = cIdx;
        selectedElementId = newEl.id;
        renderCanvas();
        renderInspectors();
      };

      col.items.forEach(item => {
        colEl.appendChild(renderElementPreview(item));
      });

      grid.appendChild(colEl);
    });

    secEl.appendChild(grid);
    frame.appendChild(secEl);
  });

  pageState.floatingButtons.forEach(fb => {
    frame.appendChild(renderElementPreview(fb, true));
  });
}

function renderElementPreview(item, isFloating = false) {
  const wrap = document.createElement("div");
  wrap.className = `builder-el ${item.type === "shape" ? "builder-shape-container" : ""} ${item.id === selectedElementId ? "selected-el" : ""}`;
  wrap.style.fontFamily = item.fontFamily;
  wrap.style.fontSize = `${item.fontSize}px`;
  wrap.style.color = item.color;
  wrap.style.zIndex = item.zIndex ?? 1;
  wrap.style.border = item.borderWidth ? `${item.borderWidth}px solid ${item.borderColor}` : "none";
  wrap.style.borderRadius = item.shapeType === "circle" ? "50%" : `${item.borderRadius}px`;

  if (isFloating) {
    wrap.style.position = "absolute";
    wrap.style.bottom = "16px";
    wrap.style[item.position === "bottom-left" ? "left" : "right"] = "16px";
    wrap.style.background = item.bgColor;
    wrap.style.padding = "10px 16px";
  }

  wrap.onclick = (e) => {
    e.stopPropagation();
    selectedElementId = item.id;
    activateTab("tab-style");
    renderCanvas();
    renderInspectors();
  };

  if (item.type === "text") {
    wrap.style.background = item.bgColor;
    wrap.textContent = item.text;
  } else if (item.type === "shape") {
    wrap.style.background = item.bgColor;
    const dir = item.layoutDirection || "column";
    wrap.style.flexDirection = dir === "wrap" ? "row" : dir;
    wrap.style.flexWrap = dir === "wrap" ? "wrap" : "nowrap";

    if ((item.sizeMode || "fixed") === "flex") {
      wrap.style.flex = `${item.flexGrow ?? 1} 1 auto`;
      wrap.style.width = "auto";
      wrap.style.height = "auto";
      wrap.style.minWidth = `${item.width || 120}px`;
      wrap.style.minHeight = `${item.height || 100}px`;
    } else {
      wrap.style.flex = "none";
      wrap.style.width = `${item.width}px`;
      wrap.style.height = `${item.height}px`;
      wrap.style.minWidth = `${item.width}px`;
      wrap.style.minHeight = `${item.height}px`;
    }

    wrap.ondragover = (e) => {
      const type = e.dataTransfer.getData("element-type");
      if (["text", "image", "shape"].includes(type)) {
        e.preventDefault();
        e.stopPropagation();
        wrap.classList.add("drag-over");
      }
    };
    wrap.ondragleave = (e) => {
      e.stopPropagation();
      wrap.classList.remove("drag-over");
    };
    wrap.ondrop = (e) => {
      e.preventDefault();
      e.stopPropagation();
      wrap.classList.remove("drag-over");
      const type = e.dataTransfer.getData("element-type");
      if (!["text", "image", "shape"].includes(type)) return;
      item.children = item.children || [];
      const childEl = createElementData(type);
      if (type === "shape") {
        childEl.width = 120;
        childEl.height = 90;
      }
      item.children.push(childEl);
      selectedElementId = childEl.id;
      renderCanvas();
      renderInspectors();
    };

    if (Array.isArray(item.children)) {
      item.children.forEach(child => {
        wrap.appendChild(renderElementPreview(child));
      });
    }
  } else if (item.type === "image") {
    const img = document.createElement("img");
    img.src = item.imageUrl;
    img.style.width = item.width ? `${item.width}px` : "100%";
    img.style.maxWidth = "100%";
    img.style.display = "block";
    img.style.borderRadius = `${item.borderRadius}px`;
    wrap.appendChild(img);
  } else if (item.type === "button" || item.type === "floating-btn") {
    wrap.style.background = item.bgColor;
    wrap.style.padding = "8px 14px";
    wrap.style.display = "inline-block";
    wrap.textContent = item.text;
  } else if (item.type === "carousel") {
    wrap.style.display = "flex";
    wrap.style.gap = "8px";
    wrap.style.overflowX = "auto";
    item.slides.forEach(s => {
      const card = document.createElement("div");
      card.style.minWidth = "160px";
      card.style.border = "1px solid #ddd";
      card.style.padding = "8px";
      card.innerHTML = `<img src="${s.img}" style="width:100%"><strong>${s.title}</strong><p style="font-size:12px">${s.desc}</p>`;
      wrap.appendChild(card);
    });
  }

  const layerTag = document.createElement("span");
  layerTag.className = "layer-tag";
  layerTag.textContent = `z:${item.zIndex ?? 1}`;
  wrap.appendChild(layerTag);

  return wrap;
}

// Render Panel Inspektor Kanan
function renderInspectors() {
  const secBox = document.getElementById("section-inspector");
  const sec = pageState.sections.find(s => s.id === selectedSectionId);

  if (!sec) {
    secBox.innerHTML = `<p class="muted">Pilih bagian pada kanvas.</p>`;
  } else {
    const activeCol = sec.columns[selectedColIndex] || sec.columns[0];
    secBox.innerHTML = `
      <div class="field-group">
        <label>Jenis Bagian (Tag Semantik)</label>
        <select id="inp-sec-tag">
          <option value="header" ${sec.tag === "header" ? "selected" : ""}>Header</option>
          <option value="main" ${sec.tag === "main" ? "selected" : ""}>Main</option>
          <option value="footer" ${sec.tag === "footer" ? "selected" : ""}>Footer</option>
        </select>
      </div>
      <div class="field-group">
        <label>Padding Bagian (px)</label>
        <input type="number" id="inp-sec-pad" value="${sec.padding}" />
      </div>
      <div class="field-group">
        <label>Kolom Desktop / Tablet</label>
        <input type="number" min="1" max="6" id="inp-sec-dcols" value="${sec.desktopCols}" />
      </div>
      <div class="field-group">
        <label>Kolom HP (Mobile)</label>
        <input type="number" min="1" max="3" id="inp-sec-mcols" value="${sec.mobileCols}" />
      </div>
      <hr style="margin:12px 0">
      <div class="field-group">
        <label>Arah Item Kolom #${selectedColIndex + 1}</label>
        <select id="inp-col-dir">
          <option value="column" ${activeCol.direction === "column" ? "selected" : ""}>Berjejer ke Bawah</option>
          <option value="row" ${activeCol.direction === "row" ? "selected" : ""}>Berjejer ke Samping</option>
          <option value="wrap" ${activeCol.direction === "wrap" ? "selected" : ""}>Fleksibel (Wrap)</option>
        </select>
      </div>
      <button id="btn-del-sec" class="btn-danger">Hapus Bagian Ini</button>
    `;

    document.getElementById("inp-sec-tag").onchange = e => { sec.tag = e.target.value; renderCanvas(); };
    document.getElementById("inp-sec-pad").oninput = e => { sec.padding = Number(e.target.value); renderCanvas(); };
    document.getElementById("inp-sec-dcols").onchange = e => {
      const count = Math.max(1, Math.min(6, Number(e.target.value)));
      sec.desktopCols = count;
      while (sec.columns.length < count) sec.columns.push({ direction: "column", items: [] });
      if (sec.columns.length > count) sec.columns.length = count;
      renderCanvas();
    };
    document.getElementById("inp-sec-mcols").onchange = e => {
      sec.mobileCols = Math.max(1, Math.min(3, Number(e.target.value)));
      renderCanvas();
    };
    document.getElementById("inp-col-dir").onchange = e => {
      activeCol.direction = e.target.value;
      renderCanvas();
    };
    document.getElementById("btn-del-sec").onclick = () => {
      pageState.sections = pageState.sections.filter(s => s.id !== sec.id);
      selectedSectionId = null;
      renderCanvas();
      renderInspectors();
    };
  }

  renderElementInspector();
}

function renderElementInspector() {
  const elBox = document.getElementById("element-inspector");
  const found = findSelectedElement();
  if (!found) {
    elBox.innerHTML = `<p class="muted">Klik elemen di kanvas untuk mengedit gaya, ukuran, layer, atau link.</p>`;
    return;
  }

  const { item, list } = found;
  elBox.innerHTML = `
    <div class="field-group">
      <label>Layer (Z-Index)</label>
      <div class="layer-controls">
        <button type="button" id="btn-layer-down" class="btn-secondary btn-sm">− Turun</button>
        <input type="number" id="el-zindex" value="${item.zIndex ?? 1}" style="width:70px;text-align:center" />
        <button type="button" id="btn-layer-up" class="btn-secondary btn-sm">+ Naik</button>
      </div>
    </div>
    ${item.text !== undefined ? `
      <div class="field-group"><label>Teks</label><input type="text" id="el-text" value="${item.text}"></div>
    ` : ""}
    ${item.imageUrl !== undefined ? `
      <div class="field-group"><label>URL Gambar</label><input type="url" id="el-img" value="${item.imageUrl}"></div>
    ` : ""}
    ${item.shapeType !== undefined ? `
      <div class="field-group">
        <label>Bentuk Shape</label>
        <select id="el-shape">
          <option value="rectangle" ${item.shapeType === "rectangle" ? "selected" : ""}>Kotak</option>
          <option value="circle" ${item.shapeType === "circle" ? "selected" : ""}>Lingkaran</option>
        </select>
      </div>
      <div class="field-group">
        <label>Mode Ukuran Shape</label>
        <select id="el-size-mode">
          <option value="fixed" ${(item.sizeMode || "fixed") === "fixed" ? "selected" : ""}>Fixed (Ukuran Tetap px)</option>
          <option value="flex" ${item.sizeMode === "flex" ? "selected" : ""}>Flex (Fleksibel Mengikuti Kontainer)</option>
        </select>
      </div>
      ${item.sizeMode === "flex" ? `
        <div class="field-group">
          <label>Flex Grow (Rasio Fleksibel)</label>
          <input type="number" min="1" max="12" id="el-flex-grow" value="${item.flexGrow ?? 1}">
        </div>
        <div class="field-group"><label>Lebar Minimum (px)</label><input type="number" min="0" id="el-shape-w" value="${item.width}"></div>
        <div class="field-group"><label>Tinggi Minimum (px)</label><input type="number" min="0" id="el-shape-h" value="${item.height}"></div>
      ` : `
        <div class="field-group"><label>Lebar Fixed (px)</label><input type="number" min="20" id="el-shape-w" value="${item.width}"></div>
        <div class="field-group"><label>Tinggi Fixed (px)</label><input type="number" min="20" id="el-shape-h" value="${item.height}"></div>
      `}
      <div class="field-group">
        <label>Susunan Isi di Dalam Shape</label>
        <select id="el-shape-dir">
          <option value="column" ${(item.layoutDirection || "column") === "column" ? "selected" : ""}>Ke Bawah</option>
          <option value="row" ${item.layoutDirection === "row" ? "selected" : ""}>Ke Samping</option>
          <option value="wrap" ${item.layoutDirection === "wrap" ? "selected" : ""}>Fleksibel (Wrap)</option>
        </select>
      </div>
    ` : ""}
    <div class="field-group">
      <label>Font</label>
      <select id="el-font">
        <option value="Inter" ${item.fontFamily === "Inter" ? "selected" : ""}>Inter</option>
        <option value="Playfair Display" ${item.fontFamily === "Playfair Display" ? "selected" : ""}>Playfair Display</option>
        <option value="Space Mono" ${item.fontFamily === "Space Mono" ? "selected" : ""}>Space Mono</option>
      </select>
    </div>
    <div class="field-group"><label>Warna Dasar / Background</label><input type="color" id="el-bg" value="${item.bgColor === 'transparent' ? '#ffffff' : item.bgColor}"></div>
    <div class="field-group"><label>Warna Teks</label><input type="color" id="el-color" value="${item.color}"></div>
    <div class="field-group"><label>Warna Outline</label><input type="color" id="el-bcolor" value="${item.borderColor}"></div>
    <div class="field-group"><label>Ketebalan Outline (px)</label><input type="number" min="0" id="el-bwidth" value="${item.borderWidth}"></div>
    <div class="field-group"><label>Radius Sudut (px)</label><input type="number" min="0" id="el-radius" value="${item.borderRadius}"></div>
    <div class="field-group"><label>Link URL (Opsional)</label><input type="url" id="el-link" placeholder="https://..." value="${item.link || ""}"></div>
    <button id="btn-del-el" class="btn-danger">Hapus Elemen</button>
  `;

  const updateZ = (val) => {
    item.zIndex = Number(val) || 1;
    renderCanvas();
    renderElementInspector();
  };
  document.getElementById("btn-layer-down").onclick = () => updateZ((item.zIndex ?? 1) - 1);
  document.getElementById("btn-layer-up").onclick = () => updateZ((item.zIndex ?? 1) + 1);
  document.getElementById("el-zindex").onchange = e => updateZ(e.target.value);

  if (document.getElementById("el-text")) document.getElementById("el-text").oninput = e => { item.text = e.target.value; renderCanvas(); };
  if (document.getElementById("el-img")) document.getElementById("el-img").oninput = e => { item.imageUrl = e.target.value; renderCanvas(); };
  if (document.getElementById("el-shape")) document.getElementById("el-shape").onchange = e => { item.shapeType = e.target.value; renderCanvas(); };
  if (document.getElementById("el-size-mode")) {
    document.getElementById("el-size-mode").onchange = e => {
      item.sizeMode = e.target.value;
      renderCanvas();
      renderElementInspector();
    };
  }
  if (document.getElementById("el-flex-grow")) {
    document.getElementById("el-flex-grow").oninput = e => {
      item.flexGrow = Math.max(1, Number(e.target.value) || 1);
      renderCanvas();
    };
  }
  if (document.getElementById("el-shape-dir")) document.getElementById("el-shape-dir").onchange = e => { item.layoutDirection = e.target.value; renderCanvas(); };
  if (document.getElementById("el-shape-w")) document.getElementById("el-shape-w").oninput = e => { item.width = Number(e.target.value); renderCanvas(); };
  if (document.getElementById("el-shape-h")) document.getElementById("el-shape-h").oninput = e => { item.height = Number(e.target.value); renderCanvas(); };
  document.getElementById("el-font").onchange = e => { item.fontFamily = e.target.value; renderCanvas(); };
  document.getElementById("el-bg").oninput = e => { item.bgColor = e.target.value; renderCanvas(); };
  document.getElementById("el-color").oninput = e => { item.color = e.target.value; renderCanvas(); };
  document.getElementById("el-bcolor").oninput = e => { item.borderColor = e.target.value; renderCanvas(); };
  document.getElementById("el-bwidth").oninput = e => { item.borderWidth = Number(e.target.value); renderCanvas(); };
  document.getElementById("el-radius").oninput = e => { item.borderRadius = Number(e.target.value); renderCanvas(); };
  document.getElementById("el-link").oninput = e => { item.link = e.target.value; };
  document.getElementById("btn-del-el").onclick = () => {
    const idx = list.findIndex(i => i.id === item.id);
    if (idx > -1) list.splice(idx, 1);
    selectedElementId = null;
    renderCanvas();
    renderInspectors();
  };
}

function formatHTML(html) {
  const tokens = html.replace(/>\s*</g, ">\n<").split("\n");
  let indent = 0;
  const voidTags = new Set(["meta", "link", "img", "input", "br", "hr"]);

  return tokens.map(line => {
    const trimmed = line.trim();
    if (!trimmed) return "";
    if (/^<\/[^>]+>/.test(trimmed)) {
      indent = Math.max(0, indent - 1);
    }
    const pad = "  ".repeat(indent);
    const formatted = `${pad}${trimmed}`;

    const tagMatch = trimmed.match(/^<([a-zA-Z0-9-]+)[\s>]/);
    if (
      tagMatch &&
      !trimmed.startsWith("</") &&
      !trimmed.endsWith("/>") &&
      !voidTags.has(tagMatch[1].toLowerCase()) &&
      !trimmed.includes(`</${tagMatch[1]}>`)
    ) {
      indent += 1;
    }
    return formatted;
  }).filter(Boolean).join("\n");
}

// EKSPOR SINGLE HTML RAPI & TERVALIDASI
async function generateExportHTML() {
  const rawState = JSON.stringify(pageState);
  const signature = await computeSignature(rawState);
  const metaPayload = JSON.stringify({ signature, version: "1.2", state: pageState }, null, 2);

  let cssRules = [
    "* { box-sizing: border-box; margin: 0; padding: 0; }",
    "body { font-family: 'Inter', sans-serif; line-height: 1.5; }",
    ".sp-grid { display: grid; gap: 16px; }",
    ".sp-col { display: flex; gap: 12px; }",
    ".sp-shape-box { display: flex; gap: 8px; padding: 10px; position: relative; }",
    ".sp-carousel { display: flex; gap: 12px; overflow-x: auto; scroll-snap-type: x mandatory; }",
    ".sp-card { min-width: 240px; border: 1px solid #ddd; padding: 12px; border-radius: 8px; scroll-snap-align: start; }",
    ".sp-float { position: fixed; bottom: 20px; z-index: 999; padding: 12px 18px; text-decoration: none; font-weight: 600; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15); }"
  ];

  let bodyHTML = "";
  pageState.sections.forEach((sec, idx) => {
    const secClass = `sp-sec-${idx}`;
    cssRules.push(`.${secClass} { padding: ${sec.padding}px; }`);
    cssRules.push(`.${secClass} .sp-grid { grid-template-columns: repeat(${sec.desktopCols}, 1fr); }`);
    cssRules.push(`@media (max-width: 768px) { .${secClass} .sp-grid { grid-template-columns: repeat(${sec.mobileCols}, 1fr); } }`);

    const colsHTML = sec.columns.map(col => {
      const flexDir = col.direction === "wrap" ? "row" : col.direction;
      const flexWrap = col.direction === "wrap" ? "wrap" : "nowrap";
      const itemsHTML = col.items.map(item => renderExportElement(item)).join("");
      return `<div class="sp-col" style="flex-direction:${flexDir};flex-wrap:${flexWrap}">${itemsHTML}</div>`;
    }).join("");

    bodyHTML += `<${sec.tag} class="${secClass}"><div class="sp-grid">${colsHTML}</div></${sec.tag}>`;
  });

  pageState.floatingButtons.forEach(fb => {
    const side = fb.position === "bottom-left" ? "left:20px" : "right:20px";
    bodyHTML += `<a href="${fb.link || "#"}" class="sp-float" style="${side};z-index:${fb.zIndex ?? 50};background:${fb.bgColor};color:${fb.color};border-radius:${fb.borderRadius}px;font-family:'${fb.fontFamily}',sans-serif">${fb.text}</a>`;
  });

  const rawHTML = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Playfair+Display:wght@600;700&family=Space+Mono&display=swap" rel="stylesheet">
<style>
${cssRules.join("\n")}
</style>
</head>
<body>
${bodyHTML}
<script type="application/json" id="gh-builder-meta">
${metaPayload}
</script>
</body>
</html>`;

  return formatHTML(rawHTML);
}

function renderExportElement(item) {
  const baseStyle = `position:relative;z-index:${item.zIndex ?? 1};font-family:'${item.fontFamily}',sans-serif;font-size:${item.fontSize}px;color:${item.color};border:${item.borderWidth}px solid ${item.borderColor};border-radius:${item.borderRadius}px;`;
  let inner = "";

  if (item.type === "text") {
    inner = `<div style="${baseStyle}background:${item.bgColor}">${item.text}</div>`;
  } else if (item.type === "shape") {
    const rad = item.shapeType === "circle" ? "50%" : `${item.borderRadius}px`;
    const dir = item.layoutDirection || "column";
    const flexDir = dir === "wrap" ? "row" : dir;
    const flexWrap = dir === "wrap" ? "wrap" : "nowrap";
    const childrenHTML = Array.isArray(item.children) ? item.children.map(c => renderExportElement(c)).join("") : "";
    const sizeStyle = (item.sizeMode || "fixed") === "flex"
      ? `flex:${item.flexGrow ?? 1} 1 auto;width:auto;height:auto;min-width:${item.width || 120}px;min-height:${item.height || 100}px;`
      : `flex:none;width:${item.width}px;height:${item.height}px;min-width:${item.width}px;min-height:${item.height}px;`;
    inner = `<div class="sp-shape-box" style="${baseStyle}${sizeStyle}background:${item.bgColor};border-radius:${rad};flex-direction:${flexDir};flex-wrap:${flexWrap}">${childrenHTML}</div>`;
  } else if (item.type === "image") {
    const wStyle = item.width ? `width:${item.width}px;max-width:100%;` : "width:100%;";
    inner = `<img src="${item.imageUrl}" alt="" style="${baseStyle}${wStyle}display:block">`;
  } else if (item.type === "button") {
    inner = `<span style="${baseStyle}background:${item.bgColor};padding:10px 18px;display:inline-block">${item.text}</span>`;
  } else if (item.type === "carousel") {
    const cards = item.slides.map(s => `<div class="sp-card"><img src="${s.img}" style="width:100%;border-radius:4px"><h4>${s.title}</h4><p>${s.desc}</p></div>`).join("");
    inner = `<div class="sp-carousel">${cards}</div>`;
  }

  return item.link ? `<a href="${item.link}" style="text-decoration:none;color:inherit">${inner}</a>` : inner;
}

// IMPOR HTML DENGAN VALIDASI KETAT
async function handleImportFile(file) {
  const errEl = document.getElementById("import-error");
  errEl.textContent = "";

  try {
    const text = await file.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, "text/html");
    const metaTag = doc.getElementById("gh-builder-meta");

    if (!metaTag) {
      throw new Error("File ditolak: HTML ini bukan hasil ekspor resmi dari builder ini.");
    }

    const parsed = JSON.parse(metaTag.textContent.trim());
    if (!parsed.signature || !parsed.state) {
      throw new Error("File ditolak: Struktur metadata tidak valid.");
    }

    const expectedSig = await computeSignature(JSON.stringify(parsed.state));
    if (expectedSig !== parsed.signature) {
      throw new Error("File ditolak: Kode HTML telah dimodifikasi atau tidak asli.");
    }

    pageState = parsed.state;
    selectedSectionId = pageState.sections[0]?.id || null;
    selectedColIndex = 0;
    selectedElementId = null;
    switchView("editor-view");
    renderCanvas();
    renderInspectors();
  } catch (err) {
    errEl.textContent = err.message || "Gagal mengimpor file HTML.";
  }
}

// EVENT LISTENERS
function activateTab(tabId) {
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tabId));
  document.querySelectorAll(".tab-content").forEach(c => c.classList.toggle("active", c.id === tabId));
}

document.getElementById("btn-new-page").onclick = initNewPage;
document.getElementById("btn-back-home").onclick = () => switchView("start-view");
document.getElementById("file-import").onchange = e => {
  if (e.target.files[0]) handleImportFile(e.target.files[0]);
};

document.querySelectorAll(".viewport-btn").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll(".viewport-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    viewportMode = btn.dataset.mode;
    renderCanvas();
  };
});

document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.onclick = () => activateTab(btn.dataset.tab);
});

document.querySelectorAll(".palette-item").forEach(item => {
  item.ondragstart = e => e.dataTransfer.setData("element-type", item.dataset.type);
});

document.getElementById("btn-add-section").onclick = () => {
  const newSec = createDefaultSection("main");
  pageState.sections.push(newSec);
  selectedSectionId = newSec.id;
  selectedColIndex = 0;
  renderCanvas();
  renderInspectors();
};

document.getElementById("btn-export-html").onclick = async () => {
  const code = await generateExportHTML();
  document.getElementById("export-code-output").value = code;
  document.getElementById("export-modal").classList.remove("hidden");
};

document.getElementById("btn-close-modal").onclick = () => {
  document.getElementById("export-modal").classList.add("hidden");
};

document.getElementById("btn-copy-code").onclick = () => {
  const textarea = document.getElementById("export-code-output");
  textarea.select();
  navigator.clipboard.writeText(textarea.value);
};

document.getElementById("btn-download-html").onclick = () => {
  const code = document.getElementById("export-code-output").value;
  const blob = new Blob([code], { type: "text/html" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "halaman-builder.html";
  a.click();
};
