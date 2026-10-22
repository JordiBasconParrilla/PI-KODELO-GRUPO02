// KODELO app — tema, login, navegación, tienda, matchmaking, arena (mock sin backend)
const $=id=>document.getElementById(id);
const views=["view-overview","view-tienda","view-historial","view-perfil","view-arena","view-practice"];
function show(id){views.forEach(v=>$(v).classList.toggle("hidden",v!==id));
  document.querySelectorAll(".side-btn[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===id));
  document.querySelectorAll(".pillnav button").forEach(b=>b.classList.toggle("active",b.dataset.view===id));
  const main=document.querySelector(".main");
  if(main){main.classList.remove("view-anim");void main.offsetWidth;main.classList.add("view-anim");}
  window.scrollTo(0,0);}
function openModal(id){$(id).classList.remove("hidden");}
function closeModal(id){$(id).classList.add("hidden");}
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>closeModal(b.dataset.close));
document.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>show(b.dataset.view));

/* Tema claro / oscuro */
function setTheme(t){document.documentElement.dataset.theme=t;localStorage.setItem("kodelo-theme",t);$("themeBtn").textContent=t==="dark"?"☀️ Claro":"🌙 Oscuro";}
$("themeBtn").onclick=()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark");
setTheme(localStorage.getItem("kodelo-theme")||"light");

/* Login demo */
$("loginForm").addEventListener("submit",e=>{
  e.preventDefault();
  const em=$("email").value.trim(),pw=$("pass").value;
  if(em.toLowerCase()===DEMO_EMAIL.toLowerCase()&&pw===DEMO_PASS){
    $("loginError").classList.add("hidden");
    $("screen-login").classList.add("hidden");$("app").classList.remove("hidden");
    renderAll();
  } else $("loginError").classList.remove("hidden");
});
function renderAll(){renderUser();renderShop();renderHistory();drawSpark();drawElo();show("view-overview");}
function renderUser(){
  $("chipName").textContent=state.user.name;$("chipAvatar").src=state.user.avatar;
  $("helloName").textContent=state.user.name;
  $("eloBig").textContent=state.user.elo.toLocaleString("es-ES");
  $("stCoins").textContent=state.user.coins;$("stWins").textContent=state.user.wins+"W / "+state.user.losses+"L";
  $("profName").value=state.user.name;$("profBio").value=state.user.bio;
  $("invList").innerHTML=state.inventory.map(i=>`<span style="border:1px solid var(--line);border-radius:999px;padding:6px 12px;font-size:12px">${i}</span>`).join(" ");
}
/* Tienda */
function renderShop(){
  $("shopGrid").innerHTML=SHOP.map(it=>{
    const owned=state.inventory.includes(it.name)||it.price===0;
    return `<div class="item"><img src="${it.img}" alt="${it.name}"><h4 style="margin:8px 0 2px;font-size:14px">${it.name}</h4><small style="color:var(--mut)">${it.type}</small><div class="price">${it.price===0?"GRATIS":"◉ "+it.price}</div>
    ${owned?`<button class="btn ghost" onclick="equip('${it.id}')">Equipar</button>`:`<button class="btn" onclick="buy('${it.id}')">Comprar</button>`}</div>`;}).join("");
}
window.buy=id=>{const it=SHOP.find(i=>i.id===id);
  if(state.user.coins<it.price){alert("Puntos insuficientes. Gana duelos 1v1.");return;}
  state.user.coins-=it.price;if(!state.inventory.includes(it.name))state.inventory.push(it.name);renderUser();renderShop();};
window.equip=id=>{const it=SHOP.find(i=>i.id===id);
  if(it.type==="Avatar")state.user.avatar=it.img;
  if(!state.inventory.includes(it.name))state.inventory.push(it.name);renderUser();alert(it.name+" equipado.");};
$("btnSaveProf").onclick=()=>{state.user.name=$("profName").value||state.user.name;state.user.bio=$("profBio").value;renderUser();alert("Perfil actualizado.");};
/* Historial */
function renderHistory(){
  $("histStats").textContent=`Victorias ${state.user.wins} · Derrotas ${state.user.losses} · Winrate ${Math.round(state.user.wins/(state.user.wins+state.user.losses)*100)}% · Tiempo medio ${state.user.avgTime}`;
  $("histTable").innerHTML=state.duels.map(d=>`<tr><td><div class="tok"><i>${d.rival[0]}</i>${d.rival}</div></td><td>${d.lang}</td><td class="${d.res==="win"?"pos":"neg"}">${d.res==="win"?"Victoria":"Derrota"}</td><td>${d.elo}</td><td>${d.time}</td></tr>`).join("");
  $("rankTable").innerHTML=state.duels.map(d=>`<tr><td><div class="tok"><i>${d.rival[0]}</i><span>${d.rival}<br><small style="color:var(--mut)">${d.lang}</small></span></div></td><td>${1200+parseInt(d.elo)}</td><td class="${d.res==="win"?"pos":"neg"}">${d.elo}</td><td>${d.wr}</td><td>☆</td></tr>`).join("");
}
function drawSpark(){
  const c=$("spark");if(!c)return;const x=c.getContext("2d");x.clearRect(0,0,c.width,c.height);
  x.strokeStyle="#8aa4e8";x.lineWidth=2;x.beginPath();
  state.eloHistory.forEach((v,i)=>{const px=10+i*(280/(state.eloHistory.length-1)),py=70-((v-980)/240)*55;i?x.lineTo(px,py):x.moveTo(px,py);});x.stroke();
}
function drawElo(){
  const c=$("eloChart");if(!c)return;const x=c.getContext("2d");x.clearRect(0,0,c.width,c.height);
  x.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue("--line")||"#ccc";
  x.strokeRect(30,10,340,120);x.fillStyle="#7a7f8f";x.font="11px Arial";x.fillText("ELO "+state.eloHistory.at(-1),300,30);
  x.strokeStyle="#7c3aed";x.lineWidth=3;x.beginPath();
  state.eloHistory.forEach((v,i)=>{const px=30+i*(340/(state.eloHistory.length-1)),py=130-((v-980)/260)*110;i?x.lineTo(px,py):x.moveTo(px,py);});x.stroke();
}
/* Matchmaking */
let searchInt=null;
$("btnQuick").onclick=()=>{state.mode="quick";openModal("modalLang");};
$("btnPrivate").onclick=()=>{state.mode="private";const c="KODELO-"+Math.random().toString(36).slice(2,6).toUpperCase();$("roomCode").textContent=c;$("roomLink").value="https://kodelo.gg/duelo/"+c;$("privateStatus").textContent="";openModal("modalPrivate");};
$("btnJoinCode").onclick=()=>{if($("joinCode").value.trim().length<3){alert("Pega un código válido: KODELO-XXXX");return;}state.mode="private";closeModal("modalPrivate");openModal("modalLang");};
$("btnSimJoin").onclick=()=>{state.mode="private";$("privateStatus").textContent="Rival xX_Neo_Xx (ELO 1215) unido. ¡Listo!";setTimeout(()=>{closeModal("modalPrivate");openModal("modalLang");},900);};
$("btnCopy").onclick=()=>{navigator.clipboard?.writeText($("roomLink").value);$("btnCopy").textContent="¡Copiado!";setTimeout(()=>$("btnCopy").textContent="Copiar enlace",1500);};
$("btnCancelSearch").onclick=()=>{closeModal("modalSearch");clearInterval(searchInt);};
document.querySelectorAll(".lang").forEach(b=>b.onclick=()=>{
  state.lang=b.dataset.lang;closeModal("modalLang");
  if(state.mode==="private")startArena();
  else{openModal("modalSearch");let r=20;
    $("searchInfo").innerHTML=`Buscando rival ELO similar… <b id="rango">±${r}</b><br><small>WebSocket &lt;200ms · problema adaptado al ELO medio</small>`;
    clearInterval(searchInt);searchInt=setInterval(()=>{r+=10;const e=$("rango");if(e)e.textContent="±"+r;
      if(r>=60){clearInterval(searchInt);closeModal("modalSearch");startArena();}},900);}
});
/* Arena */
function startArena(){
  const P=PROBLEMS[state.lang];state.problem=P;state.timeLeft=600;state.rivalProgress=0;show("view-arena");
  $("aTitle").textContent=state.lang+" · "+P.title;$("aDiff").textContent=P.diff;
  $("aMeta").textContent=`${P.cat} · ⏱ ${P.time} · 💾 ${P.mem}`;
  $("aEnunciado").textContent=P.enunciado;$("aIO").textContent="⇄ "+P.io;
  $("aExamples").innerHTML=P.examples.map((x,i)=>`<b>Ejemplo ${i+1}</b><pre class="code">Entrada: ${x.in}\nSalida: ${x.out}</pre>`).join("");
  $("aLimits").innerHTML=P.limits.map(l=>`<li>${l}</li>`).join("");
  $("aRival").textContent=state.lang==="SQL"?"AdaLover (ELO 1198)":"xX_Neo_Xx (ELO 1215)";
  $("aKody").textContent="Soy KODY. Lee el enunciado, ejecuta antes del submit y pídeme pista si te atascas.";
  $("editor").value=P.template;updLines();
  $("console").textContent="[sistema] Duelo creado · sandbox Docker listo\n[ws] latencia 87ms · timer sincronizado · reconexión 30s\n";
  tick();clearInterval(state.timerInt);state.timerInt=setInterval(tick,1000);
  clearInterval(state.rivalInt);state.rivalInt=setInterval(()=>{
    state.rivalProgress=Math.min(92,state.rivalProgress+Math.random()*9);
    $("rivalBar").style.width=state.rivalProgress+"%";$("rivalPct").textContent=Math.round(state.rivalProgress)+"% · "+Math.floor(state.rivalProgress/25)+"/4 tests";
  },2200);
}
function tick(){state.timeLeft--;if(state.timeLeft<=0){finish(true);return;}
  $("timer").textContent=String(Math.floor(state.timeLeft/60)).padStart(2,"0")+":"+String(state.timeLeft%60).padStart(2,"0");}
function updLines(){const n=$("editor").value.split("\n").length;$("lines").innerHTML=Array.from({length:n},(_,i)=>i+1).join("<br>");}
$("editor").addEventListener("input",updLines);
$("editor").addEventListener("scroll",()=>$("lines").scrollTop=$("editor").scrollTop);
$("editor").addEventListener("keydown",e=>{if(e.key==="Tab"){e.preventDefault();const s=e.target.selectionStart;e.target.value=e.target.value.slice(0,s)+"  "+e.target.value.slice(e.target.selectionEnd);e.target.selectionStart=e.target.selectionEnd=s+2;updLines();}});
$("btnRun").onclick=()=>{$("console").textContent+=`▶ Ejecutando ejemplos (${state.lang})…\n`;$("btnRun").disabled=true;
  setTimeout(()=>{$("btnRun").disabled=false;const ok=state.problem.check($("editor").value);
    $("console").textContent+=ok?"✔ Ejemplos OK · 0.42s\n":"✘ Fallo ejemplo 1: revisa esperado vs obtenido\n";$("console").scrollTop=9999;},1100);};
$("btnSubmit").onclick=()=>finish(false);
$("btnHint").onclick=()=>$("aKody").textContent=state.problem.hint;
$("btnQuit").onclick=()=>{clearInterval(state.timerInt);clearInterval(state.rivalInt);show("view-overview");};
$("btnSurrender").onclick=()=>{if(confirm("¿Abandonar? Derrota y -14 ELO."))finish(false,true);};
function finish(timeout,surrender=false){
  clearInterval(state.timerInt);clearInterval(state.rivalInt);
  const ok=!surrender&&state.problem.check($("editor").value);
  const win=timeout?state.rivalProgress<80:ok;
  const de=win?18:-14,dc=win?120:20;
  state.user.elo+=de;state.user.coins+=dc;win?state.user.wins++:state.user.losses++;
  state.eloHistory.push(state.user.elo);
  state.duels.unshift({rival:$("aRival").textContent.split(" ")[0],res:win?"win":"lose",elo:(de>0?"+":"")+de,time:$("timer").textContent,lang:state.lang,wr:"—"});
  $("resTitle").textContent=win?"🏆 ¡VICTORIA!":"💀 Derrota";
  $("resDetail").innerHTML=`ELO <b>${de>0?"+":""}${de}</b> → <b>${state.user.elo}</b> · Puntos <b>+${dc}</b><br><small>${state.lang} · ${state.problem.title}</small>`;
  openModal("modalResult");renderUser();renderHistory();
}
$("btnResMenu").onclick=()=>{closeModal("modalResult");renderAll();};
