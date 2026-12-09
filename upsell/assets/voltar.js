/* Botão "Assistir ao meu vídeo": leva de volta ao recado comprado no quiz (mesmo site).
   O quiz guarda o código do recado em localStorage("recado_r"). */
(function () {
  "use strict";
  var r = "";
  try { r = localStorage.getItem("recado_r") || ""; } catch (e) {}
  if (!/^[a-f0-9]{24}$/.test(r)) return;
  Array.prototype.forEach.call(document.querySelectorAll("[data-video-recado]"), function (a) {
    a.href = "/?r=" + r;
    a.hidden = false;
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-sem-video]"), function (p) { p.hidden = true; });
})();
