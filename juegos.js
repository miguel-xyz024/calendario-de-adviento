const GAME_TYPES = {
  swap: "🧩 Rompecabezas 4×4", memory: "🃏 Memorama de pareja",
  scratch: "✨ Raspa y gana", trivia: "💌 Trivia de nosotros",
  word: "🔤 Palabra secreta", search: "🔎 Sopa de letras romántica",
  slide: "🧩 Rompecabezas deslizante"
};
const LETTERS = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ";

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function gameButton(text, className = "secondary", callback) {
  const button = element("button", className, text);
  button.type = "button";
  button.addEventListener("click", callback);
  return button;
}

function shuffled(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function normalized(text) {
  return text.toLocaleUpperCase("es").normalize("NFD").replace(/N\u0303/g, "Ñ").replace(/\p{M}/gu, "");
}

function placeholderPhoto() {
  const placeholder = element("div", "photo-placeholder");
  const star = element("span", "", "✦");
  star.setAttribute("aria-hidden", "true");
  placeholder.append(star, element("strong", "", "Espacio para tu foto"));
  return placeholder;
}

function photoElement(url, className, alt) {
  if (!url) return placeholderPhoto();
  const img = element("img", className);
  img.alt = alt;
  img.addEventListener("error", () => img.replaceWith(placeholderPhoto()), { once: true });
  img.src = url;
  return img;
}

function createGameBoard(area, columns, additionalClass = "") {
  const board = element("div", "game-board " + additionalClass);
  board.style.gridTemplateColumns = "repeat(" + columns + ",minmax(0,1fr))";
  area.append(board);
  return board;
}

function puzzleGame({area, photo, complete, signal}, sliding) {
  const correct = Array.from({length: 16}, (_, i) => i);
  const pieces = sliding ? [...correct] : shuffled(correct);
  const isSolved = () => pieces.every((piece, index) => piece === index);
  const exchange = (a, b) => { [pieces[a], pieces[b]] = [pieces[b], pieces[a]]; };
  let empty = 15;
  let selected = -1;
  const moves = [15];
  const nearby = (a, b) => Math.abs(a % 4 - b % 4) + Math.abs(Math.floor(a / 4) - Math.floor(b / 4)) === 1;

  if (sliding) {
    for (let i = 0; i < 16; i++) {
      const options = correct.filter(slot => nearby(slot, empty) && !moves.includes(slot));
      if (!options.length) break;
      const next = shuffled(options)[0];
      exchange(next, empty);
      empty = next;
      moves.push(next);
    }
  } else if (isSolved()) {
    exchange(0, 1);
  }

  area.append(element("p", "", sliding ? "Toca una pieza junto al hueco para moverla." : "Toca dos piezas para intercambiarlas y armar la foto."));
  let imageReady = false;
  let paint = () => {};
  if (photo) {
    const image = new Image();
    image.onload = () => { imageReady = true; if (!signal.aborted) paint(); };
    image.src = photo;
  }
  area.append(element("p", "photo-note", "Si falta la foto, ordena las piezas del 1 al " + (sliding ? "15" : "16") + "."));
  const board = createGameBoard(area, 4);
  const buttons = correct.map(index => gameButton("", "tile", () => {
    if (sliding) {
      if (!nearby(index, empty)) return;
      exchange(index, empty);
      empty = index;
      if (moves.at(-2) === index) moves.pop();
      else moves.push(index);
    } else if (selected === -1) {
      selected = index;
    } else {
      exchange(selected, index);
      selected = -1;
    }
    paint();
    if (isSolved()) complete();
  }));
  board.append(...buttons);

  paint = () => {
    buttons.forEach((button, index) => {
      const piece = pieces[index];
      const isEmpty = sliding && piece === 15;
      button.className = "tile" + (isEmpty ? " empty" : imageReady ? "" : " placeholder");
      button.textContent = isEmpty || imageReady ? "" : String(piece + 1);
      button.setAttribute("aria-label", isEmpty ? "Espacio vacío" : "Pieza " + (piece + 1));
      button.setAttribute("aria-pressed", String(selected === index));
      button.style.backgroundImage = imageReady && !isEmpty ? "url(" + JSON.stringify(photo) + ")" : "";
      button.style.backgroundPosition = (piece % 4) * 100 / 3 + "% " + Math.floor(piece / 4) * 100 / 3 + "%";
    });
    area.querySelector(".photo-note").hidden = imageReady;
  };
  paint();

  return () => {
    if (sliding) {
      for (let step = 0; step < 4 && moves.length > 1; step++) {
        moves.pop();
        const previous = moves.at(-1);
        exchange(previous, empty);
        empty = previous;
      }
    } else {
      for (let step = 0; step < 3 && !isSolved(); step++) {
        const wrong = pieces.findIndex((piece, index) => piece !== index);
        exchange(wrong, pieces.indexOf(wrong));
      }
      selected = -1;
    }
    paint();
    if (isSolved()) complete();
    return sliding ? "Movimos cuatro piezas hacia una solución." : "Varias piezas quedaron en su sitio.";
  };
}

function memoryGame({area, extra, complete, signal}) {
  const cards = shuffled([...extra.simbolos, ...extra.simbolos]);
  const matches = new Set();
  let first = -1;
  let waiting = false;
  let timer;
  signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  area.append(element("p", "", "Voltea las tarjetas y encuentra los seis pares."));
  const board = createGameBoard(area, 3);
  board.style.aspectRatio = "3 / 4";
  const buttons = cards.map((symbol, index) => gameButton("✦", "memory-card", () => {
    if (waiting || index === first || matches.has(index)) return;
    reveal(index, true);
    if (first < 0) {
      first = index;
    } else if (symbol === cards[first]) {
      match([first, index]);
      first = -1;
    } else {
      waiting = true;
      timer = setTimeout(() => {
        reveal(first, false);
        reveal(index, false);
        first = -1;
        waiting = false;
      }, 720);
    }
  }));
  board.append(...buttons);
  buttons.forEach((_, i) => reveal(i, false));

  function reveal(index, shown) {
    const button = buttons[index];
    button.classList.toggle("revealed", shown);
    button.textContent = shown ? cards[index] : "✦";
    button.setAttribute("aria-label", shown ? cards[index] : "Tarjeta " + (index + 1));
    button.setAttribute("aria-pressed", String(shown));
  }

  function match(indices) {
    for (const index of indices) {
      matches.add(index);
      reveal(index, true);
      buttons[index].disabled = true;
      buttons[index].classList.add("matched");
    }
    if (matches.size === cards.length) complete();
  }

  return () => {
    clearTimeout(timer);
    waiting = false;
    const start = first >= 0 ? first : cards.findIndex((_, index) => !matches.has(index));
    first = -1;
    buttons.forEach((_, index) => { if (!matches.has(index)) reveal(index, false); });
    match(cards.flatMap((symbol, index) => symbol === cards[start] ? [index] : []));
    return "Encontramos un par.";
  };
}

function scratchGame({area, photo, complete}) {
  const size = 288;
  area.append(element("p", "", "Desliza el dedo sobre la estrella para descubrir lo que hay debajo."));
  const stage = element("div", "scratch");
  const canvas = element("canvas");
  canvas.width = canvas.height = size;
  canvas.setAttribute("aria-hidden", "true");
  stage.append(photoElement(photo, "photo", "Foto sorpresa"), canvas);
  area.append(stage);
  const ctx = canvas.getContext("2d", {willReadFrequently: true});
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, "#f0d795");
  gradient.addColorStop(.47, "#aa7e35");
  gradient.addColorStop(1, "#e8c884");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#fff4cf";
  ctx.textAlign = "center";
  ctx.font = "94px Georgia";
  ctx.fillText("✦", size / 2, size / 2 + 26);
  ctx.globalCompositeOperation = "destination-out";
  ctx.lineCap = "round";
  ctx.lineWidth = 42;
  let pointer = null;
  let prior;
  let strokes = 0;
  let finished = false;
  let row = 0;

  function line(from, to) {
    ctx.beginPath();
    ctx.moveTo(...from);
    ctx.lineTo(...to);
    ctx.stroke();
  }
  function check() {
    if (finished) return;
    const pixels = ctx.getImageData(0, 0, size, size).data;
    let removed = 0;
    for (let i = 3; i < pixels.length; i += 52) if (pixels[i] === 0) removed++;
    if (removed / Math.ceil(pixels.length / 52) >= .56) {
      finished = true;
      complete();
    }
  }
  function scrape(event) {
    const bounds = canvas.getBoundingClientRect();
    const next = [(event.clientX - bounds.left) * size / bounds.width, (event.clientY - bounds.top) * size / bounds.height];
    line(prior || [next[0] + 1, next[1]], next);
    prior = next;
    if (++strokes % 7 === 0) check();
  }
  canvas.addEventListener("pointerdown", event => {
    if (pointer !== null || (event.pointerType === "mouse" && event.button !== 0)) return;
    pointer = event.pointerId;
    prior = null;
    canvas.setPointerCapture(pointer);
    scrape(event);
  });
  canvas.addEventListener("pointermove", event => { if (event.pointerId === pointer) scrape(event); });
  function stop(event) {
    if (event.pointerId === pointer) {
      pointer = null;
      check();
    }
  }
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);
  function scrapeRow() {
    const y = 18 + 38 * row++;
    line([0, y], [size, y]);
    check();
  }
  const button = gameButton("Raspar una franja", "secondary scratch-button", scrapeRow);
  area.append(button);
  return () => {
    for (let i = 0; i < 2 && !finished; i++) scrapeRow();
    return "Revelamos dos franjas.";
  };
}

function triviaGame({area, extra, complete}) {
  area.append(element("p", "", extra.pregunta));
  const choices = element("div", "choices");
  area.append(choices);
  const feedback = element("div", "game-feedback");
  feedback.setAttribute("role", "status");
  area.append(feedback);
  const buttons = extra.opciones.map((option, index) => gameButton(option, "secondary", () => {
    if (index === extra.correcta) complete();
    else {
      buttons[index].disabled = true;
      feedback.textContent = "Prueba otra respuesta.";
    }
  }));
  choices.append(...buttons);
  return () => {
    const wrong = buttons.findIndex((button, index) => !button.disabled && index !== extra.correcta);
    if (wrong >= 0) {
      buttons[wrong].disabled = true;
      return "Eliminamos una respuesta incorrecta.";
    }
    buttons[extra.correcta].classList.add("primary");
    return "Marcamos la opción correcta.";
  };
}

function secretWordGame({area, extra, complete}) {
  const letters = [...extra.palabra.normalize("NFC")];
  const guessed = new Set();
  area.append(element("p", "", "Elige letras para descubrir la palabra o frase secreta."));
  const phrase = element("p", "answer");
  phrase.setAttribute("role", "status");
  const alphabet = element("div", "alphabet");
  area.append(phrase, alphabet);
  const buttons = new Map([...LETTERS].map(letter => [letter, gameButton(letter, "secondary", () => guess(letter))]));
  alphabet.append(...buttons.values());
  const hidden = letter => /^[A-ZÑ]$/.test(normalized(letter)) && !guessed.has(normalized(letter));
  function paint() {
    phrase.textContent = letters.map(letter => hidden(letter) ? "_" : letter).join("");
  }
  function guess(letter) {
    guessed.add(letter);
    buttons.get(letter).disabled = true;
    paint();
    if (!letters.some(hidden)) complete();
  }
  paint();
  return () => {
    guess(normalized(letters.find(hidden)));
    return "Revelamos una letra.";
  };
}

function makeWordSearch(words) {
  const size = 9;
  const cells = Array(size * size).fill("");
  const positions = new Map();
  for (const word of words) {
    const paths = [];
    for (let start = 0; start < cells.length; start++) {
      for (const [dx, dy] of [[1,0], [0,1], [1,1], [-1,1], [-1,0], [0,-1], [-1,-1], [1,-1]]) {
        const x = start % size;
        const y = Math.floor(start / size);
        const endX = x + dx * (word.length - 1);
        const endY = y + dy * (word.length - 1);
        if (endX < 0 || endY < 0 || endX >= size || endY >= size) continue;
        const path = [...word].map((_, index) => start + index * (dx + size * dy));
        if (path.every((cell, index) => !cells[cell] || cells[cell] === word[index])) paths.push(path);
      }
    }
    if (!paths.length) {
      cells.fill("");
      positions.clear();
      words.forEach((item, row) => positions.set(item, [...item].map((_, column) => row * size + column)));
      break;
    }
    const path = shuffled(paths)[0];
    path.forEach((cell, index) => { cells[cell] = word[index]; });
    positions.set(word, path);
  }
  for (const [word, path] of positions) path.forEach((cell, index) => { cells[cell] = word[index]; });
  return { size, cells: cells.map(cell => cell || LETTERS[Math.floor(Math.random() * LETTERS.length)]), positions };
}

function wordSearchGame({area, extra, complete}) {
  const words = extra.palabras.map(normalized);
  const {size, cells, positions} = makeWordSearch(words);
  const found = new Set();
  const marked = new Set();
  let start = null;
  area.append(element("p", "", "Toca la primera y la última letra de una palabra en línea recta."));
  const board = createGameBoard(area, size, "word-search");
  const buttons = cells.map((letter, index) => gameButton(letter, "", () => select(index)));
  board.append(...buttons);
  const list = element("div", "words");
  const labels = new Map(words.map((word, i) => [word, element("span", "", extra.palabras[i])]));
  list.append(...labels.values());
  area.append(list);

  function paint() {
    buttons.forEach((button, index) => {
      button.setAttribute("aria-pressed", String(start === index));
      button.setAttribute("aria-label", cells[index] + ", fila " + (Math.floor(index / size) + 1) + ", columna " + (index % size + 1));
      button.classList.toggle("found", marked.has(index));
    });
  }
  function record(word, path) {
    labels.get(word).classList.add("found");
    found.add(word);
    path.forEach(cell => marked.add(cell));
    paint();
    if (found.size === words.length) complete();
  }
  function select(index) {
    if (start === null) {
      start = index;
      paint();
      return;
    }
    const origin = start;
    const dx = index % size - start % size;
    const dy = Math.floor(index / size) - Math.floor(start / size);
    start = null;
    paint();
    if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return;
    const step = Math.sign(dx) + size * Math.sign(dy);
    const path = Array.from({length: Math.max(Math.abs(dx), Math.abs(dy)) + 1}, (_, i) => origin + step * i);
    const forward = path.map(cell => cells[cell]).join("");
    const backward = [...forward].reverse().join("");
    const word = words.find(value => !found.has(value) && (value === forward || value === backward));
    if (word) record(word, path);
  }
  paint();
  return () => {
    const word = words.find(value => !found.has(value));
    start = null;
    record(word, positions.get(word));
    return "Marcamos una palabra.";
  };
}

const GAME_ENGINES = {
  swap: context => puzzleGame(context, false),
  slide: context => puzzleGame(context, true),
  memory: memoryGame, scratch: scratchGame, trivia: triviaGame, word: secretWordGame, search: wordSearchGame
};
