const express = require('express');
const app = express();
const server = require('http').createServer(app);
const { Server } = require('socket.io');
const io = new Server(server);
const path = require('path');
const cookie = require('cookie');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const session = require('express-session');

const session_key = 'sid';
const sessionMiddleware = session({
  key: session_key,
  secret: process.env.SESSION_SECRET || 'keyboard cat',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false }
});

module.exports.start = function (port, match_store) {
  // Express 4.x configuration
  app.set('port', port);
  app.set('views', path.join(__dirname, 'views'));
  app.set('view engine', 'pug');

  // Middleware
  app.use(express.static(path.join(__dirname, 'public')));
  app.use(require('stylus').middleware(__dirname + '/public'));
  app.use(bodyParser.json());
  app.use(bodyParser.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(sessionMiddleware);
  app.use(express.static('public'));

  // Socket.IO 4.x middleware for session handling
  io.engine.use(sessionMiddleware);

  io.use((socket, next) => {
    const cookieHeader = socket.request.headers.cookie;
    if (cookieHeader) {
      socket.request.cookie = cookie.parse(cookieHeader);
      socket.request.session_id = socket.request.cookie[session_key];
      return next();
    }
    next(new Error('No cookie data'));
  });

  require('./controllers/home')(app, io, match_store);

  server.listen(app.get('port'));
};