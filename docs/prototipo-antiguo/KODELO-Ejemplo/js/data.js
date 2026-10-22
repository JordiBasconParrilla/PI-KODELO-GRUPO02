// KODELO data — del anteproyecto (duelos 1v1, ELO, tienda, KODY)
const DEMO_EMAIL = "Usuario@prueba.com";
const DEMO_PASS = "1234";
const state = {
  user:{name:"Kodeler_042",email:DEMO_EMAIL,bio:"Jugador 1v1 | ELO 1200",elo:1200,coins:1250,avatar:"assets/Kody-2d.png",wins:7,losses:4,avgTime:"04:32"},
  inventory:["Marco Neón"],
  eloHistory:[1000,1060,1090,1150,1130,1180,1200],
  duels:[
    {rival:"xX_Neo_Xx",res:"win",elo:"+18",time:"03:12",lang:"Python",wr:"62%"},
    {rival:"AdaLover",res:"win",elo:"+21",time:"02:58",lang:"SQL",wr:"71%"},
    {rival:"RootKid",res:"win",elo:"+16",time:"05:01",lang:"HTML",wr:"58%"},
    {rival:"BinaryBea",res:"lose",elo:"-12",time:"07:15",lang:"Java",wr:"66%"},
    {rival:"Sr_Marge",res:"lose",elo:"-14",time:"06:40",lang:"Java",wr:"60%"},
  ],
  lang:null,problem:null,timerInt:null,rivalInt:null,timeLeft:600,rivalProgress:0,mode:"quick",
};
const PROBLEMS={
  Java:{title:"Two Sum Express",diff:"Media",time:"10:00",mem:"256 MB",cat:"Arrays · HashMap",
    enunciado:"Dado un array nums y un entero target, devuelve los índices de los dos números que suman target.\n\nExiste exactamente UNA solución y no puedes reutilizar elementos. El juez mide tiempo y memoria: clavar O(n) con HashMap da mejor desempate.\n\nGana quien pase los 4 tests ocultos primero.",
    io:"Entrada: nums + target · Salida: [i, j]",
    examples:[{in:"nums=[2,7,11,15], target=9",out:"[0,1]"},{in:"nums=[3,2,4], target=6",out:"[1,2]"}],
    limits:["1 ≤ n ≤ 10⁴","Límite: 2 s · 256 MB"],template:"public class Solution {\n  public int[] twoSum(int[] nums, int target) {\n    // TODO: HashMap valor -> indice\n    return new int[]{};\n  }\n}",
    hint:"Pista KODY: busca (target - nums[i]) en un HashMap. O(n).",check:c=>/HashMap|Map/.test(c)&&/return/.test(c)},
  Python:{title:"Palíndromo Bajo Presión",diff:"Fácil",time:"10:00",mem:"128 MB",cat:"Strings · Lógica",
    enunciado:"Escribe es_palindromo(s) que devuelva True si la cadena es palíndromo y False si no.\n\nIGNORA mayúsculas, espacios y signos. Solo importan letras y números.\n\nEl juez lanzará 6 casos, incluidos textos de 100.000 caracteres.",
    io:"Entrada: str · Salida: bool",
    examples:[{in:'"Anita lava la tina"',out:"True"},{in:'"kodelo"',out:"False"}],
    limits:["len(s) ≤ 10⁵","Límite: 1 s"],template:"def es_palindromo(s: str) -> bool:\n    # TODO: filtra, minúsculas y compara\n    pass",
    hint:"Pista KODY: filtra con isalnum()+lower() y compara con [::-1].",check:c=>/def es_palindromo/.test(c)&&/lower|\[::-1\]|reverse/.test(c)},
  SQL:{title:"Top Duelistas por ELO",diff:"Media",time:"10:00",mem:"64 MB",cat:"MySQL 8.0 · JOIN",
    enunciado:"Tablas: USUARIO(id, nick, elo) y DUELO(id, ganador_id).\n\nDevuelve nick y elo de los 5 mejores con AL MENOS 3 duelos ganados, ordenados por elo DESC.",
    io:"Salida: (nick, elo) · 5 filas",
    examples:[{in:"USUARIO + DUELO",out:"5 filas ordenadas DESC"}],
    limits:["MySQL 8.0","JOIN + GROUP BY + HAVING"],template:"SELECT u.nick, u.elo\nFROM USUARIO u\nJOIN DUELO d ON d.ganador_id = u.id\n-- TODO: GROUP BY + HAVING + ORDER BY\nLIMIT 5;",
    hint:"Pista KODY: GROUP BY … HAVING COUNT(*)>=3 ORDER BY elo DESC.",check:c=>/GROUP BY/i.test(c)&&/HAVING/i.test(c)&&/ORDER BY/i.test(c)},
  HTML:{title:"Card KODY Esports",diff:"Fácil",time:"10:00",mem:"—",cat:"HTML5 · flexbox",
    enunciado:"Maqueta una card de perfil gamer: avatar KODY, nick, ELO, racha y botón «Retar a duelo».\n\nUsa <article>, <h2>, <p> y <button>, con flexbox y tema oscuro de alto contraste.",
    io:"Salida: <article class='card'> válida",
    examples:[{in:"<article> + avatar",out:"Card centrada responsive"}],
    limits:["HTML semántico","Responsive"],template:'<article class="card">\n  <img src="kody.png" alt="KODY" />\n  <h2>Kodeler_042</h2>\n  <!-- TODO: ELO + <button>Retar</button> -->\n</article>',
    hint:"Pista KODY: añade <p>ELO 1200</p> y <button>Retar</button>.",check:c=>/<article/i.test(c)&&/<button/i.test(c)&&/ELO|elo/.test(c)},
};
const SHOP=[
  {id:"av1",name:"Avatar Kody 2D",type:"Avatar",price:0,img:"assets/Kody-2d.png"},
  {id:"av2",name:"Avatar Kody 3D",type:"Avatar",price:300,img:"assets/Kody.3d.png"},
  {id:"av3",name:"Avatar Retro",type:"Avatar",price:200,img:"assets/Kody.2d-2.jpg"},
  {id:"m1",name:"Marco Neón",type:"Marco",price:0,img:"assets/logo-colores.png"},
  {id:"m2",name:"Marco Oro ELO",type:"Marco",price:450,img:"assets/logo-negro.png"},
  {id:"t1",name:"Fondo Arena",type:"Fondo",price:350,img:"assets/fondo_selector_modo.png"},
  {id:"t2",name:"Banner Nombre",type:"Fondo",price:150,img:"assets/nombre-negro.png"},
  {id:"t3",name:"Kody HD",type:"Avatar",price:250,img:"assets/Kody.3d-2.jpg"},
];
