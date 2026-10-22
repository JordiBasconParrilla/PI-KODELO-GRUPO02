// KODELO — resaltado estilo VS Code + editor de práctica (todo local, sin backend)
function escHtml(s){return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}

const HL = {
  Java: /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|\b(abstract|assert|boolean|break|byte|case|catch|char|class|const|continue|default|do|double|else|enum|extends|final|finally|float|for|goto|if|implements|import|instanceof|int|interface|long|native|new|package|private|protected|public|return|short|static|strictfp|super|switch|synchronized|this|throw|throws|transient|try|void|volatile|while|var|record|sealed|permits|yield|true|false|null)\b|(@\w+)/g,
  Python: /(#[^\n]*)|('''[\s\S]*?(?:'''|$)|"""[\s\S]*?(?:"""|$)|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(\b\d[\d_]*(?:\.\d+)?\b)|([A-Za-z_]\w*)(?=\s*\()|\b(False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield|match|case)\b|(@\w+)/g,
  SQL: /(--[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|('(?:[^']|'')*')|(\b\d+(?:\.\d+)?\b)|\b(count|avg|sum|min|max|now|upper|lower|length|concat|coalesce|round)\b|\b(select|from|where|join|inner|left|right|full|outer|on|group|by|having|order|limit|offset|insert|into|values|update|set|delete|create|table|alter|drop|as|and|or|not|null|distinct|union|all|exists|between|like|is|desc|asc|primary|key|foreign|references)\b/gi,
  HTML: /(&lt;!--[\s\S]*?--&gt;)|(&lt;\/?[A-Za-z][\w-]*)|(\/?&gt;)|([\w-]+)(=)("[^"\n]*"|'[^'\n]*')/g
};

function highlightCode(src, lang){
  const text = escHtml(src);
  const wrap = (cls, s) => '<span class="' + cls + '">' + s + "</span>";
  let out;
  if(lang === "HTML"){
    out = text.replace(HL.HTML, (m, com, tagOpen, tagClose, attr, eq, str) => {
      if(com) return wrap("tok-c", com);
      if(tagOpen) return wrap("tok-tag", tagOpen);
      if(tagClose) return wrap("tok-p", tagClose);
      if(attr) return wrap("tok-a", attr) + eq + wrap("tok-s", str);
      return m;
    });
  } else {
    const re = HL[lang] || HL.Java;
    re.lastIndex = 0;
    out = text.replace(re, (m, com, str, num, fn, kw, deco) => {
      if(com) return wrap("tok-c", com);
      if(str) return wrap("tok-s", str);
      if(num) return wrap("tok-n", num);
      if(fn) return wrap("tok-f", fn);
      if(kw) return wrap("tok-k", kw);
      if(deco) return wrap("tok-a", deco);
      return m;
    });
  }
  if(src.endsWith("\n")) out += " ";
  return out;
}

// Detección mock de errores por lenguaje: devuelve [{line, msg}] (una por línea)
function findErrors(code, lang){
  const errors = []; const seen = new Set();
  const add = (line, msg) => { if(line < 1 || seen.has(line)) return; seen.add(line); if(errors.length < 12) errors.push({line, msg}); };
  const lines = code.split("\n");
  if(lang === "HTML"){
    const voids = new Set("area,base,br,col,embed,hr,img,input,link,meta,param,source,track,wbr".split(","));
    const re = /<!--[\s\S]*?-->|<\/?[A-Za-z][\w-]*(?:\s+[\w-]+(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?)*\s*\/?>/g;
    const stack = []; let m;
    const lineOf = off => code.slice(0, off).split("\n").length;
    while((m = re.exec(code))){
      const t = m[0], ln = lineOf(m.index);
      if(t.startsWith("<!--")) continue;
      const isClose = t[1] === "/";
      const name = ((t.match(/^<\/?([A-Za-z][\w-]*)/) || [])[1] || "").toLowerCase();
      if(!name) continue;
      const selfClose = /\/>$/.test(t) || voids.has(name);
      if(isClose){
        const top = stack[stack.length - 1];
        if(top && top.name === name) stack.pop();
        else add(ln, "Cierre </" + name + "> sin apertura");
      } else if(!selfClose) stack.push({name, line: ln});
    }
    stack.forEach(s => add(s.line, "Falta cerrar <" + s.name + ">"));
    return errors.sort((a,b)=>a.line-b.line);
  }
  const pairs = {")":"(", "]":"[", "}":"{"};
  const stack = [];
  let i = 0, line = 1, inStr = null, triple = false, inBlock = false, inLine = false;
  while(i < code.length){
    const ch = code[i];
    if(ch === "\n"){ if(inStr && !triple){ add(line, "Cadena sin cerrar"); inStr = null; } inLine = false; line++; i++; continue; }
    if(inLine){ i++; continue; }
    if(inBlock){ if(ch === "*" && code[i+1] === "/"){ inBlock = false; i += 2; } else i++; continue; }
    if(inStr){
      if(triple){ if(code.startsWith(inStr+inStr+inStr, i)){ inStr = null; triple = false; i += 3; } else i++; continue; }
      if(ch === "\\"){ i += 2; continue; }
      if(lang === "SQL" && inStr === "'" && ch === "'" && code[i+1] === "'"){ i += 2; continue; }
      if(ch === inStr){ inStr = null; i++; continue; }
      i++; continue;
    }
    if(lang === "Java" && ch === "/" && code[i+1] === "/"){ inLine = true; i += 2; continue; }
    if(lang === "Python" && ch === "#"){ inLine = true; i++; continue; }
    if(lang === "SQL" && ch === "-" && code[i+1] === "-"){ inLine = true; i += 2; continue; }
    if(ch === "/" && code[i+1] === "*"){ inBlock = true; i += 2; continue; }
    if(ch === '"' || ch === "'" || (ch === "`" && lang === "Java")){
      if(lang === "Python" && (code.startsWith('"""', i) || code.startsWith("'''", i))){ inStr = ch; triple = true; i += 3; continue; }
      inStr = ch; i++; continue;
    }
    if(ch === "(" || ch === "[" || ch === "{"){ stack.push({ch, line}); i++; continue; }
    if(pairs[ch]){
      const top = stack[stack.length - 1];
      if(top && top.ch === pairs[ch]) stack.pop();
      else add(line, "Cierre '" + ch + "' sin apertura");
      i++; continue;
    }
    i++;
  }
  stack.forEach(s => add(s.line, "Falta cerrar '" + s.ch + "'"));
  lines.forEach((raw, idx) => {
    const ln = idx + 1, t = raw.trim();
    if(!t) return;
    if(lang === "Java"){
      if(/^(\/\/|\/\*|\*|@|\})/.test(t) || /[;{}:,]$/.test(t)) return;
      if(/^(if|for|while|switch|catch|finally|try|do|else|class|interface|enum|case|default)\b/.test(t)) return;
      if(/=|\(/.test(t) || /^(return|throw|break|continue|new)\b/.test(t)) add(ln, "Falta ';' al final");
    } else if(lang === "Python"){
      if(/^#/.test(t)) return;
      if(/^(def|if|elif|else|for|while|class|try|except|finally|with|match|case)\b/.test(t) && !/:\s*(#.*)?$/.test(t)) add(ln, "Falta ':' al final");
    }
  });
  return errors.sort((a,b)=>a.line-b.line);
}

// Subraya con rojo ondulado solo las líneas de error seguras (sin spans abiertos a medias)
function highlightWithErrors(src, lang, errs){
  if(!errs.length) return highlightCode(src, lang);
  const parts = highlightCode(src, lang).split("\n");
  const errLines = new Set(errs.map(e => e.line));
  let depth = 0;
  for(let i = 0; i < parts.length; i++){
    const o = (parts[i].match(/<span\b/g) || []).length;
    const c = (parts[i].match(/<\/span>/g) || []).length;
    if(errLines.has(i+1) && depth === 0 && o === c && parts[i].trim() !== "") parts[i] = '<span class="squig">' + parts[i] + "</span>";
    depth += o - c;
  }
  return parts.join("\n");
}

if(typeof document !== "undefined"){
  const langSel = document.getElementById("practiceLang");
  const ta = document.getElementById("practiceEditor");
  if(langSel && ta){
    const code = document.getElementById("hlCode");
    const pre = document.getElementById("hlPre");
    const gutter = document.getElementById("practiceGutter");
    const status = document.getElementById("practiceStatus");
    const FALLBACK = {
      Java: 'public class Main {\n  public static void main(String[] args) {\n    // Escribe y verás colores estilo VS Code\n    System.out.println("Hola KODELO");\n  }\n}',
      Python: 'def saludo(nombre):\n    # Escribe y verás colores estilo VS Code\n    return f"Hola, {nombre}"\n\nprint(saludo("KODY"))',
      SQL: '-- Escribe y verás colores estilo VS Code\nSELECT nick, elo\nFROM USUARIO\nWHERE elo > 1000\nORDER BY elo DESC\nLIMIT 5;',
      HTML: '<!-- Escribe y verás colores estilo VS Code -->\n<article class="card">\n  <h2>Hola KODY</h2>\n  <p>ELO 1200</p>\n  <button>Retar</button>\n</article>'
    };
    const starter = l => {
      try{ if(typeof PROBLEMS !== "undefined" && PROBLEMS[l]) return PROBLEMS[l].template; }catch(e){}
      return FALLBACK[l] || "";
    };
    const errBox = document.getElementById("practiceErrors");
    const render = () => {
      const lang = langSel.value;
      const errs = findErrors(ta.value, lang);
      code.innerHTML = highlightWithErrors(ta.value, lang, errs) || "\n";
      const errSet = new Set(errs.map(e => e.line));
      const n = ta.value.split("\n").length;
      gutter.innerHTML = Array.from({length:n},(_,i)=> errSet.has(i+1) ? '<span class="gutter-err">● ' + (i+1) + "</span>" : (i+1)).join("<br>");
      status.textContent = lang + " · " + n + " líneas · " + ta.value.length + " caracteres" + (errs.length ? " · ⚠ " + errs.length + (errs.length === 1 ? " error" : " errores") : "");
      if(errBox) errBox.innerHTML = errs.length
        ? errs.map(e => "<div><b>línea " + e.line + ":</b> " + e.msg + "</div>").join("")
        : '<div class="ok-line">✔ Sin errores</div>';
    };
    const sync = () => { pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; gutter.scrollTop = ta.scrollTop; };
    ta.value = starter(langSel.value); render();
    langSel.addEventListener("change", () => { ta.value = starter(langSel.value); render(); ta.focus(); });
    ta.addEventListener("input", render);
    ta.addEventListener("scroll", sync);
    ta.addEventListener("keydown", e => {
      if(e.key === "Tab"){ e.preventDefault(); const s = ta.selectionStart;
        ta.value = ta.value.slice(0,s) + "  " + ta.value.slice(ta.selectionEnd);
        ta.selectionStart = ta.selectionEnd = s + 2; render(); }
      if((e.ctrlKey || e.metaKey) && e.key === "Enter") document.getElementById("practiceRun").click();
    });
    document.getElementById("practiceRun").onclick = () => {
      const lang = langSel.value, cons = document.getElementById("practiceConsole");
      cons.textContent += "▶ Ejecutando (" + lang + ")…\n"; cons.scrollTop = 9999;
      setTimeout(() => {
        let ok = null;
        try{ ok = PROBLEMS[lang].check(ta.value); }catch(e){}
        cons.textContent += ok === true ? "✔ Válido: pasa la comprobación mock\n"
          : ok === false ? "✘ Revisa el código: no pasa la validación mock\n"
          : "✔ Ejecución mock completada\n";
        cons.scrollTop = 9999;
      }, 600);
    };
    document.getElementById("practiceCopy").onclick = () => {
      if(navigator.clipboard) navigator.clipboard.writeText(ta.value);
    };
    document.getElementById("practiceClear").onclick = () => { ta.value = starter(langSel.value); render(); ta.focus(); };
  }
}
