const APP_SIGNATURE_SALT = "GH_STATIC_BUILDER_V1_2026";

// State Utama Halaman
let pageState = {
  sections: [],
  floatingButtons: []
};

let selectedSectionId = null;
let selectedColIndex = null;
let selectedElementId = null;
let viewportMode = "desktop"; // 'desktop' | 'mobile'

// Utilitas ID & Hash Validasi Impor
const uid = () => "id_" + Math.random().toString(36).substring(2, 9);

async function computeSignature(jsonString) {
  const encoder = new TextEncoder();
  const data = encoder.encode(APP_SIGNATURE_SALT + "::" + jsonString);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join("");
}

// Inisialisasi Halaman Baru
function createDefaultSection(tag = "main") {
  return {
    id: uid(),
    tag, // 'header' | 'main' | 'footer'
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

// Factory Elemen Baru
function createElementData(type) {
  const base = {
    id: uid(),
    type,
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
      return { ...base, bgColor: "#2271b1", width: 100, height: 100, shapeType: "rectangle" };
    case "image":
      return { ...base, imageUrl: "https://via.placeholder.com/400x220?text=Image+Frame", width: "100%" };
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
      return { ...base, text: "Chat", bgColor: "#00a32a", color: "#ffffff", position: "bottom-right", link: "https://wa.me/" };
  }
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

      // Drag & Drop Target
      colEl.ondragover = (e) => { e.preventDefault(); colEl.classList.add("drag-over"); };
      colEl.ondragleave = () => colEl.classList.remove("drag-over");
      colEl.ondrop = (e) => {
        e.preventDefault();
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
        const itemWrapper = renderElementPreview(item);
        colEl.appendChild(itemWrapper);
      });

      grid.appendChild(colEl);
    });

    secEl.appendChild(grid);
    frame.appendChild(secEl);
  });

  // Render Floating Buttons di dalam frame
  pageState.floatingButtons.forEach(fb => {
    const fbEl = renderElementPreview(fb, true);
    frame.appendChild(fbEl);
  });
}

function renderElementPreview(item, isFloating = false) {
  const wrap = document.createElement("div");
  wrap.className = `builder-el ${item.id === selectedElementId ? "selected-el" : ""}`;
  wrap.style.fontFamily = item.fontFamily;
  wrap.style.fontSize = `${item.fontSize}px`;
  wrap.style.color = item.color;
  wrap.style.border = item.borderWidth ? `${item.borderWidth}px solid ${item.borderColor}` : "none";
  wrap.style.borderRadius = `${item.borderRadius}px`;

  if (isFloating) {
    wrap.style.position = "absolute";
    wrap.style.bottom = "16px";
    wrap.style[item.position === "bottom-left" ? "left" : "right"] = "16px";
    wrap.style.background = item.bgColor;
    wrap.style.padding = "10px 16px";
    wrap.style.zIndex = "20";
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
    wrap.style.width = `${item.width}px`;
    wrap.style.height = `${item.height}px`;
    wrap.style.background = item.bgColor;
    if (item.shapeType === "circle") wrap.style.borderRadius = "50%";
  } else if (item.type === "image") {
    const img = document.createElement("img");
    img.src = item.imageUrl;
    img.style.width = "100%";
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

function findSelectedElement() {
  for (const sec of pageState.sections) {
    for (const col of sec.columns) {
      const found = col.items.find(i => i.id === selectedElementId);
      if (found) return { item: found, list: col.items };
    }
  }
  const fb = pageState.floatingButtons.find(i => i.id === selectedElementId);
  if (fb) return { item: fb, list: pageState.floatingButtons };
  return null;
}

function renderElementInspector() {
  const elBox = document.getElementById("element-inspector");
  const found = findSelectedElement();
  if (!found) {
    elBox.innerHTML = `<p class="muted">Klik elemen di kanvas untuk mengedit gaya & link.</p>`;
    return;
  }

  const { item, list } = found;
  elBox.innerHTML = `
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

  if (document.getElementById("el-text")) document.getElementById("el-text").oninput = e => { item.text = e.target.value; renderCanvas(); };
  if (document.getElementById("el-img")) document.getElementById("el-img").oninput = e => { item.imageUrl = e.target.value; renderCanvas(); };
  if (document.getElementById("el-shape")) document.getElementById("el-shape").onchange = e => { item.shapeType = e.target.value; renderCanvas(); };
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

// EKSPOR SINGLE HTML TERVALIDASI
async function generateExportHTML() {
  const rawState = JSON.stringify(pageState);
  const signature = await computeSignature(rawState);
  const metaPayload = JSON.stringify({ signature, version: "1.0", state: pageState });

  let cssRules = `
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Inter',sans-serif;line-height:1.5}
    .sp-grid{display:grid;gap:16px}
    .sp-col{display:flex;gap:12px}
    .sp-carousel{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory}
    .sp-card{min-width:240px;border:1px solid #ddd;padding:12px;border-radius:8px;scroll-snap-align:start}
    .sp-float{position:fixed;bottom:20px;z-index:999;padding:12px 18px;text-decoration:none;font-weight:600;box-shadow:0 4px 12px rgba(0,0,0,.15)}
  `;

  let bodyHTML = "";
  pageState.sections.forEach((sec, idx) => {
    const secClass = `sp-sec-${idx}`;
    cssRules += `
      .${secClass}{padding:${sec.padding}px}
      .${secClass} .sp-grid{grid-template-columns:repeat(${sec.desktopCols},1fr)}
      @media(max-width:768px){.${secClass} .sp-grid{grid-template-columns:repeat(${sec.mobileCols},1fr)}}
    `;

    const colsHTML = sec.columns.map(col => {
      const flexDir = col.direction === "wrap" ? "row" : col.direction;
      const flexWrap = col.direction === "wrap" ? "wrap" : "nowrap";
      const itemsHTML = col.items.map(renderExportElement).join("");
      return `<div class="sp-col" style="flex-direction:${flexDir};flex-wrap:${flexWrap}">${itemsHTML}</div>`;
    }).join("");

    bodyHTML += `<${sec.tag} class="${secClass}"><div class="sp-grid">${colsHTML}</div></${sec.tag}>`;
  });

  pageState.floatingButtons.forEach(fb => {
    const side = fb.position === "bottom-left" ? "left:20px" : "right:20px";
    bodyHTML += `<a href="${fb.link || "#"}" class="sp-float" style="${side};background:${fb.bgColor};color:${fb.color};border-radius:${fb.borderRadius}px;font-family:'${fb.fontFamily}',sans-serif">${fb.text}</a>`;
  });

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Playfair+Display:wght@600;700&family=Space+Mono&display=swap" rel="stylesheet">
<style>${cssRules}</style>
</head>
<body>
${bodyHTML}
<script type="application/json" id="gh-builder-meta">${metaPayload}</script>
</body>
</html>`;
}

function renderExportElement(item) {
  const baseStyle = `font-family:'${item.fontFamily}',sans-serif;font-size:${item.fontSize}px;color:${item.color};border:${item.borderWidth}px solid ${item.borderColor};border-radius:${item.borderRadius}px;`;
  let inner = "";

  if (item.type === "text") {
    inner = `<div style="${baseStyle}background:${item.bgColor}">${item.text}</div>`;
  } else if (item.type === "shape") {
    const rad = item.shapeType === "circle" ? "50%" : `${item.borderRadius}px`;
    inner = `<div style="${baseStyle}width:${item.width}px;height:${item.height}px;background:${item.bgColor};border-radius:${rad}"></div>`;
  } else if (item.type === "image") {
    inner = `<img src="${item.imageUrl}" alt="" style="${baseStyle}width:100%;display:block">`;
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

    const parsed = JSON.parse(metaTag.textContent);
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
