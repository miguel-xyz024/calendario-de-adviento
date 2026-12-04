const allowedColors = ["chalk", "sage", "coal", "red"];
const maxPhoto = 25 * 1024 * 1024;
const exportFiles = [
  "index.html", "style.css", "calendarioData.js", "ilustraciones.js", "juegos.js", "editor.js", "app.js",
  "manifest.webmanifest", "sw.js", "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png"
];

function openDraftDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("para-mi-princesa", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("personalizacion");
    request.onblocked = () => reject(Error("Cierra las otras pestañas del editor e inténtalo de nuevo."));
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

function draftOperation(db, mode, update) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("personalizacion", mode);
    const store = transaction.objectStore("personalizacion");
    const request = mode === "readonly" ? store.get("borrador") : store.put(update, "borrador");
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

function validPhoto(url) {
  return url === "" ||
    /^data:image\/(?:jpeg|png|webp|avif|gif);base64,[\da-z+/=]+$/i.test(url) ||
    /^fotos\/[\w\-.]+\.(?:jpe?g|png|webp|avif|gif)$/i.test(url) ||
    /^https:\/\/[^\s]+$/i.test(url);
}

function ensure(value, message) { if (!value) throw Error(message); }
function textValue(value, max) { return typeof value === "string" && value.trim().length > 0 && value.length <= max; }
function validateExtra(type, extra) {
  ensure(extra && typeof extra === "object", "Faltan los datos del juego.");
  if (type === "trivia") {
    ensure(textValue(extra.pregunta, 240), "Escribe una pregunta para la trivia.");
    ensure(Array.isArray(extra.opciones) && extra.opciones.length === 3 &&
      extra.opciones.every(option => textValue(option, 100)) && new Set(extra.opciones.map(normalized)).size === 3,
      "Escribe tres opciones diferentes para la trivia.");
    ensure(Number.isInteger(extra.correcta) && extra.correcta >= 0 && extra.correcta < 3, "Selecciona la respuesta correcta.");
  }
  if (type === "word") {
    ensure(textValue(extra.palabra, 45) && /[A-ZÑ]/.test(normalized(extra.palabra)), "Escribe una palabra o frase de hasta 45 caracteres que incluya letras.");
  }
  if (type === "search") {
    const words = extra.palabras;
    ensure(Array.isArray(words) && [4, 5].includes(words.length) &&
      words.every(word => typeof word === "string" && /^[A-ZÑ]{2,9}$/.test(normalized(word))) &&
      new Set(words.map(normalized)).size === words.length, "Escribe 4 o 5 palabras distintas de 2 a 9 letras.");
  }
  if (type === "memory") {
    const icons = extra.simbolos;
    ensure(Array.isArray(icons) && icons.length === 6 && new Set(icons).size === 6 &&
      icons.every(icon => textValue(icon, 16)), "Escribe seis símbolos distintos para el memorama.");
  }
}

function validateDraft(draft) {
  ensure(draft && typeof draft === "object" && draft.portada && draft.dias && typeof draft.dias === "object",
    "El archivo no contiene un calendario compatible.");
  for (const [name, max] of [["titulo",80], ["subtitulo",90], ["dedicatoria",1000], ["firma",120]]) {
    ensure(textValue(draft.portada[name], max), "Revisa los textos de la portada.");
  }
  ensure(typeof draft.portada.emojis === "string" && draft.portada.emojis.length <= 25, "Revisa los emojis de la portada.");
  ensure(Number.isInteger(draft.portada.anio) && draft.portada.anio >= 2025 && draft.portada.anio <= 2100, "Elige un año entre 2025 y 2100.");
  for (const [key, item] of Object.entries(draft.dias)) {
    ensure(item && Number.isInteger(item.dia) && String(item.dia) === key && item.dia >= 1 && item.dia <= 24, "Hay un día no válido.");
    ensure(textValue(item.titulo, 130) && textValue(item.mensaje, 4000), "Completa el título y el mensaje del día " + key + ".");
    ensure(Object.hasOwn(GAME_TYPES, item.tipoMinijuego), "Elige un minijuego válido.");
    ensure(item.dia === 24 ? item.colorTarjeta === "gold" : allowedColors.includes(item.colorTarjeta), "Elige un color válido.");
    ensure(typeof item.urlFoto === "string" && validPhoto(item.urlFoto), "Usa una imagen compatible o un enlace HTTPS.");
    validateExtra(item.tipoMinijuego, item.datosExtraJuego);
  }
  return draft;
}

function editorField(parent, {id, label, value = "", type = "text", max, options, help}) {
  const wrapper = element("label", "field", label);
  const control = element(options ? "select" : type === "textarea" ? "textarea" : "input");
  control.id = id;
  if (control.tagName === "INPUT") control.type = type;
  if (type === "number") { control.min = 2025; control.max = 2100; }
  if (max && type !== "number") control.maxLength = max;
  if (options) {
    for (const [key, text] of options) {
      const option = element("option", "", text);
      option.value = key;
      control.append(option);
    }
  }
  control.value = value;
  wrapper.append(control);
  if (help) wrapper.append(element("small", "", help));
  parent.append(wrapper);
  return control;
}

function fileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result), {once: true});
    reader.addEventListener("error", () => reject(Error("No pudimos leer la foto.")), {once: true});
    reader.readAsDataURL(file);
  });
}

async function setupEditor() {
  let database;
  let storageError;
  try {
    database = await openDraftDatabase();
    const saved = await draftOperation(database, "readonly");
    if (saved) custom = validateDraft(saved);
  } catch (error) { storageError = error; }
  drawCover();

  let selected = 1;
  let pendingPhoto = "";
  let dirty = false;
  let busy = false;
  const chooser = $("editDay");
  for (const day of calendarioData) {
    const option = element("option", "", "Día " + dayText(day.dia));
    option.value = day.dia;
    chooser.append(option);
  }
  const say = message => { $("editStatus").textContent = message; };
  const draftWarning = "Cambios pendientes. Pulsa Guardar cambios o exporta una copia.";
  const markDirty = () => { dirty = true; say(draftWarning); };
  const coverFields = [
    {id:"anio",label:"Año del calendario",type:"number"},
    {id:"titulo",label:"Título",max:80},
    {id:"emojis",label:"Emojis",max:25},
    {id:"subtitulo",label:"Subtítulo",max:90},
    {id:"dedicatoria",label:"Dedicatoria",type:"textarea",max:1000},
    {id:"firma",label:"Firma",max:120}
  ];
  const defaultExtras = {
    trivia: {pregunta:"", opciones:["","",""], correcta:0},
    word: {palabra:""}, search:{palabras:[]}, memory:{simbolos:iconosMemoria}
  };

  function renderCoverFields() {
    const parent = $("coverFields");
    parent.replaceChildren();
    coverFields.forEach(spec => editorField(parent, {...spec, id:"c-" + spec.id, value:custom.portada[spec.id]}));
  }

  function renderGameFields(type, initial) {
    const extra = initial || defaultExtras[type] || {};
    const parent = $("gameFields");
    parent.replaceChildren();
    const add = spec => editorField(parent, spec);
    if (type === "trivia") {
      add({id:"-question",label:"Pregunta",value:extra.pregunta,max:240});
      extra.opciones.forEach((value,i) => add({id:"-option-" + i,label:"Opción " + (i + 1),value,max:100}));
      add({id:"-correct",label:"Respuesta correcta",value:extra.correcta,options:[[0,"Opción 1"],[1,"Opción 2"],[2,"Opción 3"]]});
    }
    if (type === "word") add({id:"-phrase",label:"Palabra o frase secreta",value:extra.palabra,max:45});
    if (type === "search") add({id:"-words",label:"Palabras de la sopa",value:extra.palabras.join(", "),help:"Escribe 4 o 5 palabras de 2 a 9 letras, separadas por comas."});
    if (type === "memory") add({id:"-icons",label:"Símbolos para los pares",value:extra.simbolos.join(", "),help:"Escribe 6 símbolos o emojis distintos, separados por comas."});
  }

  function renderPhotoPreview(url) {
    const box = $("editPhotoPreview");
    box.replaceChildren();
    if (url && validPhoto(url)) box.append(photoElement(url, "photo-editor-preview", "Foto elegida para el día " + selected));
    else box.append(placeholderPhoto());
  }

  function renderDayFields() {
    chooser.value = selected;
    const item = gift(selected);
    const parent = $("dayFields");
    parent.replaceChildren();
    editorField(parent,{id:"d-title",label:"Título del regalo",value:item.titulo,max:130});
    editorField(parent,{id:"d-letter",label:"Carta o dedicatoria",value:item.mensaje,type:"textarea",max:4000});
    const type = editorField(parent,{id:"d-type",label:"Minijuego",value:item.tipoMinijuego,options:Object.entries(GAME_TYPES)});
    type.addEventListener("change", () => renderGameFields(type.value, type.value === item.tipoMinijuego ? item.datosExtraJuego : undefined));
    if (selected !== 24) editorField(parent,{
      id:"d-color",label:"Color de la tarjeta",value:item.colorTarjeta,
      options:[["chalk","Crema"],["sage","Salvia"],["coal","Carbón"],["red","Rojo"]]
    });
    renderGameFields(item.tipoMinijuego, item.datosExtraJuego);
    const photo = $("photoField");
    photo.replaceChildren();
    pendingPhoto = item.urlFoto.startsWith("data:") ? item.urlFoto : "";
    const upload = editorField(photo,{id:"d-upload",label:"Sube tu foto",type:"file",help:"JPG, PNG, WEBP, AVIF o GIF. Hasta 25 MB por foto."});
    upload.accept = "image/jpeg,image/png,image/webp,image/avif,image/gif";
    const url = editorField(photo,{id:"d-url",label:"Ruta o enlace de la foto (opcional)",value:pendingPhoto ? "" : item.urlFoto,help:"Usa fotos/dia-01.jpg o un enlace HTTPS."});
    const box = element("div");
    box.id = "editPhotoPreview";
    photo.append(box, gameButton("Quitar foto","secondary",() => {
      upload.value = "";
      url.value = "";
      pendingPhoto = "";
      renderPhotoPreview("");
      markDirty();
    }));
    renderPhotoPreview(item.urlFoto);
    upload.addEventListener("change", async () => {
      const file = upload.files[0];
      if (!file) return;
      await runBusy(async () => {
        ensure(imageExtension(file.type) && file.size && file.size <= maxPhoto, "Elige una imagen compatible de hasta 25 MB.");
        const result = await fileAsDataUrl(file);
        const image = new Image();
        image.src = result;
        await image.decode().catch(() => { throw Error("El archivo elegido no se pudo abrir como foto."); });
        pendingPhoto = result;
        url.value = "";
        renderPhotoPreview(pendingPhoto);
        markDirty();
      });
    });
    url.addEventListener("change", () => {
      if (url.value.trim()) { pendingPhoto = ""; upload.value = ""; }
      renderPhotoPreview(url.value.trim() || pendingPhoto);
    });
  }

  const val = id => $(id).value.trim();
  const list = id => val(id).split(",").map(part => part.trim()).filter(Boolean);

  function editedDraft() {
    const portada = Object.fromEntries(coverFields.map(({id}) => [id, id === "anio" ? Number(val("c-anio")) : val("c-" + id)]));
    const type = val("d-type");
    let extra = {};
    if (type === "trivia") extra = {pregunta:val("-question"), opciones:[0,1,2].map(i => val("-option-" + i)), correcta:Number(val("-correct"))};
    if (type === "word") extra = {palabra:val("-phrase")};
    if (type === "search") extra = {palabras:list("-words")};
    if (type === "memory") extra = {simbolos:list("-icons")};
    const item = {
      dia:selected, titulo:val("d-title"), mensaje:val("d-letter"),
      tipoMinijuego:type, urlFoto:val("d-url") || pendingPhoto, datosExtraJuego:extra,
      colorTarjeta:selected === 24 ? "gold" : val("d-color")
    };
    return validateDraft({portada, dias:{...custom.dias, [selected]:item}});
  }

  async function persist(draft) {
    if (database) await draftOperation(database, "readwrite", draft);
    custom = draft;
    dirty = false;
    drawCover();
  }

  async function runBusy(action) {
    if (busy) return;
    busy = true;
    const controls = [...$("editForm").querySelectorAll("input,select,button,textarea")];
    controls.forEach(control => { control.disabled = true; });
    try { await action(); }
    catch (error) { say(error.message || "No se pudo completar la acción."); }
    finally {
      busy = false;
      controls.forEach(control => { control.disabled = false; });
    }
  }

  $("editButton").addEventListener("click", () => {
    if (!dirty) {
      renderCoverFields();
      renderDayFields();
      say(storageError ? "El almacenamiento local no está disponible. Exporta una copia para conservar tus cambios." : "");
    }
    $("editor").showModal();
  });
  $("editForm").addEventListener("input", event => {
    if (![chooser, $("importFile"), $("d-upload")].includes(event.target)) markDirty();
  });
  chooser.addEventListener("change", () => {
    const day = Number(chooser.value);
    chooser.value = selected;
    runBusy(async () => {
      if (dirty) await persist(editedDraft());
      selected = day;
      renderDayFields();
      say("");
    });
  });
  $("editForm").addEventListener("submit", event => {
    event.preventDefault();
    runBusy(async () => {
      await persist(editedDraft());
      say(database ? "Cambios guardados en este navegador." : "Cambios aplicados para esta sesión. Exporta una copia para conservarlos.");
    });
  });
  $("exportButton").addEventListener("click", () => runBusy(async () => {
    const draft = editedDraft();
    saveBlob(new Blob([JSON.stringify(draft, null, 2)], {type:"application/json"}), "copia-calendario.json");
    say("Copia editable descargada.");
  }));
  $("importButton").addEventListener("click", () => $("importFile").click());
  $("importFile").addEventListener("change", event => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    runBusy(async () => {
      const draft = validateDraft(JSON.parse(await file.text()));
      await persist(draft);
      renderCoverFields();
      renderDayFields();
      say("Copia importada.");
    });
  });
  $("shareButton").addEventListener("click", () => runBusy(async () => {
    ensure(/^https?:$/.test(location.protocol), "Abre el calendario desde el servidor local incluido para crear el ZIP.");
    say("Preparando la versión para regalar…");
    const archive = await buildGiftZip(editedDraft());
    saveBlob(archive, "Para-Mi-Princesa-para-regalar.zip");
    say("Versión para regalar descargada. Sus fotos y textos ya están incluidos.");
  }));
}

async function buildGiftZip(draft) {
  const files = await Promise.all(exportFiles.map(async name => {
    const response = await fetch(name);
    ensure(response.ok, "No pudimos incluir el archivo " + name + ".");
    return [name, new Uint8Array(await response.arrayBuffer())];
  }));
  const encoded = new TextEncoder();
  const edition = {portada:draft.portada, dias:{}, edicion:crypto.randomUUID()};
  const photoPaths = [];
  for (const day of calendarioData) {
    const item = {...(draft.dias[day.dia] || day)};
    if (item.urlFoto) {
      let response;
      try { response = await fetch(item.urlFoto); }
      catch { throw Error("No pudimos incluir la foto del día " + day.dia + ". Súbela desde tu dispositivo e inténtalo de nuevo."); }
      const type = response.headers.get("content-type")?.split(";")[0];
      const extension = imageExtension(type) ||
        item.urlFoto.match(/^fotos\/[\w.-]+\.(jpe?g|png|webp|avif|gif)$/i)?.[1]?.toLowerCase();
      ensure(response.ok && extension, "Revisa la foto del día " + day.dia + " o súbela desde tu dispositivo.");
      item.urlFoto = "fotos/dia-" + dayText(day.dia) + "." + extension;
      files.push([item.urlFoto, new Uint8Array(await response.arrayBuffer())]);
      photoPaths.push(item.urlFoto);
    }
    edition.dias[day.dia] = item;
  }
  files.push(["personalizacion.js",encoded.encode("window.calendarioPersonalizado = " + JSON.stringify(edition).replace(/</g,"\\u003c") + ";")]);
  files.push(["fotos-offline.json",encoded.encode(JSON.stringify(photoPaths))]);
  return zipFiles(files);
}

// ZIP sin compresión. Las fotos ya tienen su propia compresión y conservan sus bytes originales.
function zipFiles(files) {
  const encoder = new TextEncoder();
  const crcTable = Uint32Array.from({length:256}, (_, value) => {
    let crc = value;
    for (let i = 0; i < 8; i++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    return crc;
  });
  const parts = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  const now = new Date();
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const [name, bytes] of files) {
    const label = encoder.encode(name);
    const header = new DataView(new ArrayBuffer(30));
    const entry = new DataView(new ArrayBuffer(46));
    let crc = 0xffffffff;
    for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
    header.setUint32(0,0x04034b50,true);
    header.setUint16(4,20,true);
    header.setUint16(12,dosDate,true);
    header.setUint32(14,(crc ^ 0xffffffff) >>> 0,true);
    header.setUint32(18,bytes.length,true);
    header.setUint32(22,bytes.length,true);
    header.setUint16(26,label.length,true);
    entry.setUint32(0,0x02014b50,true);
    entry.setUint16(4,20,true);
    new Uint8Array(entry.buffer).set(new Uint8Array(header.buffer).subarray(4,30),6);
    entry.setUint32(42,offset,true);
    parts.push(header.buffer,label,bytes);
    directory.push(entry.buffer,label);
    offset += header.byteLength + label.length + bytes.length;
    directorySize += entry.byteLength + label.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);
  end.setUint16(8,files.length,true);
  end.setUint16(10,files.length,true);
  end.setUint32(12,directorySize,true);
  end.setUint32(16,offset,true);
  return new Blob([...parts,...directory,end.buffer],{type:"application/zip"});
}
