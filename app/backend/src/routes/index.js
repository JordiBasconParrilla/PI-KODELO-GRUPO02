import { Router } from 'express';
import * as auth from '../controllers/auth-controller.js';
import * as catalogo from '../controllers/catalog-controller.js';
import * as practica from '../controllers/practice-controller.js';
import * as problemas from '../controllers/problem-controller.js';
import * as ranking from '../controllers/ranking-controller.js';
import * as tienda from '../controllers/shop-controller.js';
import * as hilos from '../controllers/thread-controller.js';
import * as usuarios from '../controllers/user-controller.js';
import { requiereSesion } from '../middlewares/auth-middleware.js';
import { rutasAdmin } from './admin-routes.js';

export const rutas = Router();

rutas.get('/health', catalogo.salud);
rutas.get('/lenguajes', catalogo.lenguajes);
rutas.get('/frase-del-dia', catalogo.fraseDelDia);

rutas.post('/auth/registro', auth.registro);
rutas.post('/auth/login', auth.login);

rutas.get('/usuarios/yo', requiereSesion, usuarios.yo);
rutas.get('/usuarios/yo/perfil', requiereSesion, usuarios.perfil);
rutas.get('/usuarios/yo/duelos', requiereSesion, usuarios.duelos);
rutas.get('/usuarios/yo/duelos/:id', requiereSesion, usuarios.duelo);
rutas.patch('/usuarios/yo', requiereSesion, usuarios.editarPerfil);

rutas.get('/ranking', requiereSesion, ranking.ranking);

rutas.get('/practica', requiereSesion, practica.listar);
rutas.post('/practica/:id/enviar', requiereSesion, practica.enviar);

rutas.get('/problemas/aleatorio', requiereSesion, problemas.aleatorio);
rutas.get('/problemas/:id', requiereSesion, problemas.porId);
rutas.post('/problemas/:id/ejecutar', requiereSesion, problemas.ejecutar);
rutas.post('/problemas/:id/enviar', requiereSesion, problemas.enviar);

rutas.get('/tienda', requiereSesion, tienda.listar);
rutas.post('/tienda/:id/comprar', requiereSesion, tienda.comprar);
rutas.post('/tienda/:id/equipar', requiereSesion, tienda.equipar);

rutas.get('/hilos', requiereSesion, hilos.mios);
rutas.post('/hilos', requiereSesion, hilos.abrir);
rutas.get('/hilos/:id', requiereSesion, hilos.detalle);
rutas.post('/hilos/:id/mensajes', requiereSesion, hilos.escribir);
rutas.patch('/hilos/:id/leido', requiereSesion, hilos.leido);

rutas.use('/admin', requiereSesion, rutasAdmin);
