/* La portada y los 24 regalos se editan aquí o desde «Personalizar».
   urlFoto: deja "" para mostrar un espacio reservado, o usa "fotos/dia-01.jpg".
   Las rutas son relativas a index.html. Agrega las imágenes originales en fotos/.
   tipoMinijuego: swap, memory, scratch, trivia, word, search, slide.
   datosExtraJuego: trivia usa pregunta, opciones (3) y correcta (índice 0–2).
   word usa palabra, search usa palabras (4–5 de hasta 9 letras), memory usa
   simbolos (6 distintos). Los rompecabezas y el raspado usan {}.
   colorTarjeta: chalk (crema), sage (salvia), coal (carbón), red (rojo).
   El día 24 conserva el acabado dorado. */
const portadaData = {
  anio: new Date().getFullYear(),
  titulo: "Mi amor",
  emojis: "🎄 ❤️",
  subtitulo: "CALENDARIO DE ADVIENTO",
  dedicatoria: "Esta es nuestra primera navidad juntos y me emociona mucho poder demostrarte cuánto te amo por medio de estas 24 sorpresas, espero que te gusten ❤️",
  firma: "Con amor"
};

const iconosMemoria = ["🎄", "❤️", "🎁", "🧸", "⭐", "❄️"];

const calendarioData = [
  { dia: 1, titulo: "Arma nuestro recuerdo especial", mensaje: "Quería empezar diciembre con un recuerdo de los dos. Me hace feliz pensar que todavía nos quedan muchísimas fotos por tomar y muchas risas por compartir. Te amo.", tipoMinijuego: "swap", urlFoto: "", datosExtraJuego: {}, colorTarjeta: "sage" },
  { dia: 2, titulo: "Dos de cada cosa bonita", mensaje: "De mis planes favoritos, casi todos tienen algo en común. Tú estás en ellos.", tipoMinijuego: "memory", urlFoto: "", datosExtraJuego: { simbolos: [...iconosMemoria] }, colorTarjeta: "coal" },
  { dia: 3, titulo: "Una sorpresa escondida", mensaje: "Hoy te dejo un pedacito de mi cariño escondido. Ojalá te saque una sonrisa cuando lo descubras.", tipoMinijuego: "scratch", urlFoto: "", datosExtraJuego: {}, colorTarjeta: "red" },
  { dia: 4, titulo: "Nuestra primera Navidad", mensaje: "Me emociona poder decir que esta Navidad es la primera de muchas que quiero pasar contigo.", tipoMinijuego: "trivia", urlFoto: "", datosExtraJuego: { pregunta: "¿En qué mes empieza nuestro calendario de Adviento?", opciones: ["Noviembre", "Diciembre", "Enero"], correcta: 1 }, colorTarjeta: "chalk" },
  { dia: 5, titulo: "Mi apodo favorito", mensaje: "Esta palabra se me sale sola cada vez que pienso en ti.", tipoMinijuego: "word", urlFoto: "", datosExtraJuego: { palabra: "MI AMOR" }, colorTarjeta: "red" },
  { dia: 6, titulo: "Palabras para ti", mensaje: "Si juntara las palabras que más me recuerdan a nosotros, siempre terminaría escribiendo otra carta para ti.", tipoMinijuego: "search", urlFoto: "", datosExtraJuego: { palabras: ["AMOR", "RISAS", "BESOS", "LUZ"] }, colorTarjeta: "sage" },
  { dia: 7, titulo: "Pieza por pieza", mensaje: "Me gustan las cosas que hemos ido construyendo poquito a poquito, hasta en los días más normales.", tipoMinijuego: "slide", urlFoto: "", datosExtraJuego: {}, colorTarjeta: "coal" },
  { dia: 8, titulo: "Un recuerdo de invierno", mensaje: "Me gusta que en diciembre hasta las cosas pequeñas tienen algo especial. Y contigo las disfruto el doble.", tipoMinijuego: "swap", urlFoto: "", datosExtraJuego: {}, colorTarjeta: "chalk" },
  { dia: 9, titulo: "Encuentra las parejas", mensaje: "Si pudiera elegir de nuevo con quién compartir mis mejores días, te escogería a ti.", tipoMinijuego: "memory", urlFoto: "", datosExtraJuego: { simbolos: ["💌", "🌙", "🎀", "🍪", "🫶", "☕"] }, colorTarjeta: "red" },
  { dia: 10, titulo: "Debajo de la nieve", mensaje: "Guardo con cariño esos momentos que no planeamos y terminan siendo los que más recuerdo.", tipoMinijuego: "scratch", urlFoto: "", datosExtraJuego: {}, colorTarjeta: "coal" },
  { dia: 11, titulo: "Una pista en mi firma", mensaje: "Me gusta dejarte unas palabras bonitas aunque el día esté lleno de cosas por hacer.", tipoMinijuego: "trivia", urlFoto: "", datosExtraJuego: { pregunta: "¿Qué día celebramos Navidad?", opciones: ["25 de diciembre", "1 de diciembre", "31 de diciembre"], correcta: 0 }, colorTarjeta: "sage" },
  { dia: 12, titulo: "Lo que siempre quiero decirte", mensaje: "Hay algo que te diría todos los días si pudiera tenerte cerquita.", tipoMinijuego: "word", urlFoto: "", datosExtraJuego: { palabra: "TE AMO" }, colorTarjeta: "chalk" },
  { dia: 13, titulo: "El lado bonito del día", mensaje: "Gracias por hacerme feliz con detalles que a veces ni siquiera sabes que noto.", tipoMinijuego: "search", urlFoto: "", datosExtraJuego: { palabras: ["ABRAZO", "SONRISA", "PAZ", "CARIÑO"] }, colorTarjeta: "coal" },
  { dia: 14, titulo: "Todo en su lugar", mensaje: "Hoy te dejo otro recuerdo para armar. Mientras lo haces, imagina que te estoy abrazando.", tipoMinijuego: "slide", urlFoto: "", datosExtraJuego: {}, colorTarjeta: "red" },
  { dia: 15, titulo: "Otra foto para guardar", mensaje: "Quiero que sigamos llenando la galería con fotos espontáneas, caras raras y días preciosos.", tipoMinijuego: "swap", urlFoto: "", datosExtraJuego: {}, colorTarjeta: "red" },
  { dia: 16, titulo: "Pequeñas coincidencias", mensaje: "Me encanta descubrir gustos que compartimos y conocer los tuyos, incluso cuando son distintos a los míos.", tipoMinijuego: "memory", urlFoto: "", datosExtraJuego: { simbolos: ["🎵", "🍿", "🌻", "📷", "🍓", "💫"] }, colorTarjeta: "sage" },
  { dia: 17, titulo: "Algo dentro de la bota", mensaje: "Si pudiera dejarte un regalo en la puerta cada mañana, empezaría con una nota y un abrazo enorme.", tipoMinijuego: "scratch", urlFoto: "", datosExtraJuego: {}, colorTarjeta: "coal" },
  { dia: 18, titulo: "La primera sorpresa", mensaje: "Cada casilla lleva un poquito de mi ilusión por hacerte feliz este diciembre.", tipoMinijuego: "trivia", urlFoto: "", datosExtraJuego: { pregunta: "¿Qué juego abrió el primer día de este calendario?", opciones: ["Memorama", "Trivia", "Rompecabezas"], correcta: 2 }, colorTarjeta: "sage" },
  { dia: 19, titulo: "Una palabra que me recuerda a ti", mensaje: "A veces escucho tu risa y se me olvida lo pesado que pudo haber sido el día.", tipoMinijuego: "word", urlFoto: "", datosExtraJuego: { palabra: "MI ALEGRÍA" }, colorTarjeta: "coal" },
  { dia: 20, titulo: "Nuestro diciembre", mensaje: "Ojalá que, cuando vuelva diciembre, recuerdes algún día de estos y sonrías.", tipoMinijuego: "search", urlFoto: "", datosExtraJuego: { palabras: ["NAVIDAD", "ESTRELLA", "REGALO", "PINO", "MAGIA"] }, colorTarjeta: "sage" },
  { dia: 21, titulo: "Un momento a la vez", mensaje: "Quiero que tengamos tiempo para hablar largo, caminar despacio y reírnos hasta que nos duela la cara.", tipoMinijuego: "slide", urlFoto: "", datosExtraJuego: {}, colorTarjeta: "coal" },
  { dia: 22, titulo: "Juntos bajo el árbol", mensaje: "Ya casi llega Navidad. Qué bonito que estés aquí para compartir conmigo la emoción de la espera.", tipoMinijuego: "swap", urlFoto: "", datosExtraJuego: {}, colorTarjeta: "chalk" },
  { dia: 23, titulo: "La víspera de la sorpresa", mensaje: "Con cada día que pasa me dan más ganas de decirte en persona lo feliz que me hace estar contigo.", tipoMinijuego: "memory", urlFoto: "", datosExtraJuego: { simbolos: ["🕯️", "🎁", "🦌", "🧦", "🔔", "🎄"] }, colorTarjeta: "chalk" },
  { dia: 24, titulo: "Feliz Navidad, mi amor", mensaje: "Gracias por hacer tan bonita nuestra primera Navidad juntos. Me hace ilusión pensar en todos los diciembres que todavía podemos compartir. Te amo, mi amor.", tipoMinijuego: "scratch", urlFoto: "", datosExtraJuego: {}, colorTarjeta: "gold" }
];
